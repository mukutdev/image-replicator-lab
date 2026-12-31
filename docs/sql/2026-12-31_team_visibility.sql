-- Dec 31, 2026 — Agreement item 1: team visibility (Shared / Private). NOT APPLIED (build only).
-- APPLY ORDER: after 2026-12-31_ats_auto_link.sql (item 2) and 2026-12-31_whatsapp_queue.sql (item 3) — this file
-- re-defines their employer functions with the same visibility rule.
-- Rule (agreed with Aron): Private = each member sees only their own jobs (the job's recruiter email, "name+ja@" = "name@",
-- or jobs they created) and those jobs' applicants, messages, screening, matches, ATS, queue. Owner always sees all.
-- Jobs with no matching member → owner only. Shared = everyone in the company sees everything (today's behaviour).
-- Enforced in the database (table rules + every company RPC), not just on screen. Other companies: unchanged (never).

-- 1) Setting
alter table public.companies add column if not exists team_visibility text not null default 'shared';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'companies_team_visibility_check') then
    alter table public.companies add constraint companies_team_visibility_check check (team_visibility in ('shared', 'private'));
  end if;
end $$;
-- Agencies default Private (agreed). Exception: Hire Solutions — Aron asked (Dec 31) that every Hire Solutions email
-- sees all jobs and candidates, so it stays Shared. The owner can switch either way on the Team page.
update public.companies set team_visibility = 'private'
 where account_type = 'agency' and id <> '6021a3c7-9d6e-48f5-9f49-af144c6bd6d6' and team_visibility = 'shared';
create or replace function private.tg_company_default_visibility() returns trigger language plpgsql set search_path to '' as $$
begin
  if tg_op = 'INSERT' and new.account_type = 'agency' then new.team_visibility := 'private'; end if;
  return new;
end $$;
drop trigger if exists companies_default_visibility on public.companies;
create trigger companies_default_visibility before insert on public.companies for each row execute function private.tg_company_default_visibility();
-- Only the owner (or admin) changes it.
create or replace function private.tg_company_visibility_guard() returns trigger language plpgsql set search_path to '' as $$
begin
  if new.team_visibility is distinct from old.team_visibility and auth.uid() is not null
     and not (private.is_admin() or exists (select 1 from public.companies c where c.id = new.id and c.owner_id = auth.uid())
              or exists (select 1 from public.company_members m where m.company_id = new.id and m.user_id = auth.uid() and m.member_role = 'owner')) then
    raise exception 'Only the account owner can change who sees which jobs';
  end if;
  return new;
end $$;
drop trigger if exists companies_visibility_guard on public.companies;
create trigger companies_visibility_guard before update on public.companies for each row execute function private.tg_company_visibility_guard();

-- 2) Helpers
create or replace function private.mail_norm(e text) returns text language sql immutable set search_path to '' as $$
  select regexp_replace(lower(btrim(coalesce(e, ''))), '\+[^@]*@', '@')
$$;
create or replace function private.job_visible_to(_job_id uuid, _uid uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.jobs j
      join public.company_members m on m.company_id = j.company_id and m.user_id = _uid
      join public.companies c on c.id = j.company_id
     where j.id = _job_id
       and (c.team_visibility = 'shared' or m.member_role = 'owner' or c.owner_id = _uid or j.created_by = _uid
            or exists (select 1 from private.job_contacts jc join auth.users u on u.id = _uid
                        where jc.job_id = j.id and private.mail_norm(jc.applications_email) <> ''
                          and private.mail_norm(jc.applications_email) = private.mail_norm(u.email))))
$$;
create or replace function private.can_see_job(_job_id uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select _job_id is not null and private.job_visible_to(_job_id, auth.uid())
$$;
create or replace function private.conversation_visible_to(_conv uuid, _uid uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.conversations cv
      join public.company_members m on m.company_id = cv.company_id and m.user_id = _uid
      join public.companies c on c.id = cv.company_id
     where cv.id = _conv
       and (c.team_visibility = 'shared' or m.member_role = 'owner' or c.owner_id = _uid
            or (cv.job_id is not null and private.job_visible_to(cv.job_id, _uid))
            or (cv.job_id is null and cv.started_by = _uid)))
$$;
create or replace function private.can_see_conversation(_conv uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.conversations cv where cv.id = _conv and cv.candidate_id = auth.uid())
      or private.conversation_visible_to(_conv, auth.uid())
$$;

-- 3) Shared checks used by table rules (applications, screening, interview/resume files, candidate profiles, messages)
create or replace function private.can_manage_job(_job_id uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select private.can_see_job(_job_id)
$$;
create or replace function private.can_view_candidate(_candidate_id uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.applications a where a.candidate_id = _candidate_id and private.can_see_job(a.job_id))
$$;
create or replace function private.is_conversation_member(_conv uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select private.can_see_conversation(_conv)
$$;

-- 4) Table rules
drop policy if exists "jobs: public live jobs, company and admin all" on public.jobs;
create policy "jobs: public live jobs, company and admin all" on public.jobs for select
  using (((status = 'active'::job_status) and (expires_at > now())) or private.can_see_job(id) or private.is_admin());
drop policy if exists "jobs: company or admin update" on public.jobs;
create policy "jobs: company or admin update" on public.jobs for update
  using ((private.can_see_job(id) and private.is_active_user()) or private.is_admin())
  with check ((private.is_company_member(company_id) and private.is_active_user()) or private.is_admin());
drop policy if exists "jobs: delete only jobs without applicants (admin any)" on public.jobs;
create policy "jobs: delete only jobs without applicants (admin any)" on public.jobs for delete
  using ((private.can_see_job(id) and (not private.job_has_applications(id))) or private.is_admin());
drop policy if exists "conversations: members and admin read" on public.conversations;
create policy "conversations: members and admin read" on public.conversations for select
  using ((candidate_id = (select auth.uid())) or private.can_see_conversation(id) or private.is_admin());
drop policy if exists "job_invites: candidate, company, admin read" on public.job_invites;
create policy "job_invites: candidate, company, admin read" on public.job_invites for select
  using ((candidate_id = (select auth.uid())) or private.can_see_job(job_id) or private.is_admin());
drop policy if exists "recruit_campaigns: company members and admin read" on public.recruit_campaigns;
create policy "recruit_campaigns: company members and admin read" on public.recruit_campaigns for select
  using (private.can_see_job(job_id) or private.is_admin());

-- 5) Notifications go only to members who can see the job / conversation
create or replace function private.notify_job_members(_job_id uuid, _kind text, _title text, _body text, _link text)
returns void language sql security definer set search_path to 'public' as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select m.user_id, _kind, left(_title, 160), left(_body, 300), _link
    from public.jobs j join public.company_members m on m.company_id = j.company_id
   where j.id = _job_id and private.job_visible_to(j.id, m.user_id);
$$;
create or replace function private.notify_conversation_members(_conv uuid, _kind text, _title text, _body text, _link text)
returns void language sql security definer set search_path to 'public' as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select m.user_id, _kind, left(_title, 160), left(_body, 300), _link
    from public.conversations cv join public.company_members m on m.company_id = cv.company_id
   where cv.id = _conv and private.conversation_visible_to(cv.id, m.user_id);
$$;
-- Callable only inside other database functions (they take any user id):
revoke all on function private.job_visible_to(uuid, uuid), private.conversation_visible_to(uuid, uuid),
  private.notify_job_members(uuid, text, text, text, text), private.notify_conversation_members(uuid, text, text, text, text)
  from public, anon, authenticated;
-- Used by table rules, always for the signed-in user (same access as the existing checks):
grant execute on function private.can_see_job(uuid), private.can_see_conversation(uuid) to anon, authenticated;

