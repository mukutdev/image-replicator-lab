-- Aron Dec 13 #1 (E59): Brooklyn, NY is its own location. Jobs whose town is just "Brooklyn" were filed under Boro Park.
-- 1) market_match(): alert/profile area vs job area. Same area, or a Brooklyn, NY alert gets every Brooklyn neighborhood,
--    or a Boro Park alert keeps getting general "Brooklyn" jobs (it always did; nobody loses jobs they were getting).
create or replace function private.market_match(_want text, _job text)
returns boolean language sql immutable set search_path = '' as $$
  select _want = _job
      or (_want = 'brooklyn-ny' and _job in ('boro-park-ny','flatbush-ny','kensington-brooklyn','marine-park-brooklyn','seagate-brooklyn','williamsburg-brooklyn'))
      or (_want = 'boro-park-ny' and _job = 'brooklyn-ny');
$$;

-- 2) New and edited jobs: town "Brooklyn" (no neighborhood) -> brooklyn-ny, whatever path posted it (site, WhatsApp, import).
create or replace function private.tg_jobs_brooklyn_market()
returns trigger language plpgsql set search_path = '' as $$
begin
  if lower(regexp_replace(trim(coalesce(new.city, '')), '[,.]?\s*(ny|new york)$', '', 'i')) = 'brooklyn'
     and (new.market_slug is null or new.market_slug in ('boro-park-ny','flatbush-ny','kensington-brooklyn','marine-park-brooklyn','seagate-brooklyn','williamsburg-brooklyn')) then
    new.market_slug := 'brooklyn-ny';
  end if;
  return new;
end $$;
drop trigger if exists jobs_brooklyn_market on public.jobs;
create trigger jobs_brooklyn_market before insert or update of city, market_slug on public.jobs
  for each row execute function private.tg_jobs_brooklyn_market();

-- 3) Existing jobs.
update public.jobs set market_slug = 'brooklyn-ny'
 where lower(regexp_replace(trim(coalesce(city, '')), '[,.]?\s*(ny|new york)$', '', 'i')) = 'brooklyn'
   and (market_slug is null or market_slug in ('boro-park-ny','flatbush-ny','kensington-brooklyn','marine-park-brooklyn','seagate-brooklyn','williamsburg-brooklyn'));

