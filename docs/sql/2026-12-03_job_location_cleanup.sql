-- C17 data cleanup (one location per job). Display rule is in src/lib/public-jobs.ts jobLocationName.
-- 1) city stored as a slug -> real name. 2) plain "Brooklyn" jobs whose own text names one neighborhood get that neighborhood (city + area).
-- Undo: not needed (values were wrong); audit_log rows 'job.location_cleanup' list every change with the old values.
with fixes as (
  select j.id, j.city as old_city, j.market_slug as old_market,
    case
      when j.city = 'boro-park-ny' then 'Boro Park'
      when j.city = 'Brooklyn' and (j.title || ' ' || coalesce(j.description, '')) ~* 'williamsburg' and (j.title || ' ' || coalesce(j.description, '')) !~* 'boro ?park|borough park|flatbush' then 'Williamsburg, Brooklyn'
      when j.city = 'Brooklyn' and (j.title || ' ' || coalesce(j.description, '')) ~* 'flatbush' and (j.title || ' ' || coalesce(j.description, '')) !~* 'boro ?park|borough park|williamsburg' then 'Flatbush, Brooklyn'
      when j.city = 'Brooklyn' and (j.title || ' ' || coalesce(j.description, '')) ~* 'boro ?park|borough park' and (j.title || ' ' || coalesce(j.description, '')) !~* 'williamsburg|flatbush' then 'Boro Park'
    end as new_city
  from public.jobs j where not j.is_demo
), picked as (
  select f.*, case when f.new_city like 'Williamsburg%' then 'williamsburg-brooklyn' when f.new_city like 'Flatbush%' then 'flatbush-ny' else 'boro-park-ny' end as new_market
  from fixes f where f.new_city is not null
), logged as (
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  select null, 'job.location_cleanup', 'job', p.id, jsonb_build_object('old_city', p.old_city, 'old_market', p.old_market, 'new_city', p.new_city, 'new_market', p.new_market) from picked p
  returning target_id
)
update public.jobs j set city = p.new_city, market_slug = p.new_market from picked p where j.id = p.id;
