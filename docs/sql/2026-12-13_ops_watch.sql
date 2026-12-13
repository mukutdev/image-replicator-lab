-- Dec 13, 2026: WhatsApp (WAHA) was silently down from Dec 1 (old WAHA version rejected by WhatsApp).
-- An n8n watchdog checks the WAHA session every 10 minutes and reports to the ops-alert edge function,
-- which emails the admins when something is wrong (at most once every 3 hours per source) and again when fixed.
create table if not exists private.ops_watch (
  source text primary key,
  last_check_at timestamptz,
  last_ok_at timestamptz,
  last_alert_at timestamptz,
  problem text
);

create or replace function public.ops_watch_record(_source text, _ok boolean, _problem text)
returns text language plpgsql security definer set search_path = '' as $$
declare s private.ops_watch; outcome text := 'none';
begin
  if _source is null or length(_source) > 40 then raise exception 'bad source'; end if;
  insert into private.ops_watch(source) values (_source) on conflict do nothing;
  select * into s from private.ops_watch where source = _source for update;
  if _ok then
    if s.problem is not null and s.last_alert_at is not null then outcome := 'recovered'; end if;
    update private.ops_watch set last_check_at = now(), last_ok_at = now(), problem = null, last_alert_at = null where source = _source;
  else
    if s.last_alert_at is null or s.last_alert_at < now() - interval '3 hours' then
      outcome := 'alert';
      update private.ops_watch set last_check_at = now(), problem = left(_problem, 1000), last_alert_at = now() where source = _source;
    else
      update private.ops_watch set last_check_at = now(), problem = left(_problem, 1000) where source = _source;
    end if;
  end if;
  return outcome;
end $$;
revoke all on function public.ops_watch_record(text, boolean, text) from public, anon, authenticated;
grant execute on function public.ops_watch_record(text, boolean, text) to service_role;

-- Dead-man check: site-watch also alerts when the n8n watchdog has stopped reporting (n8n or the server down).
create or replace function public.ops_watch_stale(_minutes int default 40)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(source || ' watchdog has not reported since ' || coalesce(to_char(last_check_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC', 'never')), '{}')
  from private.ops_watch where last_check_at is null or last_check_at < now() - make_interval(mins => _minutes);
$$;
revoke all on function public.ops_watch_stale(int) from public, anon, authenticated;
grant execute on function public.ops_watch_stale(int) to service_role;

-- Only the periodic WhatsApp watchdog ('waha') is expected to report regularly; 'jobflow' only reports failures.
create or replace function public.ops_watch_stale(_minutes int default 40)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(source || ' watchdog has not reported since ' || coalesce(to_char(last_check_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC', 'never')), '{}')
  from private.ops_watch where source = 'waha' and (last_check_at is null or last_check_at < now() - make_interval(mins => _minutes));
$$;