-- 4) Alert / match functions use market_match() instead of "=" (one place each; the rest unchanged).
CREATE OR REPLACE FUNCTION private.queue_whatsapp_alerts(_job_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.whatsapp_alert_queue (alert_id, job_id, phone)
  select a.id, j.id, private.us_phone(p.phone)
    from public.jobs j
    join public.job_alerts a on a.status = 'active' and 'whatsapp' = any(coalesce(a.channels, array['email']))
    join public.profiles p on p.id = a.user_id
   where j.id = _job_id and not j.is_demo and j.post_type <> 'trial'
     and private.us_phone(p.phone) is not null
     and (a.category_slug is null or a.category_slug = j.category_slug)
     and (a.subcategory_slug is null or a.subcategory_slug = j.subcategory_slug)
     and (a.market_slug is null or private.market_match(a.market_slug, j.market_slug) or j.work_arrangement = 'remote')
     and private.alert_filters_ok(a.employment_types, a.min_pay, a.min_pay_period, j.employment_type::text, j.salary_min, j.salary_max, j.salary_period::text)
  limit 2000
  on conflict (alert_id, job_id) do nothing
$function$
;

CREATE OR REPLACE FUNCTION private.seeker_job_matches(_uid uuid, _limit integer)
 RETURNS TABLE(job_id uuid, tier text, reasons text[], total numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare cp public.candidate_profiles%rowtype; cvec extensions.vector;
begin
  select * into cp from public.candidate_profiles where user_id = _uid;
  select e.embedding into cvec from private.embeddings e where e.kind = 'candidate' and e.ref_id = _uid;

  return query
  with j as (
    select jb.*, lower(coalesce(jb.title,'') || ' ' || regexp_replace(coalesce(jb.description,''), '<[^>]+>', ' ', 'g')) as jtext,
      case when cvec is not null and je.embedding is not null then 1 - (je.embedding <=> cvec) end as sim
    from public.jobs jb
    left join private.embeddings je on je.kind = 'job' and je.ref_id = jb.id
    where jb.status = 'active' and not jb.is_demo and jb.expires_at > now()
      and not exists (select 1 from public.applications a where a.job_id = jb.id and a.candidate_id = _uid)
  ), s as (
    select j.*,
      array(select sk from unnest(coalesce(cp.skills,'{}')) sk where length(sk) >= 3 and position(lower(sk) in j.jtext) > 0 limit 4) as matched,
      greatest(0, least(1, (coalesce(j.sim, 0.3) - 0.3) / 0.35)) as s_sim,
      case when j.work_arrangement = 'remote' then 1
           when cp.market_slug is not null and private.market_match(cp.market_slug, j.market_slug) then 1
           when cp.state is not null and cp.state = j.state then 0.6 else 0 end as s_loc,
      case when (j.category_slug || '/' || coalesce(j.subcategory_slug,'')) = any(coalesce(cp.preferred_categories,'{}')) then 1
           when exists (select 1 from unnest(coalesce(cp.preferred_categories,'{}')) pc where split_part(pc,'/',1) = j.category_slug) then 0.7 else 0 end as s_cat
    from j
  ), t as (
    select s.*,
      case when cvec is null then (0.5 * s.s_cat + 0.3 * s.s_loc)::numeric
           else (0.75 * s.s_sim + 0.10 * least(1, cardinality(s.matched) / 3.0) + 0.15 * (0.5 * s.s_loc + 0.5 * s.s_cat) * least(1, s.s_sim / 0.5))::numeric end as tot
    from s
  )
  select t.id,
    case when cvec is null then null
         when t.tot >= 0.70 then 'strong' when t.tot >= 0.55 then 'good' else 'potential' end,
    array_remove(array[
      case when cvec is not null and t.s_sim >= 0.7 then 'Fits your work history'
           when cvec is not null and t.s_sim >= 0.45 then 'Related to your experience' end,
      case when cardinality(t.matched) > 0 then 'Uses your skills: ' || array_to_string(t.matched, ', ') end,
      case when t.work_arrangement = 'remote' then 'Remote'
           when t.s_loc = 1 then 'In your area' when t.s_loc = 0.6 then 'In your state' end,
      case when t.s_cat > 0 then 'In a field you chose' end
    ], null),
    t.tot
  from t
  where (cvec is null and (coalesce(array_length(cp.preferred_categories,1),0) = 0 or t.s_cat > 0))
     or (cvec is not null and t.tot >= 0.40 and coalesce(t.sim, 0) >= 0.50)
  order by t.tot desc, (t.post_type = 'featured') desc, t.published_at desc
  limit least(greatest(coalesce(_limit, 20), 1), 50);
end $function$
;

CREATE OR REPLACE FUNCTION private.alerts_matching_job(_job_id uuid, _frequency text)
 RETURNS TABLE(alert_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select a.id
    from public.jobs j
    join public.job_alerts a on a.status = 'active' and a.frequency = _frequency
   where j.id = _job_id
     and j.post_type <> 'trial'
     and (a.category_slug is null or a.category_slug = j.category_slug)
     and (a.subcategory_slug is null or a.subcategory_slug = j.subcategory_slug)
     and (a.market_slug is null or private.market_match(a.market_slug, j.market_slug) or j.work_arrangement = 'remote')
     and private.alert_filters_ok(a.employment_types, a.min_pay, a.min_pay_period, j.employment_type::text, j.salary_min, j.salary_max, j.salary_period::text)
     and not exists (select 1 from public.job_alert_deliveries d where d.alert_id = a.id and d.job_id = j.id)
$function$
;

CREATE OR REPLACE FUNCTION public.send_daily_job_alerts()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a record; ids uuid[]; total int; sent int := 0;
begin
  for a in select id, category_slug, subcategory_slug, market_slug, employment_types, min_pay, min_pay_period
             from public.job_alerts where status = 'active' and frequency = 'daily' loop
    select array_agg(j.id order by j.published_at desc), count(*) into ids, total
      from public.jobs j
     where j.status = 'active' and not j.is_demo and j.post_type <> 'trial' and j.expires_at > now()
       and j.published_at > now() - interval '26 hours'
       and (a.category_slug is null or a.category_slug = j.category_slug)
       and (a.subcategory_slug is null or a.subcategory_slug = j.subcategory_slug)
       and (a.market_slug is null or private.market_match(a.market_slug, j.market_slug) or j.work_arrangement = 'remote')
       and private.alert_filters_ok(a.employment_types, a.min_pay, a.min_pay_period, j.employment_type::text, j.salary_min, j.salary_max, j.salary_period::text)
       and not exists (select 1 from public.job_alert_deliveries d where d.alert_id = a.id and d.job_id = j.id);
    if coalesce(total, 0) > 0 then
      insert into public.job_alert_deliveries (alert_id, job_id) select a.id, unnest(ids) on conflict do nothing;
      update public.job_alerts set last_sent_at = now() where id = a.id;
      perform private.enqueue_notification('job_alert_digest', a.id, jsonb_build_object('job_ids', to_jsonb(ids[1:10]), 'total', total));
      sent := sent + 1;
    end if;
  end loop;
  return sent;
end $function$
;
