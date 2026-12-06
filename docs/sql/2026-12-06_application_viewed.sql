-- Aron Dec 6 (job-seeker pain point #1): job seekers see when the employer viewed their application.
-- public.application_views = first time someone at the hiring company OPENED the applicant (applicant panel).
-- Kept in its own table so it never touches applications.updated_at (the "waiting 7+ days" clock).
-- The dashboard's "mark all as seen" does NOT count. Moving the applicant past "Applied" also counts as viewed.
-- Rollback: drop function public.my_application_views(); drop function public.employer_mark_viewed(uuid); drop table public.application_views;
create table if not exists public.application_views (
  application_id uuid primary key references public.applications(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  viewed_by uuid
);
alter table public.application_views enable row level security; -- no policies: read/write only through the functions below

create or replace function public.employer_mark_viewed(_application_id uuid)
 returns boolean language plpgsql security definer set search_path to 'public'
as $function$
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  insert into public.application_views(application_id, viewed_by)
  select a.id, auth.uid() from public.applications a join public.jobs j on j.id = a.job_id
   where a.id = _application_id and private.is_company_member(j.company_id)
  on conflict (application_id) do nothing;
  return found;
end $function$;

-- The signed-in job seeker's own applications: when the employer first viewed each one.
create or replace function public.my_application_views()
 returns table(application_id uuid, viewed_at timestamptz) language sql stable security definer set search_path to 'public'
as $function$
  select a.id, least(v.viewed_at, (select min(l.changed_at) from public.application_status_log l where l.application_id = a.id and l.to_status <> 'applied'))
    from public.applications a
    left join public.application_views v on v.application_id = a.id
   where a.candidate_id = auth.uid()
     and (v.viewed_at is not null or exists (select 1 from public.application_status_log l where l.application_id = a.id and l.to_status <> 'applied'));
$function$;

revoke all on function public.employer_mark_viewed(uuid) from public, anon;
revoke all on function public.my_application_views() from public, anon;
grant execute on function public.employer_mark_viewed(uuid) to authenticated;
grant execute on function public.my_application_views() to authenticated;
