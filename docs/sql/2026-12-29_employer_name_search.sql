-- Aron fix list #4 (Dec 29): searching an employer name ("Bhired") found 0 jobs, because jobs.search only covered
-- title + description. Applied as migration "employer_name_search".
-- New column jobs.employer_search = the company name, kept empty when the job shows a label instead
-- ("Private employer"), so confidential jobs never match their real company's name.
-- jobs.search now = employer name (weight A) + title (A) + description (B). Postgres 17 SET EXPRESSION rebuilds it in place.
-- The backfill runs with triggers off (session_replication_role = replica) so no job notification/guard/updated_at fires.
-- A company rename is picked up the next time its job is saved (renames are rare; no cascade trigger on purpose).

alter table public.jobs add column if not exists employer_search text;

create or replace function private.tg_jobs_employer_search()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  new.employer_search := case when nullif(btrim(coalesce(new.employer_label, '')), '') is null
                              then (select c.name from public.companies c where c.id = new.company_id) end;
  return new;
end $$;
drop trigger if exists jobs_employer_search on public.jobs;
create trigger jobs_employer_search before insert or update of company_id, employer_label on public.jobs
  for each row execute function private.tg_jobs_employer_search();

set local session_replication_role = replica;
update public.jobs j set employer_search = c.name
  from public.companies c
 where c.id = j.company_id and nullif(btrim(coalesce(j.employer_label, '')), '') is null
   and j.employer_search is distinct from c.name;
set local session_replication_role = origin;

alter table public.jobs alter column search set expression as (
  setweight(to_tsvector('english'::regconfig, coalesce(employer_search, ''::text)), 'A'::"char")
  || setweight(to_tsvector('english'::regconfig, coalesce(title, ''::text)), 'A'::"char")
  || setweight(to_tsvector('english'::regconfig, coalesce(description, ''::text)), 'B'::"char")
);
