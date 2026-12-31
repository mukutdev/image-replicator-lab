-- Dec 31, 2026 — Agreement item 2: RecruiterFlow auto-link (Aron: "link automatically on a clear title match; close matches one click").
-- Facts (dry run on Bhired): RF /job/list ignores only_open (returns all ~2,600 jobs, closed included) and rate-limits bursts (429).
-- Each RF job carries is_open, title ("Title | place · pay"), hiring_team emails and salary range.
-- Design: ats-sync edge fetches every page slowly and stores a compact copy here; matching happens in SQL (testable).

-- 1) Cached copy of the employer's ATS jobs
create table if not exists private.ats_ext_jobs (
  company_id uuid not null references public.companies(id) on delete cascade,
  provider text not null,
  external_job_id text not null,
  title text not null,
  full_name text,
  is_open boolean not null default true,
  team text[] not null default '{}',
  salary_min numeric,
  salary_max numeric,
  refreshed_at timestamptz not null default now(),
  primary key (company_id, provider, external_job_id)
);
alter table private.ats_ext_jobs enable row level security;

-- 2) How a link was made
alter table public.ats_job_links add column if not exists link_source text not null default 'manual';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ats_job_links_link_source_check') then
    alter table public.ats_job_links add constraint ats_job_links_link_source_check check (link_source in ('manual', 'auto'));
  end if;
end $$;

-- 3) Per-job match state for jobs that are not cleanly linked
create table if not exists private.ats_link_state (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  state text not null check (state in ('suggested', 'not_found', 'not_open', 'linked_closed')),
  suggestions jsonb not null default '[]'::jsonb,
  checked_at timestamptz not null default now()
);
alter table private.ats_link_state enable row level security;

-- 4) Applicants waiting because the ATS job is closed
alter table public.ats_syncs drop constraint if exists ats_syncs_status_check;
alter table public.ats_syncs add constraint ats_syncs_status_check check (status in ('queued', 'sending', 'sent', 'failed', 'held'));

-- helpers
create or replace function private.ats_norm(t text) returns text language sql immutable set search_path to '' as $$
  select trim(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(t, '')), '&', ' and ', 'g'), '[^a-z0-9]+', ' ', 'g'), '\s+', ' ', 'g'))
$$;
create or replace function private.ats_mail(e text) returns text language sql immutable set search_path to '' as $$
  select regexp_replace(lower(btrim(coalesce(e, ''))), '\+[^@]*@', '@')
$$;

-- 5) Store a full fetch (service only). _complete = every page was read, so missing ids are gone from the ATS.
create or replace function public.ats_store_ext_jobs(_company_id uuid, _jobs jsonb, _complete boolean default true)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare c public.ats_connections; n int;
begin
  select * into c from public.ats_connections where company_id = _company_id;
  if not found then return 0; end if;
  insert into private.ats_ext_jobs (company_id, provider, external_job_id, title, full_name, is_open, team, salary_min, salary_max, refreshed_at)
  select _company_id, c.provider, left(j->>'id', 64), left(coalesce(nullif(j->>'title', ''), 'Job ' || (j->>'id')), 300), left(j->>'name', 300),
         coalesce((j->>'is_open')::boolean, true),
         coalesce((select array_agg(private.ats_mail(x)) from jsonb_array_elements_text(coalesce(j->'team', '[]'::jsonb)) x), '{}'),
         nullif(j->>'salary_min', '')::numeric, nullif(j->>'salary_max', '')::numeric, now()
    from jsonb_array_elements(coalesce(_jobs, '[]'::jsonb)) j
   where coalesce(j->>'id', '') ~ '^[A-Za-z0-9-]{1,64}$'
  on conflict (company_id, provider, external_job_id) do update set title = excluded.title, full_name = excluded.full_name,
     is_open = excluded.is_open, team = excluded.team, salary_min = excluded.salary_min, salary_max = excluded.salary_max, refreshed_at = now();
  get diagnostics n = row_count;
  if _complete then
    update private.ats_ext_jobs e set is_open = false, refreshed_at = now()
     where e.company_id = _company_id and e.provider = c.provider and e.is_open
       and not exists (select 1 from jsonb_array_elements(coalesce(_jobs, '[]'::jsonb)) j where j->>'id' = e.external_job_id);
  end if;
  return n;
