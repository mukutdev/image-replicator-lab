-- Dec 13, 2026: jobsanytime.net was pointed back to the old WordPress host and showed a privacy error.
-- site-watch (edge function, every 15 min) checks the domain's DNS and that the site opens over https,
-- and emails the admins when something is wrong (at most once every 3 hours) and again when it is fixed.
create table if not exists private.site_watch (
  id int primary key default 1 check (id = 1),
  last_check_at timestamptz,
  last_ok_at timestamptz,
  last_alert_at timestamptz,
  problem text
);
insert into private.site_watch(id) values (1) on conflict do nothing;

-- Returns 'alert' (send a problem email), 'recovered' (send an all-clear email) or 'none'.
create or replace function public.site_watch_record(_ok boolean, _problem text)
returns text language plpgsql security definer set search_path = '' as $$
declare s private.site_watch; outcome text := 'none';
begin
  select * into s from private.site_watch where id = 1 for update;
  if _ok then
    if s.problem is not null and s.last_alert_at is not null then outcome := 'recovered'; end if;
    update private.site_watch set last_check_at = now(), last_ok_at = now(), problem = null, last_alert_at = null where id = 1;
  else
    if s.last_alert_at is null or s.last_alert_at < now() - interval '3 hours' then
      outcome := 'alert';
      update private.site_watch set last_check_at = now(), problem = left(_problem, 1000), last_alert_at = now() where id = 1;
    else
      update private.site_watch set last_check_at = now(), problem = left(_problem, 1000) where id = 1;
    end if;
  end if;
  return outcome;
end $$;
revoke all on function public.site_watch_record(boolean, text) from public, anon, authenticated;
grant execute on function public.site_watch_record(boolean, text) to service_role;

select cron.schedule('site-watch', '*/15 * * * *', $cron$select net.http_post(url := private.fn_url('site-watch'), headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||private.cfg('anon_jwt')), body := '{}'::jsonb, timeout_milliseconds := 60000)$cron$);
