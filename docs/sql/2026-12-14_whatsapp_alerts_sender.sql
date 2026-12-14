-- C20 sender (Dec 14): edge function whatsapp-alerts (source docs/edge/whatsapp-alerts/) sends queued WhatsApp job alerts
-- through WAHA (secret WAHA_API_KEY) and handles STOP replies via a second WAHA webhook (?token= from the setting below).
insert into private.app_settings(key, value)
values ('whatsapp_alerts', jsonb_build_object('waha_url', 'https://waha-wrtm.srv1765080.hstgr.cloud', 'session', 'jobsAnytime',
        'token', encode(extensions.gen_random_bytes(24), 'hex')))
on conflict (key) do nothing;

create or replace function public.whatsapp_alerts_config() returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.app_settings where key = 'whatsapp_alerts';
$$;
revoke all on function public.whatsapp_alerts_config() from public, anon, authenticated;
grant execute on function public.whatsapp_alerts_config() to service_role;

create or replace function public.whatsapp_alert_unsend(_ids bigint[]) returns int language sql security definer set search_path = '' as $$
  with u as (update public.whatsapp_alert_queue set sent_at = null where id = any(_ids) returning 1) select count(*)::int from u;
$$;
revoke all on function public.whatsapp_alert_unsend(bigint[]) from public, anon, authenticated;
grant execute on function public.whatsapp_alert_unsend(bigint[]) to service_role;

select cron.schedule('whatsapp-alerts-send', '*/10 * * * *', $c$select net.http_post(url := private.fn_url('whatsapp-alerts'), headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"action":"send"}'::jsonb, timeout_milliseconds := 150000)$c$);
-- One-time after WAHA_API_KEY is set: insert into private.ops_keys(key,purpose) values (<random>,'whatsapp_alerts_setup');
--   then POST {"action":"setup","key":<random>} to the function (adds the STOP webhook to the WAHA session, keeps n8n's).
