-- B7 phase 3: who wrote each "Not a fit" note (team accounts). Status changes already show "by <name>" via application_timeline.
-- Undo: drop function public.application_feedback_authors(uuid[]);
create or replace function public.application_feedback_authors(_ids uuid[]) returns table(application_id uuid, by_name text, by_me boolean)
language sql stable security definer set search_path to 'public' as $$
  select f.application_id,
         case when f.created_by is null then 'JobsAnytime' else coalesce(nullif(trim(p.full_name), ''), 'Your team') end,
         f.created_by = auth.uid()
    from public.application_feedback f
    join public.applications a on a.id = f.application_id
    left join public.profiles p on p.id = f.created_by
   where f.application_id = any(coalesce(_ids, '{}')) and cardinality(_ids) <= 200
     and (private.can_manage_job(a.job_id) or private.is_admin())
$$;
revoke all on function public.application_feedback_authors(uuid[]) from public, anon;
grant execute on function public.application_feedback_authors(uuid[]) to authenticated;
