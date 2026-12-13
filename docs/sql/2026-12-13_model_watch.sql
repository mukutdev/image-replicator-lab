-- Daily AI model retirement check (edge function model-watch), Dec 13, 2026.
create or replace function public.ai_models_setting()
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.app_settings where key = 'ai_models';
$$;
revoke all on function public.ai_models_setting() from public, anon, authenticated;
grant execute on function public.ai_models_setting() to service_role;

-- 'alert' = email now (new problem, or same problem and last email over 7 days ago); 'quiet' = already told; 'ok' = nothing wrong.
create or replace function public.model_watch_record(_problem text)
returns text language plpgsql security definer set search_path = '' as $$
declare cur jsonb;
begin
  select value into cur from private.app_settings where key = 'model_watch';
  if _problem is null then
    insert into private.app_settings(key, value) values ('model_watch', jsonb_build_object('checked_at', now()))
    on conflict (key) do update set value = excluded.value;
    return 'ok';
  end if;
  if cur is not null and cur->>'problem' = _problem and (cur->>'sent_at')::timestamptz > now() - interval '7 days' then
    update private.app_settings set value = cur || jsonb_build_object('checked_at', now()) where key = 'model_watch';
    return 'quiet';
  end if;
  insert into private.app_settings(key, value) values ('model_watch', jsonb_build_object('problem', _problem, 'sent_at', now(), 'checked_at', now()))
  on conflict (key) do update set value = excluded.value;
  return 'alert';
end $$;
revoke all on function public.model_watch_record(text) from public, anon, authenticated;
grant execute on function public.model_watch_record(text) to service_role;

select cron.schedule('model-watch', '17 13 * * *', $cron$select net.http_post(url := private.fn_url('model-watch'), headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||private.cfg('anon_jwt')), body := '{}'::jsonb, timeout_milliseconds := 120000)$cron$);
