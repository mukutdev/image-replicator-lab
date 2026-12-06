-- Aron Dec 6 (pain points #10 and #1): the weekly jobs email adds a short "Your week" line for job seekers
-- who applied recently: applications in the last 7 days, how many employers viewed, interviews.
-- Service role only (called by the weekly-email function). Only seekers with an application in the last 30 days.
-- Rollback: drop function public.weekly_email_seeker_stats();
create or replace function public.weekly_email_seeker_stats()
 returns table(email text, applied_7d int, viewed_7d int, interviews int, active int)
 language sql stable security definer set search_path to 'public'
as $function$
  select lower(p.email),
         count(*) filter (where a.created_at > now() - interval '7 days')::int,
         count(*) filter (where coalesce(v.viewed_at, sl.first_move) > now() - interval '7 days')::int,
         count(*) filter (where a.status = 'interview')::int,
         count(*) filter (where a.status in ('applied','reviewed','interview'))::int
    from public.applications a
    join public.profiles p on p.id = a.candidate_id
    left join public.application_views v on v.application_id = a.id
    left join lateral (select min(l.changed_at) first_move from public.application_status_log l
                        where l.application_id = a.id and l.to_status <> 'applied') sl on true
   where p.email is not null and not coalesce(p.suspended, false)
   group by lower(p.email)
  having max(a.created_at) > now() - interval '30 days';
$function$;
revoke all on function public.weekly_email_seeker_stats() from public, anon, authenticated;
grant execute on function public.weekly_email_seeker_stats() to service_role;
