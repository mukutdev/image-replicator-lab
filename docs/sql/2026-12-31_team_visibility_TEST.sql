begin;
create table if not exists private.ats_link_state (job_id uuid primary key references public.jobs(id) on delete cascade, company_id uuid not null, state text not null, suggestions jsonb not null default '[]', checked_at timestamptz not null default now());
alter table public.ats_syncs drop constraint if exists ats_syncs_status_check;
alter table public.ats_syncs add constraint ats_syncs_status_check check (status in ('queued', 'sending', 'sent', 'failed', 'held'));
create or replace function private.ats_requeue_job(_job_id uuid) returns integer language sql as $$ select 0 $$;
create table if not exists private.whatsapp_queue (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  position integer,                 -- null = after positioned jobs, by publish date
  removed_at timestamptz,           -- not null = held back from groups (still on the website)
  removed_by uuid,
  updated_at timestamptz not null default now()
);
alter table private.whatsapp_queue enable row level security;

create table if not exists private.whatsapp_company_order (
  company_id uuid primary key references public.companies(id) on delete cascade,
  position integer not null,
  updated_at timestamptz not null default now()
);
alter table private.whatsapp_company_order enable row level security;

-- Companies on a plan with daily WhatsApp posts, in send order.
create or replace function private.whatsapp_plan_companies()
returns table (company_id uuid, company text, per_day integer, ord integer)
language sql stable security definer set search_path to '' as $$
  select co.id, co.name, pl.whatsapp_jobs_per_day,
         (row_number() over (order by o.position nulls last, co.name))::int
    from public.companies co
    join lateral (select * from private.live_subscription(co.id)) s on s.id is not null
    join public.plans pl on pl.key = s.plan_key
    left join private.whatsapp_company_order o on o.company_id = co.id
   where coalesce(pl.whatsapp_jobs_per_day, 0) > 0 and not co.is_demo
$$;

-- A company's queue (approved for groups, not sent yet), in posting order. removed = held back.
create or replace function private.whatsapp_queue_jobs(_company uuid)
returns table (job_id uuid, title text, slug text, published timestamptz, removed boolean, ord integer)
language sql stable security definer set search_path to '' as $$
  select jb.id, jb.title, jb.slug, coalesce(jb.published_at, jb.created_at), q.removed_at is not null,
         (row_number() over (order by (q.removed_at is not null), q.position nulls last, coalesce(jb.published_at, jb.created_at), jb.id))::int
    from public.jobs jb
    left join private.whatsapp_queue q on q.job_id = jb.id
   where jb.company_id = _company and jb.status = 'active' and not coalesce(jb.is_demo, false)
     and not exists (select 1 from private.whatsapp_plan_posts p where p.job_id = jb.id)
     and exists (select 1 from private.approval_bot ab where ab.job_id = jb.id and ab.outcome = 'approved: website + groups')
     and not exists (select 1 from private.whatsapp_broadcasts b where b.job_id = jb.id)
$$;

-- Estimated next send per company (same rules as the cron: from 9:30 NY, one company per run, 90 min apart,
-- runs on :00/:30 until 6:30 PM; Friday/erev until 12:30; none on Shabbat/Yom Tov). eta null = next posting day.
create or replace function private.whatsapp_plan_schedule(_at timestamptz default now())
returns table (company_id uuid, company text, per_day integer, ord integer, waiting integer, sent_today timestamptz, eta timestamptz)
language plpgsql stable security definer set search_path to '' as $$
declare
  cfg jsonb := (select value from private.app_settings where key = 'whatsapp_plan_digest');
  ny timestamp := _at at time zone 'America/New_York';
  d date := (_at at time zone 'America/New_York')::date;
  start_t time := coalesce(cfg->>'start', '09:30')::time;
  gap interval := make_interval(mins => coalesce((cfg->>'gap_minutes')::int, 90));
  closed_day boolean;
  day_end time;
  last_any timestamptz;
  slot timestamp;
  r record;
