-- Jan 1, 2027 — Bug fix: an employer who signs up AFTER their WhatsApp job arrived couldn't see it (e.g. Shlomo, Northwestern
-- Mutual: job came 3:51 PM, account created 7:20 PM, job stayed under JobsAnytime). NOT APPLIED.
-- Fix: when an employer creates their company, live jobs still under the admin (JobsAnytime) account whose apply email is
-- exactly their sign-in email ("name+ja@" = "name@") move into the new company, with their applicants.
-- Sign-in is by emailed code, so the email is proven theirs. If the email's domain is linked to another company
-- (private.employer_domains), that company keeps priority and nothing moves.

create or replace function private.claim_jobs_for_company(_company uuid)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare em text; n int;
begin
  select lower(btrim(u.email)) into em from public.companies c join auth.users u on u.id = c.owner_id
   where c.id = _company and not c.is_demo;
  if em is null or em = '' then return 0; end if;
  if exists (select 1 from private.employer_domains d where d.domain = split_part(em, '@', 2) and d.company_id <> _company) then return 0; end if;
  update public.jobs j set company_id = _company, updated_at = now()
    from private.job_contacts jc, public.companies src
   where jc.job_id = j.id and src.id = j.company_id and private.has_role(src.owner_id, 'admin')
     and j.status in ('active', 'paused', 'pending_approval') and not coalesce(j.is_demo, false)
     and regexp_replace(lower(btrim(coalesce(jc.applications_email, ''))), '\+[^@]*@', '@') = em;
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