-- 6) Company RPCs (live definitions, only the company check changed to the job / conversation check)
-- public.employer_applicants
CREATE OR REPLACE FUNCTION public.employer_applicants(_job_id uuid DEFAULT NULL::uuid, _status application_status DEFAULT NULL::application_status)
 RETURNS TABLE(application_id uuid, job_id uuid, job_title text, job_slug text, job_status job_status, candidate_id uuid, candidate_name text, candidate_email text, candidate_phone text, headline text, city text, state text, resume_path text, note text, status application_status, applied_at timestamp with time zone, updated_at timestamp with time zone, referred_by_name text, referral_bonus numeric, referral_state text, referral_flagged boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if not private.is_active_user() then raise exception 'Your account is paused'; end if;
  return query
    select a.id, j.id, j.title, j.slug, j.status,
           a.candidate_id,
           coalesce(nullif(trim(p.full_name), ''), 'Candidate'),
           case when coalesce(cp.share_contact, false) then p.email end,
           case when coalesce(cp.share_contact, false) then p.phone end,
           cp.headline, cp.city, cp.state, cp.resume_path, a.note,
           a.status, a.created_at, a.updated_at,
           case when a.referrer_id is not null then coalesce(nullif(trim(rp.full_name), ''), 'A JobsAnytime user') end,
           a.referral_bonus, a.referral_state, a.referral_flagged_at is not null
      from public.applications a
      join public.jobs j on j.id = a.job_id
      left join public.profiles p on p.id = a.candidate_id
      left join public.candidate_profiles cp on cp.user_id = a.candidate_id
      left join public.profiles rp on rp.id = a.referrer_id
     where (private.can_see_job(j.id) or private.is_admin())
       and (_job_id is null or a.job_id = _job_id)
       and (_status is null or a.status = _status)
     order by a.created_at desc
     limit 500;
end $function$;

-- public.employer_jobs_page
CREATE OR REPLACE FUNCTION public.employer_jobs_page(_tab text DEFAULT 'live'::text, _q text DEFAULT NULL::text, _sort text DEFAULT 'newest'::text, _limit integer DEFAULT 20, _offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); q text := nullif(trim(coalesce(_q,'')), ''); lim int := least(greatest(coalesce(_limit,20),1),50);
        off int := greatest(coalesce(_offset,0),0); r jsonb;
begin
  if uid is null then raise exception 'Please sign in'; end if;
  if coalesce(_tab,'live') not in ('live','paused','in_review','drafts','needs_changes','closed','all') then raise exception 'Unknown tab'; end if;
  if char_length(coalesce(q,'')) > 100 then raise exception 'Search is too long'; end if;
  with mine as (
    select j.* from public.jobs j
     where j.company_id in (select company_id from public.company_members where user_id = uid)
       and private.job_visible_to(j.id, uid)
       and case coalesce(_tab,'live')
             when 'live' then j.status = 'active' and j.expires_at > now()
             when 'paused' then j.status = 'paused'
             when 'in_review' then j.status = 'pending_approval'
             when 'drafts' then j.status = 'draft'
             when 'needs_changes' then j.status = 'rejected'
             when 'closed' then j.status in ('closed','expired','rejected') or (j.status = 'active' and j.expires_at <= now())
             else true end
       and (q is null or j.title ilike '%' || replace(replace(q, '%', '\%'), '_', '\_') || '%')
  ), stats as (
    select m.id,
      (select count(*) from public.applications a where a.job_id = m.id) as applicants,
      (select count(*) from public.applications a where a.job_id = m.id and a.status = 'applied') as applicants_new,
      (select count(*) from public.applications a where a.job_id = m.id and a.status in ('applied','reviewed','interview') and a.updated_at < now() - interval '7 days') as waiting,
      (select p.mode from public.job_prescreens p where p.job_id = m.id) as interview_mode,
      (select count(*) from public.prescreen_sessions s where s.job_id = m.id and s.status in ('submitted','processed','failed')) as interviews_done
    from mine m
  ), ordered as (
    select m.*, s.applicants, s.applicants_new, s.waiting, s.interview_mode, s.interviews_done,
           row_number() over (order by
             case when _sort = 'applicants' then s.applicants end desc nulls last,
             case when _sort = 'expiring' then m.expires_at end asc nulls last,
             m.created_at desc) as rn
      from mine m join stats s on s.id = m.id
  )
  select jsonb_build_object(
    'total', (select count(*) from mine),
    'limit', lim, 'offset', off,
    'jobs', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'slug', p.slug, 'status', p.status, 'post_type', p.post_type, 'paid', p.paid_at is not null,
        'city', p.city, 'state', p.state, 'employment_type', p.employment_type, 'work_arrangement', p.work_arrangement,
        'experience_level', p.experience_level, 'created_at', p.created_at, 'published_at', p.published_at, 'expires_at', p.expires_at,
        'expired', p.status = 'expired' or (p.status = 'active' and p.expires_at <= now()),
        'rejection_reason', p.rejection_reason, 'applicants', p.applicants, 'applicants_new', p.applicants_new, 'waiting', p.waiting,
        'interview_mode', coalesce(p.interview_mode, 'off'), 'interviews_done', p.interviews_done) order by p.rn)
        from ordered p where p.rn > off and p.rn <= off + lim), '[]'::jsonb)
  ) into r;
  return r;
end $function$;

-- public.employer_dashboard
CREATE OR REPLACE FUNCTION public.employer_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); r jsonb;
begin
  if uid is null then raise exception 'Please sign in'; end if;
  with my_companies as (select company_id from public.company_members where user_id = uid),
       my_jobs as (select j.* from public.jobs j where j.company_id in (select company_id from my_companies) and private.job_visible_to(j.id, uid)),
       my_apps as (select a.* from public.applications a where a.job_id in (select id from my_jobs))
  select jsonb_build_object(
    'name', (select nullif(trim(full_name), '') from public.profiles where id = uid),
    'companies', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug, 'logo_url', c.logo_url)) from public.companies c where c.id in (select company_id from my_companies)), '[]'::jsonb),
    'counts', jsonb_build_object(
      'live',          (select count(*) from my_jobs where status = 'active' and expires_at > now()),
      'in_review',     (select count(*) from my_jobs where status = 'pending_approval'),
      'drafts',        (select count(*) from my_jobs where status = 'draft'),
      'needs_changes', (select count(*) from my_jobs where status = 'rejected'),
      'paused',        (select count(*) from my_jobs where status = 'paused'),
      'closed',        (select count(*) from my_jobs where status in ('closed', 'expired')),
      'applicants',     (select count(*) from my_apps),
      'applicants_new', (select count(*) from my_apps where status = 'applied'),
      'applicants_week', (select count(*) from my_apps where created_at >= now() - interval '7 days'),
      'interviews',     (select count(*) from my_apps where status = 'interview'),
      'free_post_open', (select count(*) from my_jobs where post_type = 'free' and status in ('draft', 'pending_approval', 'active', 'paused', 'rejected'))),
    'jobs', coalesce((select jsonb_agg(x order by (x->>'created_at') desc) from (
        select jsonb_build_object('id', j.id, 'title', j.title, 'slug', j.slug, 'status', j.status, 'post_type', j.post_type,
                                  'paid', j.paid_at is not null, 'expires_at', j.expires_at, 'rejection_reason', j.rejection_reason, 'created_at', j.created_at,
                                  'applicants', (select count(*) from my_apps a where a.job_id = j.id),
                                  'applicants_new', (select count(*) from my_apps a where a.job_id = j.id and a.status = 'applied')) x
          from my_jobs j order by j.created_at desc limit 50) t), '[]'::jsonb),
    'recent_applicants', coalesce((select jsonb_agg(x order by (x->>'applied_at') desc) from (
        select jsonb_build_object('application_id', a.id, 'job_id', j.id, 'job_title', j.title,
                                  'candidate_name', coalesce(nullif(trim(p.full_name), ''), 'Applicant'),
                                  'status', a.status, 'applied_at', a.created_at) x
          from my_apps a join my_jobs j on j.id = a.job_id left join public.profiles p on p.id = a.candidate_id
         order by a.created_at desc limit 5) t), '[]'::jsonb),
    'paid_total_cents', (select coalesce(sum(amount_cents), 0) from public.payments where company_id in (select company_id from my_companies) and status = 'paid')
  ) into r;
  return r;
