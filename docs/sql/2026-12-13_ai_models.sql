-- One shared AI model setting for every AI feature (Dec 13, 2026).
-- private.app_settings 'ai_models' = { "<task>": [main, backup, ...], "default": [...] }.
-- Edge functions read it through ai_model_chain(task); a task without its own list uses "default".
-- Speech-to-text uses "transcribe". To switch models, change this setting; no code change or deploy.
insert into private.app_settings(key, value) values ('ai_models',
  '{"default":["gpt-6-luna","gpt-6.1-terra"],"transcribe":["gpt-transcribe","gpt-4o-mini-transcribe","whisper-1"]}'::jsonb)
on conflict (key) do update set value = excluded.value;

create or replace function public.ai_model_chain(_task text default 'default')
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select array_agg(m) from jsonb_array_elements_text(s.value -> coalesce(nullif(_task, ''), 'default')) m),
    (select array_agg(m) from jsonb_array_elements_text(s.value -> 'default') m))
  from private.app_settings s where s.key = 'ai_models';
$$;
revoke all on function public.ai_model_chain(text) from public, anon, authenticated;
grant execute on function public.ai_model_chain(text) to service_role;