end $$;

-- 6) Re-send applicants of a job after it gets (re)linked: held ones and ones sent without a job.
create or replace function private.ats_requeue_job(_job_id uuid) returns integer language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0; _co uuid; ahead int;
begin
  select company_id into _co from public.jobs where id = _job_id;
  for r in select s.id from public.ats_syncs s
            where s.job_id = _job_id
              and (s.status = 'held' or (s.status = 'sent' and coalesce(s.warning, '') ilike 'Not linked%'))
            order by s.created_at
  loop
    -- company-wide spacing: 3 go now, the rest 20 s apart via ats_retry_due (RecruiterFlow rate limit)
    select count(*) into ahead from public.ats_syncs q where q.company_id = _co and q.status = 'queued' and q.next_try_at >= now();
    update public.ats_syncs set status = 'queued', attempts = 0, next_try_at = now() + make_interval(secs => greatest(ahead - 2, 0) * 20),
           last_error = null, warning = null, updated_at = now() where id = r.id;
    if ahead < 3 then perform private.ats_dispatch(r.id); end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 7) Matching (service + cron). Never touches manual links. Returns a summary.
create or replace function public.ats_auto_link(_company_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c public.ats_connections; j record; cand jsonb; pick private.ats_ext_jobs; n_open int; n_team int; linked int := 0; suggested int := 0; nf int := 0; no int := 0; closed int := 0; requeued int := 0;
begin
  select * into c from public.ats_connections where company_id = _company_id;
  if not found or c.status <> 'ok' then return jsonb_build_object('ok', false, 'reason', 'not connected'); end if;
  if not exists (select 1 from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider) then
    return jsonb_build_object('ok', false, 'reason', 'no ATS jobs cached');
  end if;
  for j in
    select jb.id, jb.title, jb.salary_min, jb.salary_max, private.ats_mail(jc.applications_email) mail,
           l.external_job_id linked_id, l.link_source
      from public.jobs jb
      left join private.job_contacts jc on jc.job_id = jb.id
      left join public.ats_job_links l on l.job_id = jb.id
     where jb.company_id = _company_id and jb.status in ('active', 'paused', 'pending_approval') and not jb.is_demo
  loop
    -- Linked already: only check it is still open.
    if j.linked_id is not null then
      if exists (select 1 from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and e.external_job_id = j.linked_id and not e.is_open) then
        insert into private.ats_link_state (job_id, company_id, state, suggestions, checked_at)
        values (j.id, _company_id, 'linked_closed',
                coalesce((select jsonb_agg(jsonb_build_object('id', e.external_job_id, 'name', coalesce(e.full_name, e.title)) order by (j.mail = any(e.team)) desc, e.external_job_id desc)
                            from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and e.is_open
                             and private.ats_norm(split_part(e.title, ' | ', 1)) = private.ats_norm(j.title)), '[]'::jsonb), now())
        on conflict (job_id) do update set state = excluded.state, suggestions = excluded.suggestions, checked_at = now();
        closed := closed + 1;
      else
        delete from private.ats_link_state where job_id = j.id;
        requeued := requeued + private.ats_requeue_job(j.id);
      end if;
      continue;
    end if;
    -- Not linked: exact title among OPEN ATS jobs; prefer the same recruiter; then salary.
    select count(*), count(*) filter (where j.mail <> '' and j.mail = any(e.team)) into n_open, n_team
      from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and e.is_open
       and private.ats_norm(split_part(e.title, ' | ', 1)) = private.ats_norm(j.title);
    pick := null;
    if n_team = 1 then
      select e.* into pick from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and e.is_open
         and private.ats_norm(split_part(e.title, ' | ', 1)) = private.ats_norm(j.title) and j.mail = any(e.team);
    elsif n_team = 0 and n_open = 1 then
      select e.* into pick from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and e.is_open
         and private.ats_norm(split_part(e.title, ' | ', 1)) = private.ats_norm(j.title);
    elsif n_team > 1 and j.salary_min is not null then
      -- several by the same recruiter: the one whose salary range equals the job's, if exactly one
      if (select count(*) from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and e.is_open
             and private.ats_norm(split_part(e.title, ' | ', 1)) = private.ats_norm(j.title) and j.mail = any(e.team)
             and e.salary_min = j.salary_min and coalesce(e.salary_max, e.salary_min) = coalesce(j.salary_max, j.salary_min)) = 1 then
        select e.* into pick from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and e.is_open
           and private.ats_norm(split_part(e.title, ' | ', 1)) = private.ats_norm(j.title) and j.mail = any(e.team)
           and e.salary_min = j.salary_min and coalesce(e.salary_max, e.salary_min) = coalesce(j.salary_max, j.salary_min);
      end if;
    end if;
    if pick.external_job_id is not null then
      insert into public.ats_job_links (job_id, company_id, provider, external_job_id, external_job_name, link_source)
      values (j.id, _company_id, c.provider, pick.external_job_id, left(coalesce(pick.full_name, pick.title), 200), 'auto')
      on conflict (job_id) do nothing;
      delete from private.ats_link_state where job_id = j.id;
      requeued := requeued + private.ats_requeue_job(j.id);
      linked := linked + 1;
      continue;
    end if;
    -- Suggestions: open ATS jobs whose title is close (shared words / all words >= 0.5), same recruiter first, best 3.
    select coalesce(jsonb_agg(x.s order by x.team desc, x.score desc, x.eid desc), '[]'::jsonb) into cand from (
      select y.s, y.team, y.score, y.eid from (
        select jsonb_build_object('id', e.external_job_id, 'name', coalesce(e.full_name, e.title)) s,
               (j.mail <> '' and j.mail = any(e.team)) team,
               (select count(*) from (select unnest(string_to_array(private.ats_norm(j.title), ' ')) intersect select unnest(string_to_array(private.ats_norm(split_part(e.title, ' | ', 1)), ' '))) i)::numeric
               / greatest((select count(*) from (select unnest(string_to_array(private.ats_norm(j.title), ' ')) union select unnest(string_to_array(private.ats_norm(split_part(e.title, ' | ', 1)), ' '))) u), 1) score,
               e.external_job_id eid
          from private.ats_ext_jobs e
         where e.company_id = _company_id and e.provider = c.provider and e.is_open
      ) y where y.score >= 0.5 order by y.team desc, y.score desc, y.eid desc limit 3
    ) x;
    if jsonb_array_length(cand) > 0 then
      insert into private.ats_link_state (job_id, company_id, state, suggestions, checked_at) values (j.id, _company_id, 'suggested', cand, now())
      on conflict (job_id) do update set state = 'suggested', suggestions = excluded.suggestions, checked_at = now();
      suggested := suggested + 1;
    elsif exists (select 1 from private.ats_ext_jobs e where e.company_id = _company_id and e.provider = c.provider and not e.is_open
                    and private.ats_norm(split_part(e.title, ' | ', 1)) = private.ats_norm(j.title)) then
      insert into private.ats_link_state (job_id, company_id, state, suggestions, checked_at) values (j.id, _company_id, 'not_open', '[]'::jsonb, now())
      on conflict (job_id) do update set state = 'not_open', suggestions = '[]'::jsonb, checked_at = now();
      no := no + 1;
    else
      insert into private.ats_link_state (job_id, company_id, state, suggestions, checked_at) values (j.id, _company_id, 'not_found', '[]'::jsonb, now())
      on conflict (job_id) do update set state = 'not_found', suggestions = '[]'::jsonb, checked_at = now();
      nf := nf + 1;
    end if;
  end loop;
  delete from private.ats_link_state s where s.company_id = _company_id
     and not exists (select 1 from public.jobs jb where jb.id = s.job_id and jb.status in ('active', 'paused', 'pending_approval'));
  return jsonb_build_object('ok', true, 'auto_linked', linked, 'suggested', suggested, 'not_found', nf, 'not_open', no, 'linked_closed', closed, 'requeued', requeued);
end $$;

-- 8) Employer reads: link state per job, and the open ATS jobs (complete list, for the dropdown)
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
     where jb.company_id = _co and not jb.is_demo and (l.job_id is not null or s.job_id is not null);