end $function$;

-- public.employer_match_summary
CREATE OR REPLACE FUNCTION public.employer_match_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); _job record; _ids uuid[] := '{}'; _per jsonb := '[]'::jsonb; _n int; _these uuid[]; _cached jsonb; _res jsonb;
begin
  if uid is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  select c.result into _cached from private.match_summary_cache c where c.user_id = uid and c.computed_at > now() - interval '10 minutes';
  if _cached is not null then return _cached; end if;
  for _job in
    select j.id from public.jobs j
     where j.company_id in (select m.company_id from public.company_members m where m.user_id = uid)
       and private.job_visible_to(j.id, uid)
       and j.status = 'active' and not j.is_demo
     order by j.created_at desc limit 50
  loop
    select coalesce(array_agg(m.candidate_id), '{}') into _these from public.employer_job_matches(_job.id, 25) m;
    _n := coalesce(cardinality(_these), 0);
    _ids := _ids || _these;
    _per := _per || jsonb_build_array(jsonb_build_object('job_id', _job.id, 'matches', _n));
  end loop;
  _res := jsonb_build_object('total_distinct', (select count(distinct x) from unnest(_ids) x), 'jobs', _per);
  insert into private.match_summary_cache (user_id, result, computed_at) values (uid, _res, now())
  on conflict (user_id) do update set result = excluded.result, computed_at = excluded.computed_at;
  return _res;
end $function$;