begin
  select y.kind = 'yomtov' or extract(dow from d) = 6, case when y.kind = 'erev' or extract(dow from d) = 5 then '12:30'::time else '18:30'::time end
    into closed_day, day_end from (select 1) x left join private.yom_tov y on y.day = d;
  closed_day := coalesce(closed_day, false) or not coalesce((cfg->>'enabled')::boolean, false);
  select max(p.sent_at) into last_any from private.whatsapp_plan_posts p where (p.sent_at at time zone 'America/New_York')::date = d;
  slot := greatest(d + start_t,
                   coalesce((last_any at time zone 'America/New_York') + gap - interval '5 minutes', d + start_t),
                   ny);
  -- round up to the next cron run (:00 / :30)
  slot := date_trunc('hour', slot) + make_interval(mins => (ceil(extract(minute from slot) / 30.0) * 30)::int);
  for r in
    select c.company_id, c.company, c.per_day, c.ord,
           (select count(*) from private.whatsapp_queue_jobs(c.company_id) q where not q.removed)::int as waiting,
           (select max(p.sent_at) from private.whatsapp_plan_posts p where p.company_id = c.company_id and (p.sent_at at time zone 'America/New_York')::date = d) as sent
      from private.whatsapp_plan_companies() c order by c.ord
  loop
    company_id := r.company_id; company := r.company; per_day := r.per_day; ord := r.ord; waiting := r.waiting; sent_today := r.sent; eta := null;
    if r.sent is null and r.waiting > 0 and not closed_day and slot::time <= day_end and slot::date = d then
      eta := slot at time zone 'America/New_York';
      slot := slot + gap;
    end if;
    return next;
  end loop;
end $$;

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