end $$;

create or replace function public.employer_ats_ext_jobs()
returns table (id text, name text, refreshed_at timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
declare _co uuid;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  return query select e.external_job_id, coalesce(e.full_name, e.title), e.refreshed_at
                 from private.ats_ext_jobs e join public.ats_connections c on c.company_id = e.company_id and c.provider = e.provider
                where e.company_id = _co and e.is_open
                order by (case when e.external_job_id ~ '^\d+$' then e.external_job_id::bigint end) desc nulls last, e.title;
end $$;

-- 9) Manual link: also re-send held / job-less applicants of that job, clear its match state
create or replace function public.employer_ats_link_job(_job_id uuid, _external_job_id text, _external_job_name text DEFAULT NULL::text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare _co uuid; c public.ats_connections; _x text := nullif(trim(coalesce(_external_job_id, '')), '');
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  select * into c from public.ats_connections where company_id = _co;
  if not found then raise exception 'Connect your ATS first'; end if;
  if not exists (select 1 from public.jobs j where j.id = _job_id and j.company_id = _co and not j.is_demo) then raise exception 'Job not found'; end if;
  if _x is null then delete from public.ats_job_links where job_id = _job_id; return; end if;
  if char_length(_x) > 64 or _x !~ '^[A-Za-z0-9-]+$' then raise exception 'That ATS job id isn''t valid'; end if;
  insert into public.ats_job_links (job_id, company_id, provider, external_job_id, external_job_name, link_source)
  values (_job_id, _co, c.provider, _x, left(nullif(trim(coalesce(_external_job_name, '')), ''), 200), 'manual')
  on conflict (job_id) do update set provider = excluded.provider, external_job_id = excluded.external_job_id,
     external_job_name = excluded.external_job_name, link_source = 'manual', updated_at = now();
  delete from private.ats_link_state where job_id = _job_id;
  perform private.ats_requeue_job(_job_id);
end $function$;

-- 10) Cron token check for the refresh action (service only)
insert into private.app_config (key, value) values ('ats_cron_token', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (key) do nothing;
create or replace function public.ats_cron_token_ok(_t text) returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce(_t, '') <> '' and _t = private.cfg('ats_cron_token')
$$;
create or replace function public.ats_refresh_companies() returns table (company_id uuid) language sql stable security definer set search_path to '' as $$
  select c.company_id from public.ats_connections c where c.status = 'ok' and c.provider = 'recruiterflow'
$$;

revoke all on function public.ats_store_ext_jobs(uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.ats_auto_link(uuid) from public, anon, authenticated;
revoke all on function public.ats_cron_token_ok(text) from public, anon, authenticated;
revoke all on function public.ats_refresh_companies() from public, anon, authenticated;
revoke all on function private.ats_requeue_job(uuid) from public, anon, authenticated;
grant execute on function public.ats_store_ext_jobs(uuid, jsonb, boolean), public.ats_auto_link(uuid), public.ats_cron_token_ok(text), public.ats_refresh_companies() to service_role;
revoke all on function public.employer_ats_link_states(), public.employer_ats_ext_jobs() from public, anon;
grant execute on function public.employer_ats_link_states(), public.employer_ats_ext_jobs() to authenticated;

-- 11) Dashboard "Needs attention": jobs that need an ATS link decision (close match to confirm, ATS job closed) or have
--     applicants waiting because the linked ATS job is closed. Same function as live + one key (ats_needs_link).
create or replace function public.employer_attention()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); r jsonb;
begin
  if uid is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  with my_companies as (select company_id from public.company_members where user_id = uid),
       my_jobs as (select j.id, j.status, j.company_id, j.post_type, j.paid_at, j.expires_at from public.jobs j where j.company_id in (select company_id from my_companies) and not j.is_demo)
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
