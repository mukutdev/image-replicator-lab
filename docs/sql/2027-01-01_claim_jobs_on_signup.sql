-- Jan 1, 2027 — Bug fix: an employer who signs up AFTER their WhatsApp job arrived couldn't see it (Shlomo / Northwestern
-- Mutual, Sting Staffing). APPLIED Jan 1 (Mukut approved).
-- When an employer creates their company, live jobs still under the admin (JobsAnytime) account whose apply email is
-- exactly their sign-in email ("name+ja@" = "name@") move into the new company, with applicants (they follow the job),
-- message threads (company copied on conversations) and a log row in private.job_moves.
-- Sign-in is by emailed code, so the email is proven theirs. If the email's domain is linked to another company
-- (private.employer_domains), that company keeps priority and nothing moves.

create or replace function private.claim_jobs_for_company(_company uuid)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare em text; ids uuid[]; n int;
begin
  select lower(btrim(u.email)) into em from public.companies c join auth.users u on u.id = c.owner_id
   where c.id = _company and not c.is_demo;
  if em is null or em = '' then return 0; end if;
  if exists (select 1 from private.employer_domains d where d.domain = split_part(em, '@', 2) and d.company_id <> _company) then return 0; end if;
  select array_agg(j.id) into ids
    from public.jobs j join private.job_contacts jc on jc.job_id = j.id join public.companies src on src.id = j.company_id
   where private.has_role(src.owner_id, 'admin') and src.id <> _company
     and j.status in ('active', 'paused', 'pending_approval') and not coalesce(j.is_demo, false)
     and regexp_replace(lower(btrim(coalesce(jc.applications_email, ''))), '\+[^@]*@', '@') = em;
  if ids is null then return 0; end if;
  insert into private.job_moves (job_id, from_company, to_company, from_label, moved_at, note)
    select j.id, j.company_id, _company, j.employer_label, now(), 'Auto: employer signed up with the job''s apply email'
      from public.jobs j where j.id = any(ids);
  update public.conversations set company_id = _company where job_id = any(ids);
  update public.jobs set company_id = _company, updated_at = now() where id = any(ids);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.claim_jobs_for_company(uuid) from public, anon, authenticated;

-- Same trigger as live, plus the claim (never blocks creating the company).
create or replace function public.companies_after_insert()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if new.owner_id is not null then
    insert into public.company_members (company_id, user_id, member_role) values (new.id, new.owner_id, 'owner');
    begin
      perform private.claim_jobs_for_company(new.id);
    exception when others then null;
    end;
  end if;
  return new;
end $function$;