do $p$ declare d text := pg_get_functiondef($q$public.employer_applicants(uuid,application_status)$q$::regprocedure); begin
  if position($q$where (private.is_company_member(j.company_id) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_applicants(uuid,application_status)$q$; end if;
  d := replace(d, $q$where (private.is_company_member(j.company_id) or private.is_admin())$q$, $q$where (private.can_see_job(j.id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_jobs_page(text,text,text,integer,integer)$q$::regprocedure); begin
  if position($q$where j.company_id in (select company_id from public.company_members where user_id = uid)$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_jobs_page(text,text,text,integer,integer)$q$; end if;
  d := replace(d, $q$where j.company_id in (select company_id from public.company_members where user_id = uid)$q$, $q$where j.company_id in (select company_id from public.company_members where user_id = uid)
       and private.job_visible_to(j.id, uid)$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_dashboard()$q$::regprocedure); begin
  if position($q$my_jobs as (select j.* from public.jobs j where j.company_id in (select company_id from my_companies)),$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_dashboard()$q$; end if;
  d := replace(d, $q$my_jobs as (select j.* from public.jobs j where j.company_id in (select company_id from my_companies)),$q$, $q$my_jobs as (select j.* from public.jobs j where j.company_id in (select company_id from my_companies) and private.job_visible_to(j.id, uid)),$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_match_summary()$q$::regprocedure); begin
  if position($q$where j.company_id in (select m.company_id from public.company_members m where m.user_id = uid)$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_match_summary()$q$; end if;
  d := replace(d, $q$where j.company_id in (select m.company_id from public.company_members m where m.user_id = uid)$q$, $q$where j.company_id in (select m.company_id from public.company_members m where m.user_id = uid)
       and private.job_visible_to(j.id, uid)$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_job_matches(uuid,integer)$q$::regprocedure); begin
  if position($q$private.is_company_member(j.company_id)) then raise exception$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_job_matches(uuid,integer)$q$; end if;
  d := replace(d, $q$private.is_company_member(j.company_id)) then raise exception$q$, $q$private.can_see_job(j.id)) then raise exception$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.invite_candidate(uuid,uuid,text)$q$::regprocedure); begin
  if position($q$if not (private.is_company_member(j.company_id) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.invite_candidate(uuid,uuid,text)$q$; end if;
  d := replace(d, $q$if not (private.is_company_member(j.company_id) or private.is_admin())$q$, $q$if not (private.can_see_job(j.id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.recruit_send(uuid,uuid[],text,text,jsonb)$q$::regprocedure); begin
  if position($q$if not (private.is_company_member(j.company_id) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.recruit_send(uuid,uuid[],text,text,jsonb)$q$; end if;
  d := replace(d, $q$if not (private.is_company_member(j.company_id) or private.is_admin())$q$, $q$if not (private.can_see_job(j.id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.recruit_candidates(uuid,numeric,text[])$q$::regprocedure); begin
  if position($q$if _company is null or not (private.is_company_member(_company) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.recruit_candidates(uuid,numeric,text[])$q$; end if;
  d := replace(d, $q$if _company is null or not (private.is_company_member(_company) or private.is_admin())$q$, $q$if _company is null or not (private.can_see_job(_job_id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.recruit_campaign_contacts(uuid)$q$::regprocedure); begin
  if position($q$if _company is null or not (private.is_company_member(_company) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.recruit_campaign_contacts(uuid)$q$; end if;
  d := replace(d, $q$if _company is null or not (private.is_company_member(_company) or private.is_admin())$q$, $q$if _company is null or not (private.is_admin() or exists (select 1 from public.recruit_campaigns c2 where c2.id = _campaign_id and private.can_see_job(c2.job_id)))$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.recruit_campaigns_list(uuid)$q$::regprocedure); begin
  if position($q$where (private.is_company_member(c.company_id) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.recruit_campaigns_list(uuid)$q$; end if;
  d := replace(d, $q$where (private.is_company_member(c.company_id) or private.is_admin())$q$, $q$where (private.can_see_job(c.job_id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_referral_payouts(uuid)$q$::regprocedure); begin
  if position($q$and (private.is_company_member(j.company_id) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_referral_payouts(uuid)$q$; end if;
  d := replace(d, $q$and (private.is_company_member(j.company_id) or private.is_admin())$q$, $q$and (private.can_see_job(j.id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.referral_hold_info(uuid[])$q$::regprocedure); begin
  if position($q$or private.is_company_member(j.company_id) or a.referrer_id$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.referral_hold_info(uuid[])$q$; end if;
  d := replace(d, $q$or private.is_company_member(j.company_id) or a.referrer_id$q$, $q$or private.can_see_job(j.id) or a.referrer_id$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.flag_referral(uuid,text)$q$::regprocedure); begin
  if position($q$select a.id, a.referral_state, a.referrer_id, j.company_id$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.flag_referral(uuid,text)$q$; end if;
  d := replace(d, $q$select a.id, a.referral_state, a.referrer_id, j.company_id$q$, $q$select a.id, a.referral_state, a.referrer_id, j.company_id, j.id as job_id$q$);
  if position($q$if not (private.is_company_member(_a.company_id) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.flag_referral(uuid,text)$q$; end if;
  d := replace(d, $q$if not (private.is_company_member(_a.company_id) or private.is_admin())$q$, $q$if not (private.can_see_job(_a.job_id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_mark_seen(text,uuid[])$q$::regprocedure); begin
  if position($q$and private.is_company_member(j.company_id)$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_mark_seen(text,uuid[])$q$; end if;
  d := replace(d, $q$and private.is_company_member(j.company_id)$q$, $q$and private.can_see_job(j.id)$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_mark_viewed(uuid)$q$::regprocedure); begin
  if position($q$and private.is_company_member(j.company_id)$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_mark_viewed(uuid)$q$; end if;
  d := replace(d, $q$and private.is_company_member(j.company_id)$q$, $q$and private.can_see_job(j.id)$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.job_hidden_salary(uuid)$q$::regprocedure); begin
  if position($q$(private.is_company_member(j.company_id) or private.is_admin())$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.job_hidden_salary(uuid)$q$; end if;
  d := replace(d, $q$(private.is_company_member(j.company_id) or private.is_admin())$q$, $q$(private.can_see_job(j.id) or private.is_admin())$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.my_conversations()$q$::regprocedure); begin
  if position($q$where private.is_company_member(c.company_id) and c.candidate_id <> auth.uid()$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.my_conversations()$q$; end if;
  d := replace(d, $q$where private.is_company_member(c.company_id) and c.candidate_id <> auth.uid()$q$, $q$where private.can_see_conversation(c.id) and c.candidate_id <> auth.uid()$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.mark_conversation_read(uuid)$q$::regprocedure); begin
  if position($q$elsif private.is_company_member(c.company_id) then$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.mark_conversation_read(uuid)$q$; end if;
  d := replace(d, $q$elsif private.is_company_member(c.company_id) then$q$, $q$elsif private.can_see_conversation(c.id) then$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.send_message(uuid,text)$q$::regprocedure); begin
  if position($q$elsif private.is_company_member(c.company_id) then side$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.send_message(uuid,text)$q$; end if;
  d := replace(d, $q$elsif private.is_company_member(c.company_id) then side$q$, $q$elsif private.can_see_conversation(c.id) then side$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.set_conversation_closed(uuid,boolean)$q$::regprocedure); begin
  if position($q$if comp is null or not private.is_company_member(comp) then$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.set_conversation_closed(uuid,boolean)$q$; end if;
  d := replace(d, $q$if comp is null or not private.is_company_member(comp) then$q$, $q$if comp is null or not private.can_see_conversation(_conversation_id) then$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.start_conversation(uuid,uuid)$q$::regprocedure); begin
  if position($q$if comp is null or not private.is_company_member(comp) then raise exception 'Employers only'; end if;$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.start_conversation(uuid,uuid)$q$; end if;
  d := replace(d, $q$if comp is null or not private.is_company_member(comp) then raise exception 'Employers only'; end if;$q$, $q$if comp is null or not private.is_company_member(comp) then raise exception 'Employers only'; end if;
  if _job_id is not null and not private.can_see_job(_job_id) then raise exception 'Job not found'; end if;$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.agency_clients_overview()$q$::regprocedure); begin
  if position($q$left join public.jobs j on j.client_id = a.id and j.company_id = a.company_id$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.agency_clients_overview()$q$; end if;
  d := replace(d, $q$left join public.jobs j on j.client_id = a.id and j.company_id = a.company_id$q$, $q$left join public.jobs j on j.client_id = a.id and j.company_id = a.company_id and private.can_see_job(j.id)$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_ats_job_links()$q$::regprocedure); begin
  if position($q$where j.company_id = _co and not j.is_demo$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_ats_job_links()$q$; end if;
  d := replace(d, $q$where j.company_id = _co and not j.is_demo$q$, $q$where j.company_id = _co and private.can_see_job(j.id) and not j.is_demo$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_ats_log(text,integer)$q$::regprocedure); begin
  if position($q$where s.company_id = _co and (_status$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_ats_log(text,integer)$q$; end if;
  d := replace(d, $q$where s.company_id = _co and (_status$q$, $q$where s.company_id = _co and private.can_see_job(s.job_id) and (_status$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$public.employer_ats_send(uuid[])$q$::regprocedure); begin
  if position($q$where a.id = any(_application_ids) and j.company_id = _co$q$ in d) = 0 then raise exception 'patch miss: %', $q$public.employer_ats_send(uuid[])$q$; end if;
  d := replace(d, $q$where a.id = any(_application_ids) and j.company_id = _co$q$, $q$where a.id = any(_application_ids) and j.company_id = _co and private.can_see_job(j.id)$q$);
  execute d;
end $p$;
do $p$ declare d text := pg_get_functiondef($q$private.inapp_from_event(text,uuid,jsonb)$q$::regprocedure); begin
  if position($q$perform private.notify_members(a.company_id, _kind, 'New applicant for '$q$ in d) = 0 then raise exception 'patch miss: %', $q$private.inapp_from_event(text,uuid,jsonb)$q$; end if;
  d := replace(d, $q$perform private.notify_members(a.company_id, _kind, 'New applicant for '$q$, $q$perform private.notify_job_members(a.job_id, _kind, 'New applicant for '$q$);
  if position($q$perform private.notify_members(j.company_id, _kind,
        case when _kind = 'job_approved'$q$ in d) = 0 then raise exception 'patch miss: %', $q$private.inapp_from_event(text,uuid,jsonb)$q$; end if;
  d := replace(d, $q$perform private.notify_members(j.company_id, _kind,
        case when _kind = 'job_approved'$q$, $q$perform private.notify_job_members(j.id, _kind,
        case when _kind = 'job_approved'$q$);
  if position($q$perform private.notify_members(c.company_id, _kind, 'New message from '$q$ in d) = 0 then raise exception 'patch miss: %', $q$private.inapp_from_event(text,uuid,jsonb)$q$; end if;
  d := replace(d, $q$perform private.notify_members(c.company_id, _kind, 'New message from '$q$, $q$perform private.notify_conversation_members(c.id, _kind, 'New message from '$q$);
  if position($q$perform private.notify_members(s.company_id, _kind, n || ' finished the interview'$q$ in d) = 0 then raise exception 'patch miss: %', $q$private.inapp_from_event(text,uuid,jsonb)$q$; end if;
  d := replace(d, $q$perform private.notify_members(s.company_id, _kind, n || ' finished the interview'$q$, $q$perform private.notify_job_members(s.job_id, _kind, n || ' finished the interview'$q$);
  execute d;
end $p$;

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

-- ===== TESTS =====
create temp table r(k text, v text); grant all on r to authenticated, anon;
-- put sapo@ and ari@ into Bhired (only inside this test)
delete from public.company_members where user_id in ('3b8722f3-8040-4d9a-ab95-29313f678704','eb1e2ca8-924b-4df0-b4c8-dbef3b594e11');
insert into public.company_members (company_id, user_id, member_role) values
 ('ace49ee8-b3f5-45d5-b0e9-003f2a9bef55','3b8722f3-8040-4d9a-ab95-29313f678704','member'),
 ('ace49ee8-b3f5-45d5-b0e9-003f2a9bef55','eb1e2ca8-924b-4df0-b4c8-dbef3b594e11','member');
insert into r select '00 settings', (select string_agg(name||'='||team_visibility, ', ' order by name) from companies where name in ('Bhired','Mai Placement','Hire Solutions','JobsAnytime','Fundding Management'));
create or replace function pg_temp.as_user(_u uuid) returns void language plpgsql as $f$ begin
  perform set_config('request.jwt.claims', json_build_object('sub',_u,'role','authenticated')::text, true);
  perform set_config('role','authenticated',true); end $f$;
create or replace function pg_temp.back() returns void language plpgsql as $f$ begin perform set_config('role','postgres',true); end $f$;
-- facts
create temp table f as select
 (select count(*) from jobs where company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55') all_jobs,
 (select count(*) from jobs j join private.job_contacts jc on jc.job_id=j.id where j.company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55' and private.mail_norm(jc.applications_email)='sapo@bhirednyc.com') sapo_jobs,
 (select count(*) from applications a join jobs j on j.id=a.job_id where j.company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55') all_apps,
 (select count(*) from applications a join jobs j on j.id=a.job_id join private.job_contacts jc on jc.job_id=j.id where j.company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55' and private.mail_norm(jc.applications_email)='sapo@bhirednyc.com') sapo_apps,
 (select a.id from applications a join jobs j on j.id=a.job_id join private.job_contacts jc on jc.job_id=j.id where j.company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55' and private.mail_norm(jc.applications_email)='ari@bhirednyc.com' limit 1) ari_app,
 (select j.id from jobs j join private.job_contacts jc on jc.job_id=j.id where j.company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55' and private.mail_norm(jc.applications_email)='ari@bhirednyc.com' limit 1) ari_job;
grant select on f to authenticated;
insert into r select '01 facts (expected)', (select format('jobs %s, sapo jobs %s, applicants %s, sapo applicants %s', all_jobs, sapo_jobs, all_apps, sapo_apps) from f);
do $$ declare x jsonb; n int; begin
  -- owner
  perform pg_temp.as_user('bdaf4851-d9d7-45c2-9754-0821e8d0f729');
  x := public.employer_jobs_page('all', null, 'newest', 50, 0);
  select count(*) into n from public.employer_applicants(null, null);
  insert into r values ('02 owner (private)', format('jobs %s, applicants %s (limit 500)', x->>'total', n));
  perform pg_temp.back();
  -- sapo
  perform pg_temp.as_user('3b8722f3-8040-4d9a-ab95-29313f678704');
  x := public.employer_jobs_page('all', null, 'newest', 50, 0);
  select count(*) into n from public.employer_applicants(null, null);
  insert into r values ('03 sapo (private)', format('jobs %s, applicants %s', x->>'total', n));
  select count(*) into n from public.applications where id = (select ari_app from f);
  insert into r values ('04 sapo opens ari applicant by id (table)', n::text || ' rows');
  select count(*) into n from public.employer_applicants((select ari_job from f), null);
  insert into r values ('05 sapo asks ari job applicants (RPC)', n::text || ' rows');
  select count(*) into n from public.applications a join public.jobs j on j.id = a.job_id where j.company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55';
  insert into r values ('06 sapo reads applications table', n::text);
  x := public.employer_dashboard();
  insert into r values ('07 sapo dashboard counts', (x->'counts')::text);
  x := public.employer_attention();
  insert into r values ('08 sapo attention', x::text);
  x := public.team_overview(null);
  insert into r values ('09 team page (sapo view)', (x->>'team_visibility')||' · '||(select string_agg((m->>'email')||':'||(m->>'jobs_visible'), ', ') from jsonb_array_elements(x->'members') m)||' · total '||(x->>'jobs_total'));
  begin perform public.team_set_visibility('shared'); insert into r values ('10 sapo switches to shared','ALLOWED (BAD)'); exception when others then insert into r values ('10 sapo switches to shared','blocked: '||sqlerrm); end;
  begin update public.companies set team_visibility='shared' where id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55'; insert into r values ('11 sapo direct update', 'rows: '||(select team_visibility from public.companies where id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55')); exception when others then insert into r values ('11 sapo direct update','blocked: '||sqlerrm); end;
  begin perform public.job_hidden_salary((select ari_job from f)); insert into r values ('12 sapo hidden salary of ari job','ALLOWED (BAD)'); exception when others then insert into r values ('12 sapo hidden salary of ari job','blocked: '||sqlerrm); end;
  begin perform public.employer_job_matches((select ari_job from f), 5); insert into r values ('13 sapo matches for ari job','ALLOWED (BAD)'); exception when others then insert into r values ('13 sapo matches for ari job','blocked: '||sqlerrm); end;
  select count(*) into n from public.my_conversations() where side = 'employer';
  insert into r values ('14 sapo conversations', n::text);
  perform pg_temp.back();
  -- cmuller (member, no jobs of own)
  perform pg_temp.as_user('81da5557-4116-4e53-890f-530146182844');
  x := public.employer_jobs_page('all', null, 'newest', 50, 0);
  select count(*) into n from public.employer_applicants(null, null);
  insert into r values ('15 cmuller (no own jobs)', format('jobs %s, applicants %s', x->>'total', n));
  perform pg_temp.back();
  -- other company
  perform pg_temp.as_user('8884b052-3df8-4822-8566-b8c657c9b3c0');
  select count(*) into n from public.employer_applicants((select ari_job from f), null);
  insert into r values ('16 Mai owner asks Bhired applicants', n::text);
  perform pg_temp.back();
  -- owner conversations
  perform pg_temp.as_user('bdaf4851-d9d7-45c2-9754-0821e8d0f729');
  select count(*) into n from public.my_conversations() where side = 'employer';
  insert into r values ('17 owner conversations', n::text);
  -- owner switches to shared
  perform public.team_set_visibility('shared');
  perform pg_temp.back();
  perform pg_temp.as_user('3b8722f3-8040-4d9a-ab95-29313f678704');
  x := public.employer_jobs_page('all', null, 'newest', 50, 0);
  select count(*) into n from public.employer_applicants(null, null);
  insert into r values ('18 sapo after owner -> Shared', format('jobs %s, applicants %s', x->>'total', n));
  perform pg_temp.back();
  perform pg_temp.as_user('bdaf4851-d9d7-45c2-9754-0821e8d0f729');
  perform public.team_set_visibility('private');
  perform pg_temp.back();
end $$;
-- notifications: new applicant on ari's job -> who gets it
delete from public.notifications where kind='qa_test';
select private.notify_job_members((select ari_job from f), 'qa_test', 't', 'b', '/x');
insert into r select '19 notify ari job goes to', (select string_agg(u.email, ', ' order by u.email) from public.notifications n join auth.users u on u.id=n.user_id where n.kind='qa_test');
-- anon still sees public live jobs
do $$ declare n int; begin perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform set_config('role','anon',true);
  select count(*) into n from public.jobs where company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55'; perform set_config('role','postgres',true);
  insert into r values ('20 anon sees Bhired live jobs', n::text); end $$;
insert into r select '20b live Bhired jobs (expected)', (select count(*)::text from jobs where company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55' and status='active' and expires_at > now());
-- queue: approve 1 sapo job + 2 ari jobs; sapo moves his up past ari's
insert into private.approval_bot (job_id, step, outcome, created_at)
 select j.id, 'done', 'approved: website + groups', now() from jobs j join private.job_contacts jc on jc.job_id=j.id
  where j.company_id='ace49ee8-b3f5-45d5-b0e9-003f2a9bef55' and j.status='active' and private.mail_norm(jc.applications_email) in ('sapo@bhirednyc.com','ari@bhirednyc.com')
    and not exists (select 1 from private.whatsapp_plan_posts p where p.job_id=j.id) and not exists (select 1 from private.whatsapp_broadcasts b where b.job_id=j.id)
 on conflict (job_id) do update set outcome='approved: website + groups';
insert into r select '21 full queue', (select string_agg(left(q.title,18)||'('||split_part(private.mail_norm(jc.applications_email),'@',1)||')', ' > ' order by q.ord) from private.whatsapp_queue_jobs('ace49ee8-b3f5-45d5-b0e9-003f2a9bef55') q join private.job_contacts jc on jc.job_id=q.job_id where not q.removed);
do $$ declare x jsonb; last_sapo uuid; first_ari uuid; begin
  perform pg_temp.as_user('3b8722f3-8040-4d9a-ab95-29313f678704');
  x := public.employer_whatsapp_queue();
  insert into r values ('22 sapo sees queue', (select coalesce(string_agg(left(i->>'title',18), ' > ' order by (i->>'position')::int),'-') from jsonb_array_elements(x->'items') i));
  select (i->>'job_id')::uuid into last_sapo from jsonb_array_elements(x->'items') i order by (i->>'position')::int desc limit 1;
  if last_sapo is not null then perform public.employer_whatsapp_queue_move(last_sapo, -1); end if;
  perform pg_temp.back();
  perform pg_temp.as_user('eb1e2ca8-924b-4df0-b4c8-dbef3b594e11');
  x := public.employer_whatsapp_queue();
  select (i->>'job_id')::uuid into first_ari from jsonb_array_elements(x->'items') i order by (i->>'position')::int limit 1;
  perform pg_temp.back();
  perform pg_temp.as_user('3b8722f3-8040-4d9a-ab95-29313f678704');
  begin perform public.employer_whatsapp_queue_move(first_ari, 1); insert into r values ('24 sapo moves ari job','ALLOWED (BAD)'); exception when others then insert into r values ('24 sapo moves ari job','blocked: '||sqlerrm); end;
  begin perform public.employer_whatsapp_queue_hold(first_ari, true); insert into r values ('25 sapo removes ari job','ALLOWED (BAD)'); exception when others then insert into r values ('25 sapo removes ari job','blocked: '||sqlerrm); end;
  perform pg_temp.back();
end $$;
insert into r select '23 full queue after sapo moved his last job up', (select string_agg(left(q.title,18)||'('||split_part(private.mail_norm(jc.applications_email),'@',1)||')', ' > ' order by q.ord) from private.whatsapp_queue_jobs('ace49ee8-b3f5-45d5-b0e9-003f2a9bef55') q join private.job_contacts jc on jc.job_id=q.job_id where not q.removed);
select * from r order by k;
rollback;
