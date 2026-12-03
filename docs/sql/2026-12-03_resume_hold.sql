-- B2: Premium early access to new resumes.
-- When a job seeker uploads their FIRST resume, and fewer than 5 resumes were held today (New York day), the resume is held:
-- for 24 hours only employers on a plan with plans.resume_early_access (Premium) and admins can find / match / invite / message them.
-- After 24h everyone sees them. All candidate search/match/invite/message paths go through private.discoverable_candidates().
-- Undo: re-run the old discoverable_candidates (same, without the hold line); drop trigger resume_hold_on_upload on public.candidate_profiles;
--       drop table public.resume_holds; alter table public.plans drop column resume_early_access.

alter table public.plans add column if not exists resume_early_access boolean not null default false;
update public.plans set resume_early_access = true,
  features = case when not ('See new resumes 24 hours before other employers' = any(features)) then features || array['See new resumes 24 hours before other employers'] else features end
 where key = 'recruiter_agency';

create table if not exists public.resume_holds (
  user_id uuid primary key references auth.users(id) on delete cascade,
  held_from timestamptz not null default now(),
  held_until timestamptz not null default now() + interval '24 hours'
);
create index if not exists resume_holds_until_idx on public.resume_holds (held_until);
alter table public.resume_holds enable row level security;
-- no policies: only security-definer functions read/write it

create or replace function private.tg_resume_hold() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare today_start timestamptz := (date_trunc('day', now() at time zone 'America/New_York')) at time zone 'America/New_York';
begin
  if new.resume_path is null or (tg_op = 'UPDATE' and old.resume_path is not null) then return new; end if;
  if exists (select 1 from public.resume_holds h where h.user_id = new.user_id) then return new; end if;  -- first resume only
  perform pg_advisory_xact_lock(hashtext('resume_hold_day'));
  if (select count(*) from public.resume_holds h where h.held_from >= today_start) >= 5 then return new; end if;
  insert into public.resume_holds (user_id) values (new.user_id) on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists resume_hold_on_upload on public.candidate_profiles;
create trigger resume_hold_on_upload after insert or update of resume_path on public.candidate_profiles
  for each row execute function private.tg_resume_hold();

-- Signed-in employer whose company plan has early resume access (or an admin).
create or replace function private.viewer_early_resumes() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select private.is_admin() or exists (
    select 1 from public.company_members m
    join public.company_subscriptions s on s.company_id = m.company_id and s.status in ('trialing', 'active')
    join public.plans p on p.key = s.plan_key and p.resume_early_access
    where m.user_id = auth.uid())
$$;

create or replace function private.discoverable_candidates() returns table(user_id uuid)
language sql stable security definer set search_path to 'public' as $function$
  with v as (select private.viewer_early_resumes() as early)
  select cp.user_id from public.candidate_profiles cp
  join public.profiles p on p.id = cp.user_id and not p.suspended
  cross join v
  where cp.visible_to_employers
    and exists (select 1 from public.user_roles r where r.user_id = cp.user_id and r.role = 'candidate')
    and (coalesce(cp.headline,'') <> '' or cardinality(cp.skills) > 0 or jsonb_array_length(cp.experience) > 0)
    and (v.early or not exists (select 1 from public.resume_holds h where h.user_id = cp.user_id and h.held_until > now()))
$function$;
revoke all on function private.viewer_early_resumes() from public, anon, authenticated;
revoke all on function private.tg_resume_hold() from public, anon, authenticated;
