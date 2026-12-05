-- Aron Dec 5: no $0 minimum salary; commission-only jobs show "Commission only".
-- jobs.commission_only (default false). When on, salary numbers are cleared.
-- A minimum or maximum of 0 (or less) is stored as "no number" (shows "Up to $X" / nothing).
-- Rollback: drop trigger jobs_salary_clean on public.jobs; drop function private.tg_jobs_salary_clean(); alter table public.jobs drop column commission_only;
alter table public.jobs add column if not exists commission_only boolean not null default false;

create or replace function private.tg_jobs_salary_clean()
 returns trigger language plpgsql set search_path to 'public'
as $function$
begin
  if new.commission_only then
    new.salary_min := null; new.salary_max := null; new.salary_period := null;
  else
    if new.salary_min is not null and new.salary_min <= 0 then new.salary_min := null; end if;
    if new.salary_max is not null and new.salary_max <= 0 then new.salary_max := null; end if;
  end if;
  return new;
end $function$;

-- Runs before jobs_salary_vault (trigger names fire alphabetically: jobs_salary_clean < jobs_salary_vault).
drop trigger if exists jobs_salary_clean on public.jobs;
create trigger jobs_salary_clean before insert or update of salary_min, salary_max, commission_only on public.jobs
  for each row execute function private.tg_jobs_salary_clean();

grant select (commission_only) on public.jobs to anon, authenticated;
grant update (commission_only) on public.jobs to authenticated;