-- public.employer_job_matches
CREATE OR REPLACE FUNCTION public.employer_job_matches(_job_id uuid, _limit integer DEFAULT 5)
 RETURNS TABLE(candidate_id uuid, display_name text, headline text, city text, state text, years_experience numeric, skills text[], recent_titles text[], experience jsonb, tier text, reasons text[], applied boolean, invited boolean, can_see_full boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare j public.jobs%rowtype; lim int; jtext text; jvec extensions.vector;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Not signed in'; end if;
  select * into j from public.jobs where id = _job_id;
  if not found or j.is_demo then raise exception 'Job not found'; end if;
  if not (private.is_admin() or private.can_see_job(j.id)) then raise exception 'Not your job'; end if;
  lim := case when private.is_admin() or j.post_type <> 'free' or private.has_paid_talent_access() then least(greatest(coalesce(_limit,5),1), 25) else least(greatest(coalesce(_limit,5),1), 5) end;
  jtext := lower(coalesce(j.title,'') || ' ' || regexp_replace(coalesce(j.description,''), '<[^>]+>', ' ', 'g'));
  select e.embedding into jvec from private.embeddings e where e.kind = 'job' and e.ref_id = j.id;

  return query
  with c as (
    select cp.*, p.full_name,
      case when jvec is not null and ce.embedding is not null then 1 - (ce.embedding <=> jvec) end as sim,
      array(select s from unnest(cp.skills) s where length(s) >= 3 and position(lower(s) in jtext) > 0 limit 5) as matched
    from private.discoverable_candidates() d
    join public.candidate_profiles cp on cp.user_id = d.user_id
    join public.profiles p on p.id = cp.user_id
    left join private.embeddings ce on ce.kind = 'candidate' and ce.ref_id = cp.user_id
  ), s as (
    select c.*,
      greatest(0, least(1, (coalesce(c.sim, 0.3) - 0.3) / 0.35)) as s_sim,
      case when j.work_arrangement = 'remote' then 1
           when c.market_slug is not null and c.market_slug = j.market_slug then 1
           when c.state is not null and c.state = j.state then 0.6 else 0 end as s_loc,
      case when (j.category_slug || '/' || coalesce(j.subcategory_slug,'')) = any(c.preferred_categories) then 1
           when exists (select 1 from unnest(c.preferred_categories) pc where split_part(pc,'/',1) = j.category_slug) then 0.7 else 0 end as s_cat,
      least(1, cardinality(c.matched) / 3.0) as s_skill
    from c
  ), t as (
    select s.*,
      0.75 * s.s_sim + 0.10 * s.s_skill + 0.15 * (0.5 * s.s_loc + 0.5 * s.s_cat) * least(1, s.s_sim / 0.5) as total
    from s
  )
  select t.user_id,
    case when private.can_view_candidate(t.user_id) or private.is_admin() then t.full_name else private.masked_name(t.full_name) end,
    t.headline, t.city, t.state, t.years_experience,
    t.skills[1:8], t.job_titles[1:2],
    coalesce((select jsonb_agg(jsonb_build_object('title', e->>'title', 'company', e->>'company', 'start', e->>'start', 'end', e->>'end')) from (select e from jsonb_array_elements(t.experience) e limit 3) x), '[]'::jsonb),
    case when t.total >= 0.70 then 'strong' when t.total >= 0.55 then 'good' else 'potential' end,
    array_remove(array[
      case when t.s_sim >= 0.7 then 'Work history fits this job'
           when t.s_sim >= 0.45 then 'Related work history' end,
      case when cardinality(t.matched) > 0 then 'Skills: ' || array_to_string(t.matched, ', ') end,
      case when t.s_loc = 1 and j.work_arrangement <> 'remote' then 'Lives in the area'
           when t.s_loc = 0.6 then 'Same state' end,
      case when t.s_cat > 0 then 'Interested in this field' end,
      case when t.years_experience >= 1 then to_char(t.years_experience, 'FM990.0') || ' yrs experience' end
    ], null),
    exists (select 1 from public.applications a where a.job_id = j.id and a.candidate_id = t.user_id),
    exists (select 1 from public.job_invites i where i.job_id = j.id and i.candidate_id = t.user_id),
    (private.can_view_candidate(t.user_id) or private.is_admin())
  from t
  where t.total >= 0.40 and coalesce(t.sim, 0) >= 0.50
  order by t.total desc
  limit lim;
end $function$;

-- public.invite_candidate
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
  if not (private.can_see_job(j.id) or private.is_admin()) then raise exception 'Not your job'; end if;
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

-- public.recruit_send
CREATE OR REPLACE FUNCTION public.recruit_send(_job_id uuid, _candidate_ids uuid[], _message text, _request text DEFAULT NULL::text, _criteria jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  j public.jobs%rowtype; _uid uuid := auth.uid(); _msg text; _camp uuid; _cid uuid; _first text; _body text;
  _inv uuid; _conv uuid; _tier text; _tiers jsonb; _sent int := 0; _skipped jsonb := '[]'::jsonb; _ids uuid[]; _crit jsonb;
begin
  if _uid is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  select * into j from public.jobs where id = _job_id;
  if not found or j.is_demo then raise exception 'Job not found'; end if;
  if not (private.can_see_job(j.id) or private.is_admin()) then raise exception 'Job not found'; end if;
  if j.status <> 'active' then raise exception 'Only live jobs can be used for outreach'; end if;

  select array_agg(distinct x) into _ids from unnest(coalesce(_candidate_ids, '{}')) x where x is not null;
  if _ids is null or cardinality(_ids) = 0 then raise exception 'Pick at least one candidate'; end if;
  if cardinality(_ids) > 25 then raise exception 'You can contact up to 25 candidates at a time'; end if;

  _msg := trim(regexp_replace(coalesce(_message, ''), E'[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]', '', 'g'));
  if _msg = '' then raise exception 'Write a message first'; end if;
  if char_length(_msg) > 450 then raise exception 'Please keep the message under 450 characters'; end if;
  if private.sensitive_reason(_msg) is not null then
    raise exception 'Your message looks like it includes private details (%). Please remove them.', private.sensitive_reason(_msg);
  end if;
  _crit := case when jsonb_typeof(_criteria) = 'object' and octet_length(_criteria::text) <= 4000 then _criteria else '{}'::jsonb end;

  select coalesce(jsonb_object_agg(m.candidate_id, m.tier), '{}'::jsonb) into _tiers
    from public.employer_job_matches(j.id, 25) m;

  insert into public.recruit_campaigns(company_id, job_id, created_by, request, criteria, message)
  values (j.company_id, j.id, _uid, nullif(left(trim(coalesce(_request, '')), 500), ''), _crit, _msg)
  returning id into _camp;

  foreach _cid in array _ids loop
    begin
      if exists (select 1 from public.recruit_contacts rc where rc.job_id = j.id and rc.candidate_id = _cid) then
        raise exception 'Already contacted for this job';
      end if;
      if exists (select 1 from public.conversations c where c.company_id = j.company_id and c.candidate_id = _cid and c.blocked_by_candidate) then
        raise exception 'This job seeker is not accepting messages from you';
      end if;
      select nullif(split_part(trim(coalesce(p.full_name, '')), ' ', 1), '') into _first from public.profiles p where p.id = _cid;
      _body := left(replace(_msg, '{first_name}', coalesce(_first, 'there')), 500);

      _inv := public.invite_candidate(j.id, _cid, _body);
      _conv := public.start_conversation(_cid, j.id);

      insert into public.messages(conversation_id, sender_id, sender_side, body, flagged, flag_reason)
      values (_conv, _uid, 'employer', _body, false, null);
      update public.conversations
         set last_message_at = now(), last_message_preview = left(_body, 140), last_sender_side = 'employer',
             employer_read_at = now(), closed_by_employer = false, closed_at = null
       where id = _conv;

      _tier := _tiers ->> _cid::text;
      insert into public.recruit_contacts(campaign_id, company_id, job_id, candidate_id, invite_id, conversation_id, tier)
      values (_camp, j.company_id, j.id, _cid, _inv, _conv, _tier);
      _sent := _sent + 1;
    exception when others then
      _skipped := _skipped || jsonb_build_object('candidate_id', _cid, 'reason', sqlerrm);
    end;
  end loop;

  if _sent = 0 then
    delete from public.recruit_campaigns where id = _camp;
    _camp := null;
  else
    insert into public.audit_log(actor_id, action, target_type, target_id, details)
    values (_uid, 'recruit_sent', 'job', j.id, jsonb_build_object('campaign_id', _camp, 'sent', _sent, 'skipped', jsonb_array_length(_skipped)));
  end if;
  return jsonb_build_object('campaign_id', _camp, 'sent', _sent, 'skipped', _skipped);
end $function$;

-- public.recruit_candidates
CREATE OR REPLACE FUNCTION public.recruit_candidates(_job_id uuid, _min_years numeric DEFAULT NULL::numeric, _skills text[] DEFAULT NULL::text[])
 RETURNS TABLE(candidate_id uuid, display_name text, headline text, city text, state text, years_experience numeric, skills text[], recent_titles text[], tier text, reasons text[], skill_hits text[], applied boolean, invited boolean, contacted boolean, can_contact boolean, can_see_full boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _company uuid; _sk text[];
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  select j.company_id into _company from public.jobs j where j.id = _job_id;
  if _company is null or not (private.can_see_job(_job_id) or private.is_admin()) then raise exception 'Job not found'; end if;
  if _min_years is not null and (_min_years < 0 or _min_years > 60) then raise exception 'Experience must be between 0 and 60 years'; end if;
  select coalesce(array_agg(distinct lower(left(trim(s), 40))) filter (where length(trim(s)) >= 2), '{}')
    into _sk from (select unnest(coalesce(_skills, '{}')) s limit 10) x;
  return query
    with m as (select * from public.employer_job_matches(_job_id, 25)),
    h as (
      select m.*,
        array(select s from unnest(_sk) s
               where exists (select 1 from unnest(coalesce(m.skills, '{}') || coalesce(m.recent_titles, '{}')) cs where position(s in lower(cs)) > 0)
                  or position(s in lower(coalesce(m.headline, ''))) > 0) as hits
      from m
      where _min_years is null or coalesce(m.years_experience, 0) >= _min_years
    )
    select h.candidate_id, h.display_name, h.headline, h.city, h.state, h.years_experience,
           h.skills, h.recent_titles, h.tier, h.reasons, h.hits,
           h.applied, h.invited,
           exists (select 1 from public.recruit_contacts rc where rc.job_id = _job_id and rc.candidate_id = h.candidate_id),
           not h.applied and not h.invited
             and not exists (select 1 from public.conversations c where c.company_id = _company and c.candidate_id = h.candidate_id and c.blocked_by_candidate),
           h.can_see_full
      from h
     order by case h.tier when 'strong' then 0 when 'good' then 1 else 2 end, cardinality(h.hits) desc;
end $function$;

-- public.recruit_campaign_contacts
CREATE OR REPLACE FUNCTION public.recruit_campaign_contacts(_campaign_id uuid)
 RETURNS TABLE(contact_id uuid, candidate_id uuid, display_name text, headline text, city text, state text, tier text, stage text, application_id uuid, conversation_id uuid, contacted_at timestamp with time zone, last_reply_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _company uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  select c.company_id into _company from public.recruit_campaigns c where c.id = _campaign_id;
  if _company is null or not (private.is_admin() or exists (select 1 from public.recruit_campaigns c2 where c2.id = _campaign_id and private.can_see_job(c2.job_id))) then raise exception 'Campaign not found'; end if;
  return query
    select rc.id, rc.candidate_id,
           case when a.id is not null or private.can_view_candidate(rc.candidate_id) or private.is_admin()
                then coalesce(nullif(trim(p.full_name), ''), 'Candidate') else private.masked_name(p.full_name) end,
           cp.headline, cp.city, cp.state, rc.tier,
           private.recruit_stage(a.status, i.status, lr.last_at is not null),
           a.id, rc.conversation_id, rc.created_at, lr.last_at
      from public.recruit_contacts rc
      left join public.profiles p on p.id = rc.candidate_id
      left join public.candidate_profiles cp on cp.user_id = rc.candidate_id
      left join public.applications a on a.job_id = rc.job_id and a.candidate_id = rc.candidate_id
      left join public.job_invites i on i.id = rc.invite_id
      left join lateral (select max(mm.created_at) as last_at from public.messages mm
                          where mm.conversation_id = rc.conversation_id and mm.sender_side = 'candidate') lr on true
     where rc.campaign_id = _campaign_id
     order by case private.recruit_stage(a.status, i.status, lr.last_at is not null)
                when 'hired' then 0 when 'interview' then 1 when 'applied' then 2 when 'replied' then 3
                when 'contacted' then 4 else 5 end, rc.created_at;
end $function$;

-- public.recruit_campaigns_list
CREATE OR REPLACE FUNCTION public.recruit_campaigns_list(_job_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(campaign_id uuid, job_id uuid, job_title text, job_status job_status, request text, criteria jsonb, message text, created_at timestamp with time zone, contacted bigint, replied bigint, applied bigint, interview bigint, hired bigint, not_interested bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  return query
    with s as (
      select rc.campaign_id,
             private.recruit_stage(a.status, i.status,
               exists (select 1 from public.messages mm where mm.conversation_id = rc.conversation_id and mm.sender_side = 'candidate')) as stage
        from public.recruit_contacts rc
        left join public.applications a on a.job_id = rc.job_id and a.candidate_id = rc.candidate_id
        left join public.job_invites i on i.id = rc.invite_id
    )
    select c.id, j.id, j.title, j.status, c.request, c.criteria, c.message, c.created_at,
           count(s.stage),
           count(s.stage) filter (where s.stage <> 'contacted'),
           count(s.stage) filter (where s.stage in ('applied', 'interview', 'hired')),
           count(s.stage) filter (where s.stage in ('interview', 'hired')),
           count(s.stage) filter (where s.stage = 'hired'),
           count(s.stage) filter (where s.stage = 'not_interested')
      from public.recruit_campaigns c
      join public.jobs j on j.id = c.job_id
      left join s on s.campaign_id = c.id
     where (private.can_see_job(c.job_id) or private.is_admin())
       and (_job_id is null or c.job_id = _job_id)
     group by c.id, j.id
     order by c.created_at desc
     limit 200;
end $function$;

-- public.employer_referral_payouts
CREATE OR REPLACE FUNCTION public.employer_referral_payouts(_job_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(application_id uuid, job_id uuid, job_title text, candidate_name text, referrer_name text, referrer_email text, bonus numeric, payout_state text, status text, due_at timestamp with time zone, paid_on date, flagged boolean, applied_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if not private.is_active_user() then raise exception 'Your account is paused'; end if;
  return query
    select a.id, j.id, j.title,
           coalesce(nullif(trim(p.full_name), ''), 'Candidate'),
           coalesce(nullif(trim(rp.full_name), ''), 'A JobsAnytime user'),
           case when a.referral_state in ('due', 'paid') then rp.email end,
           a.referral_bonus, a.referral_state,
           private.referral_status(a.status, j.status, a.referral_state),
           a.referral_due_at, a.referral_paid_on, a.referral_flagged_at is not null, a.created_at
      from public.applications a
      join public.jobs j on j.id = a.job_id
      left join public.profiles p on p.id = a.candidate_id
      left join public.profiles rp on rp.id = a.referrer_id
     where a.referrer_id is not null
       and (private.can_see_job(j.id) or private.is_admin())
       and (_job_id is null or a.job_id = _job_id)
     order by (a.referral_state = 'due') desc, a.created_at desc
     limit 500;
end $function$;

-- public.referral_hold_info
CREATE OR REPLACE FUNCTION public.referral_hold_info(_ids uuid[])
 RETURNS TABLE(application_id uuid, charged_at timestamp with time zone, hold_until timestamp with time zone, refunded_at timestamp with time zone, referrer_share numeric, fee numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _pct numeric := coalesce((public.referral_settings()->>'fee_pct')::numeric, 15);
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  return query
    select a.id, a.referral_charged_at, a.referral_hold_until, a.referral_refunded_at,
           round(a.referral_bonus * (100 - _pct) / 100, 2), round(a.referral_bonus * _pct / 100, 2)
      from public.applications a join public.jobs j on j.id = a.job_id
     where a.id = any(_ids[1:500]) and a.referrer_id is not null
       and (private.is_admin() or private.can_see_job(j.id) or a.referrer_id = auth.uid());
end $function$;

-- public.flag_referral
CREATE OR REPLACE FUNCTION public.flag_referral(_application_id uuid, _reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _a record; _r text := nullif(trim(_reason), '');
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if not private.is_active_user() then raise exception 'Your account is paused'; end if;
  if _r is null or char_length(_r) < 3 then raise exception 'Please say why you are flagging this referral'; end if;
  if char_length(_r) > 500 then raise exception 'Please keep the reason under 500 characters'; end if;
  select a.id, a.referral_state, a.referrer_id, j.company_id, j.id as job_id
    into _a from public.applications a join public.jobs j on j.id = a.job_id where a.id = _application_id;
  if not found or _a.referrer_id is null then raise exception 'Referral not found'; end if;
  if not (private.can_see_job(_a.job_id) or private.is_admin()) then raise exception 'Not allowed'; end if;
  if _a.referral_state = 'voided' then raise exception 'This referral is already voided'; end if;
  update public.applications set referral_flagged_at = now() where id = _application_id;
  insert into public.audit_log(actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'referral_flagged', 'application', _application_id, jsonb_build_object('reason', _r));
  return jsonb_build_object('ok', true);
end $function$;

-- public.employer_mark_seen
CREATE OR REPLACE FUNCTION public.employer_mark_seen(_kind text, _ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int := 0;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  if _kind not in ('application', 'screening') then raise exception 'Unknown item type'; end if;
  if _ids is null or cardinality(_ids) = 0 then return 0; end if;
  if cardinality(_ids) > 500 then raise exception 'Too many items at once'; end if;
  if _kind = 'application' then
    insert into public.employer_seen(company_id, kind, ref_id, seen_by)
    select j.company_id, 'application', a.id, auth.uid()
      from public.applications a join public.jobs j on j.id = a.job_id
     where a.id = any(_ids) and private.can_see_job(j.id)
    on conflict do nothing;
  else
    insert into public.employer_seen(company_id, kind, ref_id, seen_by)
    select j.company_id, 'screening', s.id, auth.uid()
      from public.prescreen_sessions s join public.jobs j on j.id = s.job_id
     where s.id = any(_ids) and private.can_see_job(j.id)
    on conflict do nothing;
  end if;
  get diagnostics n = row_count;
  return n;
end $function$;

-- public.employer_mark_viewed
CREATE OR REPLACE FUNCTION public.employer_mark_viewed(_application_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  insert into public.application_views(application_id, viewed_by)
  select a.id, auth.uid() from public.applications a join public.jobs j on j.id = a.job_id
   where a.id = _application_id and private.can_see_job(j.id)
  on conflict (application_id) do nothing;
  return found;
end $function$;

-- public.job_hidden_salary
CREATE OR REPLACE FUNCTION public.job_hidden_salary(_job_id uuid)
 RETURNS TABLE(salary_min numeric, salary_max numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (select 1 from public.jobs j where j.id = _job_id and (private.can_see_job(j.id) or private.is_admin())) then
    raise exception 'Not allowed';
  end if;
  return query select h.salary_min, h.salary_max from private.job_hidden_salaries h where h.job_id = _job_id;
end $function$;

-- public.my_conversations
CREATE OR REPLACE FUNCTION public.my_conversations()
 RETURNS TABLE(id uuid, side text, other_name text, other_subtitle text, job_id uuid, job_title text, application_id uuid, application_status text, last_message_at timestamp with time zone, last_message_preview text, last_from_me boolean, unread boolean, blocked boolean, can_see_full boolean, closed boolean, can_reply boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select c.id, 'candidate', co.name, coalesce(nullif(concat_ws(', ', co.city, co.state), ''), ''), c.job_id, j.title,
    a.id, a.status::text, c.last_message_at, c.last_message_preview, coalesce(c.last_sender_side = 'candidate', false),
    coalesce(c.last_sender_side = 'employer' and (c.candidate_read_at is null or c.candidate_read_at < c.last_message_at), false),
    c.blocked_by_candidate, true,
    c.closed_by_employer,
    (not c.closed_by_employer and private.employer_has_messaged(c.id))
  from public.conversations c join public.companies co on co.id = c.company_id
  left join public.jobs j on j.id = c.job_id
  left join public.applications a on a.job_id = c.job_id and a.candidate_id = c.candidate_id
  where c.candidate_id = auth.uid()
  union all
  select c.id, 'employer',
    case when private.can_view_candidate(c.candidate_id) then coalesce(nullif(trim(p.full_name),''), 'Job seeker') else private.masked_name(p.full_name) end,
    coalesce(cp.headline, ''), c.job_id, j.title,
    a.id, a.status::text, c.last_message_at, c.last_message_preview, coalesce(c.last_sender_side = 'employer', false),
    coalesce(c.last_sender_side = 'candidate' and (c.employer_read_at is null or c.employer_read_at < c.last_message_at), false),
    c.blocked_by_candidate, private.can_view_candidate(c.candidate_id),
    c.closed_by_employer,
    (not c.blocked_by_candidate)
  from public.conversations c
  join public.profiles p on p.id = c.candidate_id
  left join public.candidate_profiles cp on cp.user_id = c.candidate_id
  left join public.jobs j on j.id = c.job_id
  left join public.applications a on a.job_id = c.job_id and a.candidate_id = c.candidate_id
  where private.can_see_conversation(c.id) and c.candidate_id <> auth.uid()
  order by 9 desc
  limit 200
$function$;

-- public.mark_conversation_read
CREATE OR REPLACE FUNCTION public.mark_conversation_read(_conversation_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.conversations%rowtype;
begin
  select * into c from public.conversations where id = _conversation_id;
  if not found then return; end if;
  if c.candidate_id = auth.uid() then update public.conversations set candidate_read_at = now() where id = c.id;
  elsif private.can_see_conversation(c.id) then update public.conversations set employer_read_at = now() where id = c.id;
  end if;
end $function$;

-- public.send_message
CREATE OR REPLACE FUNCTION public.send_message(_conversation_id uuid, _body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.conversations%rowtype; side text; b text; mid uuid; reason text;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Not signed in'; end if;
  select * into c from public.conversations where id = _conversation_id for update;
  if not found then raise exception 'Conversation not found'; end if;
  if c.candidate_id = auth.uid() then side := 'candidate';
  elsif private.can_see_conversation(c.id) then side := 'employer';
  else raise exception 'Conversation not found'; end if;
  if side = 'employer' and c.blocked_by_candidate then raise exception 'This job seeker is not accepting messages from you.'; end if;
  if side = 'candidate' then
    if not private.employer_has_messaged(c.id) then
      raise exception 'You can reply once the employer messages you.';
    end if;
    if c.closed_by_employer then
      raise exception 'The employer closed this conversation.';
    end if;
  end if;
  b := trim(regexp_replace(coalesce(_body,''), E'[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]', '', 'g'));
  if b = '' then raise exception 'Write a message first'; end if;
  if char_length(b) > 4000 then raise exception 'Messages can be up to 4,000 characters'; end if;
  if (select count(*) from public.messages where sender_id = auth.uid() and created_at > now() - interval '5 minutes') >= 30 then
    raise exception 'You are sending messages too fast. Please wait a few minutes.';
  end if;
  reason := private.sensitive_reason(b);
  insert into public.messages (conversation_id, sender_id, sender_side, body, flagged, flag_reason)
  values (c.id, auth.uid(), side, b, reason is not null, reason) returning id into mid;
  update public.conversations set last_message_at = now(), last_message_preview = left(b, 140), last_sender_side = side,
    employer_read_at = case when side = 'employer' then now() else employer_read_at end,
    candidate_read_at = case when side = 'candidate' then now() else candidate_read_at end,
    -- an employer writing in a closed chat reopens it
    closed_by_employer = case when side = 'employer' then false else closed_by_employer end,
    closed_at = case when side = 'employer' then null else closed_at end
   where id = c.id;
  if not exists (select 1 from public.notification_queue q where q.kind = 'new_message' and q.ref_id = c.id
                  and (q.data->>'to_side') = case when side = 'employer' then 'candidate' else 'employer' end
                  and q.created_at > now() - interval '30 minutes') then
    perform private.enqueue_notification('new_message', c.id, jsonb_build_object('to_side', case when side = 'employer' then 'candidate' else 'employer' end, 'message_id', mid));
  end if;
  return mid;
end $function$;

-- public.set_conversation_closed
CREATE OR REPLACE FUNCTION public.set_conversation_closed(_conversation_id uuid, _closed boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare comp uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Not signed in'; end if;
  select company_id into comp from public.conversations where id = _conversation_id;
  if comp is null or not private.can_see_conversation(_conversation_id) then raise exception 'Conversation not found'; end if;
  update public.conversations
     set closed_by_employer = coalesce(_closed, false),
         closed_at = case when coalesce(_closed, false) then now() else null end
   where id = _conversation_id;
end $function$;

-- public.start_conversation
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
  if _job_id is not null and not private.can_see_job(_job_id) then raise exception 'Job not found'; end if;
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

-- public.agency_clients_overview
CREATE OR REPLACE FUNCTION public.agency_clients_overview()
 RETURNS TABLE(client_id uuid, name text, notes text, archived boolean, created_at timestamp with time zone, jobs_live bigint, jobs_total bigint, applicants bigint, new_applicants bigint, hired bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _company uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  select m.company_id into _company from public.company_members m where m.user_id = auth.uid() order by m.created_at limit 1;
  if _company is null then raise exception 'Employers only'; end if;
  return query
    select a.id, a.name, a.notes, a.archived_at is not null, a.created_at,
           count(distinct j.id) filter (where j.status = 'active'),
           count(distinct j.id),
           count(ap.id),
           count(ap.id) filter (where ap.status = 'applied'),
           count(ap.id) filter (where ap.status = 'hired')
      from public.agency_clients a
      left join public.jobs j on j.client_id = a.id and j.company_id = a.company_id and private.can_see_job(j.id)
      left join public.applications ap on ap.job_id = j.id
     where a.company_id = _company
     group by a.id
     order by (a.archived_at is not null), lower(a.name)
     limit 500;
end $function$;

-- public.employer_ats_job_links
CREATE OR REPLACE FUNCTION public.employer_ats_job_links()
 RETURNS TABLE(job_id uuid, title text, status text, external_job_id text, external_job_name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _co uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  return query
    select j.id, j.title, j.status::text, l.external_job_id, l.external_job_name
      from public.jobs j
      left join public.ats_job_links l on l.job_id = j.id
                and l.provider = (select c.provider from public.ats_connections c where c.company_id = _co)
     where j.company_id = _co and private.can_see_job(j.id) and not j.is_demo and j.status in ('active', 'paused', 'pending_approval', 'draft')
     order by (j.status = 'active') desc, j.created_at desc
     limit 200;
end $function$;

-- public.employer_ats_log
CREATE OR REPLACE FUNCTION public.employer_ats_log(_status text DEFAULT NULL::text, _limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, application_id uuid, job_id uuid, job_title text, applicant_name text, status text, source text, attempts integer, last_error text, warning text, created_at timestamp with time zone, sent_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _co uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  if _status is not null and _status not in ('waiting', 'queued', 'sending', 'sent', 'failed') then raise exception 'Unknown status'; end if;
  return query
    select s.id, s.application_id, s.job_id, j.title, coalesce(nullif(trim(p.full_name), ''), 'Applicant'),
           s.status, s.source, s.attempts, s.last_error, s.warning, s.created_at, s.sent_at
      from public.ats_syncs s
      left join public.jobs j on j.id = s.job_id
      left join public.profiles p on p.id = s.candidate_id
     where s.company_id = _co and private.can_see_job(s.job_id) and (_status is null or s.status = _status or (_status = 'waiting' and s.status in ('queued', 'sending')))
     order by s.created_at desc
     limit least(greatest(coalesce(_limit, 50), 1), 200);
end $function$;

-- public.employer_ats_send
CREATE OR REPLACE FUNCTION public.employer_ats_send(_application_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare _co uuid; c public.ats_connections; _a record; _sid uuid; _n int := 0;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  select * into c from public.ats_connections where company_id = _co;
  if not found then raise exception 'Connect your ATS first'; end if;
  if c.status <> 'ok' then raise exception 'Check your ATS connection first (Settings → ATS)'; end if;
  if coalesce(cardinality(_application_ids), 0) = 0 then return 0; end if;
  if cardinality(_application_ids) > 50 then raise exception 'Send up to 50 at a time'; end if;
  for _a in
    select a.id, a.job_id, a.candidate_id from public.applications a join public.jobs j on j.id = a.job_id
     where a.id = any(_application_ids) and j.company_id = _co and private.can_see_job(j.id)
  loop
    insert into public.ats_syncs (company_id, application_id, job_id, candidate_id, provider, source, created_by)
    values (_co, _a.id, _a.job_id, _a.candidate_id, c.provider, 'manual', auth.uid())
    on conflict (application_id, provider) where application_id is not null do update
       set status = 'queued', attempts = 0, next_try_at = now(), last_error = null, warning = null, source = 'manual',
           created_by = auth.uid(), updated_at = now()
     where public.ats_syncs.status in ('failed', 'sent')
    returning id into _sid;
    if _sid is not null then _n := _n + 1; perform private.ats_dispatch(_sid); end if;
    _sid := null;
  end loop;
  return _n;
end $function$;

-- private.inapp_from_event (notifications)
CREATE OR REPLACE FUNCTION private.inapp_from_event(_kind text, _ref uuid, _data jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; j record; s record; c record; n text; st text;
begin
  if _kind = 'application_created' then
    select ap.id, ap.candidate_id, jb.id job_id, jb.title, jb.company_id into a
      from public.applications ap join public.jobs jb on jb.id = ap.job_id where ap.id = _ref;
    if found then
      select coalesce(nullif(trim(full_name),''), 'A job seeker') into n from public.profiles where id = a.candidate_id;
      perform private.notify_job_members(a.job_id, _kind, 'New applicant for ' || a.title, n || ' applied.', '/employer/applicants?app=' || a.id);
    end if;
  elsif _kind = 'application_status' then
    select ap.id, ap.candidate_id, jb.title, coalesce(jb.employer_label, co.name) company into a
      from public.applications ap join public.jobs jb on jb.id = ap.job_id join public.companies co on co.id = jb.company_id where ap.id = _ref;
    st := coalesce(_data->>'status', '');
    if found and st in ('interview','hired','not_a_fit') then
      perform private.notify_user(a.candidate_id, _kind,
        case st when 'interview' then a.company || ' wants to interview you'
                when 'hired' then 'Congratulations! You were hired'
                else 'Update on your application' end,
        case st when 'interview' then 'For ' || a.title || '. Check your messages.'
                when 'hired' then a.company || ' marked you as hired for ' || a.title || '.'
                else a.company || ' decided not to move forward for ' || a.title || '.' end,
        '/candidate/applications');
    end if;
  elsif _kind = 'job_submitted' then
    select title, id into j from public.jobs where id = _ref;
    if found then
      insert into public.notifications (user_id, kind, title, body, link)
      select r.user_id, _kind, 'Job waiting for approval', left(j.title, 300), '/admin/jobs' from public.user_roles r where r.role = 'admin';
    end if;
  elsif _kind in ('job_approved','job_rejected') then
    select id, title, company_id into j from public.jobs where id = _ref;
    if found then
      perform private.notify_job_members(j.id, _kind,
        case when _kind = 'job_approved' then 'Your job is live' else 'Your job needs a few changes' end,
        j.title, case when _kind = 'job_approved' then '/employer/jobs' else '/employer/jobs?tab=needs_changes' end);
    end if;
  elsif _kind = 'payment_receipt' then
    select p.user_id, p.amount_cents, p.product into c from public.payments p where p.id = _ref;
    if found then perform private.notify_user(c.user_id, _kind,
      case when c.product = 'credits' then 'Interview credit added' else 'Payment received' end,
      case when c.product = 'credits' then '$' || to_char(c.amount_cents / 100.0, 'FM999990.00') || ' was added to your interview credit.'
           else '$' || to_char(c.amount_cents / 100.0, 'FM999990.00') || ' – thank you.' end, '/employer/billing'); end if;
  elsif _kind = 'job_invite' then
    select i.candidate_id, jb.title, coalesce(jb.employer_label, co.name) company into a
      from public.job_invites i join public.jobs jb on jb.id = i.job_id join public.companies co on co.id = jb.company_id where i.id = _ref;
    if found then perform private.notify_user(a.candidate_id, _kind, a.company || ' invited you to apply', a.title, '/candidate/invites'); end if;
  elsif _kind = 'new_message' then
    select cv.id, cv.candidate_id, cv.company_id, coalesce(jb.employer_label, co.name) company, jb.title into c
      from public.conversations cv join public.companies co on co.id = cv.company_id left join public.jobs jb on jb.id = cv.job_id where cv.id = _ref;
    if found then
      if _data->>'to_side' = 'candidate' then
        perform private.notify_user(c.candidate_id, _kind, 'New message from ' || c.company, coalesce('About ' || c.title, null), '/candidate/messages?c=' || c.id);
      elsif _data->>'to_side' = 'employer' then
        select case when exists (select 1 from public.applications ap join public.jobs jb on jb.id = ap.job_id
                                  where ap.candidate_id = c.candidate_id and jb.company_id = c.company_id)
                    then coalesce(nullif(trim(full_name),''), 'A job seeker') else private.masked_name(full_name) end
          into n from public.profiles where id = c.candidate_id;
        perform private.notify_conversation_members(c.id, _kind, 'New message from ' || coalesce(n, 'a job seeker'), coalesce('About ' || c.title, null), '/employer/messages?c=' || c.id);
      end if;
    end if;
  elsif _kind = 'prescreen_invite' then
    select ps.id, ps.candidate_id, jb.title, coalesce(jb.employer_label, co.name) company into s
      from public.prescreen_sessions ps join public.jobs jb on jb.id = ps.job_id join public.companies co on co.id = jb.company_id where ps.id = _ref;
    if found then perform private.notify_user(s.candidate_id, _kind, 'Next step: a short interview', s.company || ' · ' || s.title, '/candidate/interview/' || s.id); end if;
  elsif _kind = 'prescreen_completed' then
    select ps.id, ps.candidate_id, ps.job_id, jb.title, jb.company_id into s
      from public.prescreen_sessions ps join public.jobs jb on jb.id = ps.job_id where ps.id = _ref;
    if found then
      select coalesce(nullif(trim(full_name),''), 'An applicant') into n from public.profiles where id = s.candidate_id;
      perform private.notify_job_members(s.job_id, _kind, n || ' finished the interview', s.title, '/employer/interviews?job=' || s.job_id);
    end if;
  elsif _kind = 'applicants_waiting' then
    perform private.notify_members(_ref, _kind, case when _data->>'waiting' = '1' then '1 applicant is waiting for your answer' else coalesce(_data->>'waiting','Some') || ' applicants are waiting for your answer' end,
      'A quick "Not a fit" or next step keeps candidates happy.', '/employer/applicants?status=waiting');
  elsif _kind = 'job_closed_update' then
    select ap.candidate_id, jb.title, coalesce(jb.employer_label, co.name) company into a
      from public.applications ap join public.jobs jb on jb.id = ap.job_id join public.companies co on co.id = jb.company_id where ap.id = _ref;
    if found then perform private.notify_user(a.candidate_id, _kind, 'A job you applied to is closed', a.company || ' · ' || a.title, '/candidate/applications'); end if;
  end if;
exception when others then null;  -- never block the action that triggered it
end $function$;

-- 7) Item 2 / item 3 employer functions with the same rule
create or replace function public.employer_attention()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); r jsonb;
begin
  if uid is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  with my_companies as (select company_id from public.company_members where user_id = uid),
       my_jobs as (select j.id, j.status, j.company_id, j.post_type, j.paid_at, j.expires_at from public.jobs j
                    where j.company_id in (select company_id from my_companies) and not j.is_demo and private.job_visible_to(j.id, uid))
  select jsonb_build_object(
    'new_applicants', (select count(*) from public.applications a join my_jobs j on j.id = a.job_id
                        where a.status = 'applied'
                          and not exists (select 1 from public.employer_seen s where s.company_id = j.company_id and s.kind = 'application' and s.ref_id = a.id)),
    'screenings_ready', (select count(*) from public.prescreen_sessions ps join my_jobs j on j.id = ps.job_id
                          where ps.status = 'processed'
                            and not exists (select 1 from public.employer_seen s where s.company_id = j.company_id and s.kind = 'screening' and s.ref_id = ps.id)),
    'waiting_7_days', (select count(*) from public.applications a join my_jobs j on j.id = a.job_id
                        where a.status = 'applied' and a.created_at < now() - interval '7 days' and j.status in ('active', 'paused')),
    'unread_messages', public.my_unread_messages(),
    'jobs_need_changes', (select count(*) from my_jobs where status = 'rejected'),
    'drafts_waiting_payment', (select count(*) from my_jobs where status = 'draft' and post_type <> 'free' and paid_at is null),
    'jobs_expiring_soon', (select count(*) from my_jobs where status = 'active' and expires_at > now() and expires_at <= now() + interval '3 days'),
    'ats_needs_link', (select count(*) from (
        select s.job_id from private.ats_link_state s join my_jobs j on j.id = s.job_id
         where s.state in ('suggested', 'not_open', 'linked_closed') and j.status in ('active', 'paused', 'pending_approval')
        union
        select sy.job_id from public.ats_syncs sy join my_jobs j on j.id = sy.job_id where sy.status = 'held') x)
  ) into r;
  return r;
end $function$;

create or replace function public.employer_ats_link_states()
returns table (job_id uuid, link_source text, state text, suggestions jsonb, checked_at timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
declare _co uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  return query
    select jb.id, l.link_source, s.state, coalesce(s.suggestions, '[]'::jsonb), s.checked_at
      from public.jobs jb
      left join public.ats_job_links l on l.job_id = jb.id
      left join private.ats_link_state s on s.job_id = jb.id
     where jb.company_id = _co and not jb.is_demo and private.can_see_job(jb.id) and (l.job_id is not null or s.job_id is not null);
end $$;

create or replace function public.employer_ats_link_job(_job_id uuid, _external_job_id text, _external_job_name text DEFAULT NULL::text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare _co uuid; c public.ats_connections; _x text := nullif(trim(coalesce(_external_job_id, '')), '');
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  select * into c from public.ats_connections where company_id = _co;
  if not found then raise exception 'Connect your ATS first'; end if;
  if not exists (select 1 from public.jobs j where j.id = _job_id and j.company_id = _co and not j.is_demo and private.can_see_job(j.id)) then raise exception 'Job not found'; end if;
  if _x is null then delete from public.ats_job_links where job_id = _job_id; return; end if;
  if char_length(_x) > 64 or _x !~ '^[A-Za-z0-9-]+$' then raise exception 'That ATS job id isn''t valid'; end if;
  insert into public.ats_job_links (job_id, company_id, provider, external_job_id, external_job_name, link_source)
  values (_job_id, _co, c.provider, _x, left(nullif(trim(coalesce(_external_job_name, '')), ''), 200), 'manual')
  on conflict (job_id) do update set provider = excluded.provider, external_job_id = excluded.external_job_id,
     external_job_name = excluded.external_job_name, link_source = 'manual', updated_at = now();
  delete from private.ats_link_state where job_id = _job_id;
  perform private.ats_requeue_job(_job_id);
end $function$;

-- Queue: a private member sees and moves only their own jobs; "up" swaps with the nearest job they can see.
drop function if exists private.whatsapp_queue_move(uuid, uuid, integer);
create or replace function private.whatsapp_queue_move(_company uuid, _job uuid, _dir integer, _uid uuid default null)
returns void language plpgsql security definer set search_path to '' as $$
declare ids uuid[]; vis int[]; i int; vi int; k int; tmp uuid;
begin
  if _dir not in (-1, 1) then raise exception 'Move up or down only'; end if;
  select array_agg(q.job_id order by q.ord) into ids from private.whatsapp_queue_jobs(_company) q where not q.removed;
  select array_agg(s order by s) into vis from generate_subscripts(ids, 1) s
   where _uid is null or private.job_visible_to(ids[s], _uid);
  i := array_position(ids, _job);
  if i is null or not (i = any(coalesce(vis, '{}'))) then raise exception 'This job isn''t in the WhatsApp queue'; end if;
  vi := array_position(vis, i) + _dir;
  if vi < 1 or vi > array_length(vis, 1) then return; end if;
  k := vis[vi];
  tmp := ids[i]; ids[i] := ids[k]; ids[k] := tmp;
  insert into private.whatsapp_queue (job_id, company_id, position, updated_at)
  select ids[s], _company, s, now() from generate_subscripts(ids, 1) s
  on conflict (job_id) do update set position = excluded.position, updated_at = now();
end $$;
drop function if exists private.whatsapp_queue_hold(uuid, uuid, boolean);
create or replace function private.whatsapp_queue_hold(_company uuid, _job uuid, _remove boolean, _uid uuid default null)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from private.whatsapp_queue_jobs(_company) q where q.job_id = _job)
     or (_uid is not null and not private.job_visible_to(_job, _uid)) then
    raise exception 'This job isn''t in the WhatsApp queue';
  end if;
  insert into private.whatsapp_queue (job_id, company_id, position, removed_at, removed_by, updated_at)
  values (_job, _company, null, case when _remove then now() end, case when _remove then auth.uid() end, now())
  on conflict (job_id) do update set removed_at = excluded.removed_at, removed_by = excluded.removed_by,
     position = case when _remove then private.whatsapp_queue.position else null end, updated_at = now();
end $$;
revoke all on function private.whatsapp_queue_move(uuid, uuid, integer, uuid), private.whatsapp_queue_hold(uuid, uuid, boolean, uuid) from public, anon, authenticated;
create or replace function public.employer_whatsapp_queue_move(_job_id uuid, _dir integer)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  perform private.whatsapp_queue_move(private.my_company(), _job_id, _dir, auth.uid());
end $$;
create or replace function public.employer_whatsapp_queue_hold(_job_id uuid, _remove boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  perform private.whatsapp_queue_hold(private.my_company(), _job_id, _remove, auth.uid());
end $$;
create or replace function public.employer_whatsapp_queue()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare _co uuid; s record;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  select * into s from private.whatsapp_plan_schedule() x where x.company_id = _co;
  return jsonb_build_object(
    'on_plan', s.company_id is not null, 'per_day', coalesce(s.per_day, 0), 'next_send_at', s.eta, 'sent_today_at', s.sent_today,
    'items', coalesce((select jsonb_agg(jsonb_build_object('job_id', q.job_id, 'title', q.title, 'slug', q.slug,
                         'published_at', q.published, 'removed', q.removed, 'position', q.ord,
                         'next_batch', not q.removed and q.ord <= coalesce(s.per_day, 0)) order by q.ord)
                       from private.whatsapp_queue_jobs(_co) q where private.can_see_job(q.job_id)), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(x order by x->>'sent_at' desc) from (
                       select jsonb_build_object('job_id', p.job_id, 'title', j.title, 'slug', j.slug, 'sent_at', p.sent_at) x
                         from private.whatsapp_plan_posts p join public.jobs j on j.id = p.job_id
                        where p.company_id = _co and private.can_see_job(p.job_id) order by p.sent_at desc limit 20) y), '[]'::jsonb));
end $$;

-- 8) Team page: setting + jobs each member can see
create or replace function public.team_overview(_company_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare c uuid := private.my_company(_company_id);
begin
  return jsonb_build_object(
    'company_id', c,
    'my_role', (select member_role from public.company_members where company_id = c and user_id = auth.uid()),
    'team_visibility', (select co.team_visibility from public.companies co where co.id = c),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'role', m.member_role, 'joined_at', m.created_at,
        'full_name', p.full_name, 'email', p.email,
        'jobs_visible', (select count(*) from public.jobs j where j.company_id = c and not j.is_demo
                           and j.status in ('active', 'paused', 'pending_approval', 'draft') and private.job_visible_to(j.id, m.user_id)))
        order by (m.member_role = 'owner') desc, m.created_at)
      from public.company_members m join public.profiles p on p.id = m.user_id where m.company_id = c), '[]'::jsonb),
    'jobs_total', (select count(*) from public.jobs j where j.company_id = c and not j.is_demo and j.status in ('active', 'paused', 'pending_approval', 'draft')),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'created_at', i.created_at) order by i.created_at desc)
      from public.company_invites i where i.company_id = c and i.accepted_at is null and i.revoked_at is null and i.created_at > now() - interval '14 days'), '[]'::jsonb));
end $function$;

create or replace function public.team_set_visibility(_visibility text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare c uuid := private.my_company();
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  if _visibility not in ('shared', 'private') then raise exception 'Choose Shared or Private'; end if;
  if c is null or not exists (select 1 from public.company_members m where m.company_id = c and m.user_id = auth.uid() and m.member_role = 'owner') then
    raise exception 'Only the account owner can change this';
  end if;
  update public.companies set team_visibility = _visibility, updated_at = now() where id = c;
end $$;
revoke all on function public.team_set_visibility(text) from public, anon;
grant execute on function public.team_set_visibility(text) to authenticated;
