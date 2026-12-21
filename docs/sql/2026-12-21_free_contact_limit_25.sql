-- Dec 21, 2026 (Aron): free employer accounts can contact up to 25 job seekers (was 1).
-- One setting: private.app_settings 'free_contact_limit' {"limit": 25}; change it there (no code change). Counting rule unchanged
-- (distinct job seekers invited/messaged in the last 6 months who did not apply to the company's jobs). Paying companies: unlimited as before.
insert into private.app_settings (key, value) values ('free_contact_limit', '{"limit": 25}'::jsonb)
  on conflict (key) do update set value = excluded.value, updated_at = now();

create or replace function private.free_contact_limit() returns integer
language sql stable security definer set search_path to '' as $$
  select greatest(0, coalesce((select (s.value->>'limit')::int from private.app_settings s where s.key = 'free_contact_limit'), 25));
$$;

create or replace function public.my_contact_allowance()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare c uuid; paying boolean; used int; lim int := private.free_contact_limit();
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  c := private.my_company(null);
  if c is null then return jsonb_build_object('paying', false, 'used', 0, 'limit', lim, 'can_contact_new', false); end if;
  paying := private.company_is_paying(c); used := private.free_contacts_used(c);
  return jsonb_build_object('paying', paying, 'used', used, 'limit', lim, 'can_contact_new', paying or used < lim);
end $function$;

CREATE OR REPLACE FUNCTION public.start_conversation(_candidate_id uuid, _job_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare comp uuid; cid uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Not signed in'; end if;
  if _job_id is not null then
    select j.company_id into comp from public.jobs j where j.id = _job_id and not j.is_demo;
    if comp is null then raise exception 'Job not found'; end if;
  else
    select m.company_id into comp from public.company_members m where m.user_id = auth.uid() order by m.created_at limit 1;
  end if;
  if comp is null or not private.is_company_member(comp) then raise exception 'Employers only'; end if;
  if not private.employer_can_contact(comp, _candidate_id) then
    if exists (select 1 from private.discoverable_candidates() d where d.user_id = _candidate_id) and not private.company_is_paying(comp) and private.free_contacts_used(comp) >= private.free_contact_limit() then
      raise exception 'Free accounts can contact up to % job seekers. Choose a Blast post or a monthly plan to contact more.', private.free_contact_limit();
    end if;
    raise exception 'You can message job seekers who applied to your jobs, or who are open to employers contacting them.';
  end if;
  select id into cid from public.conversations
   where company_id = comp and candidate_id = _candidate_id and coalesce(job_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce(_job_id, '00000000-0000-0000-0000-000000000000'::uuid);
  if cid is not null then return cid; end if;
  if (select count(*) from public.conversations where company_id = comp and created_at > now() - interval '1 day') >= 50 then
    raise exception 'Daily limit reached for new conversations (50). Please try again tomorrow.';
  end if;
  insert into public.conversations (company_id, candidate_id, job_id, started_by) values (comp, _candidate_id, _job_id, auth.uid()) returning id into cid;
  return cid;
end $function$;

CREATE OR REPLACE FUNCTION public.invite_candidate(_job_id uuid, _candidate_id uuid, _message text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare j public.jobs%rowtype; inv uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Not signed in'; end if;
  select * into j from public.jobs where id = _job_id;
  if not found or j.is_demo then raise exception 'Job not found'; end if;
  if not (private.is_company_member(j.company_id) or private.is_admin()) then raise exception 'Not your job'; end if;
  if j.status <> 'active' then raise exception 'Only live jobs can send invites'; end if;
  if not exists (select 1 from private.discoverable_candidates() d where d.user_id = _candidate_id) then raise exception 'This job seeker is not available'; end if;
  if exists (select 1 from public.applications a where a.job_id = _job_id and a.candidate_id = _candidate_id) then raise exception 'This job seeker already applied'; end if;
  if not private.is_admin() and not private.company_is_paying(j.company_id)
     and not exists (select 1 from public.job_invites i where i.company_id = j.company_id and i.candidate_id = _candidate_id)
     and not exists (select 1 from public.conversations cv where cv.company_id = j.company_id and cv.candidate_id = _candidate_id)
     and private.free_contacts_used(j.company_id) >= private.free_contact_limit() then
    raise exception 'Free accounts can contact up to % job seekers. Choose a Blast post or a monthly plan to contact more.', private.free_contact_limit();
  end if;
  if (select count(*) from public.job_invites i where i.company_id = j.company_id and i.created_at > now() - interval '1 day') >= 25 then
    raise exception 'Daily invite limit reached (25). Please try again tomorrow.';
  end if;
  insert into public.job_invites (job_id, candidate_id, company_id, invited_by, message)
  values (_job_id, _candidate_id, j.company_id, auth.uid(), nullif(left(trim(coalesce(_message,'')), 500), ''))
  on conflict (job_id, candidate_id) do nothing
  returning id into inv;
  if inv is null then raise exception 'Already invited'; end if;
  perform private.enqueue_notification('job_invite', inv, '{}'::jsonb);
  return inv;
end $function$;

CREATE OR REPLACE FUNCTION private.employer_can_contact(_company uuid, _candidate uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.is_company_member(_company) and (
    exists (select 1 from public.applications a join public.jobs j on j.id = a.job_id where a.candidate_id = _candidate and j.company_id = _company)
    or (exists (select 1 from private.discoverable_candidates() d where d.user_id = _candidate)
        and private.can_contact_candidates()
        and (exists (select 1 from public.job_invites i where i.company_id = _company and i.candidate_id = _candidate)
             or exists (select 1 from public.conversations cv where cv.company_id = _company and cv.candidate_id = _candidate)
             or private.company_is_paying(_company)
             or private.free_contacts_used(_company) < private.free_contact_limit())));
$function$;
