-- Dec 17 (Mukut: "we need to make sure every single job posted accurately").
-- Every WhatsApp message that reaches the import is recorded; every failed save is kept; an audit every 10 minutes
-- has AI count the jobs in each message and compares with what was saved, and emails the admins about anything missing.
create table if not exists private.ingest_messages (
  message_id text primary key,
  group_id text,
  body text,
  first_seen timestamptz not null default now(),
  expected int,              -- jobs the audit AI counted in the message
  saved int,                 -- jobs on the site from this message at audit time
  checked_at timestamptz,
  problem text,
  alerted_at timestamptz
);
create table if not exists private.ingest_failures (
  id bigserial primary key,
  at timestamptz not null default now(),
  message_id text,
  idx int,
  title text,
  error text not null,
  payload jsonb,
  alerted_at timestamptz,
  resolved_at timestamptz
);
create index if not exists ingest_failures_open on private.ingest_failures (at) where alerted_at is null;
create index if not exists ingest_messages_open on private.ingest_messages (first_seen) where checked_at is null;

-- Called by job-ingest (service role) for every message it hears about.
create or replace function public.ingest_note_message(_message_id text, _group_id text, _body text) returns void
language sql security definer set search_path = '' as $$
  insert into private.ingest_messages (message_id, group_id, body)
  values (left(_message_id, 300), left(_group_id, 200), left(coalesce(_body, ''), 8000))
  on conflict (message_id) do update set body = coalesce(nullif(excluded.body, ''), private.ingest_messages.body)
$$;
create or replace function public.ingest_note_failure(_message_id text, _idx int, _title text, _error text, _payload jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into private.ingest_failures (message_id, idx, title, error, payload)
  values (left(_message_id, 300), _idx, left(_title, 200), left(_error, 500), _payload)
$$;

-- Messages to audit (5 minutes old, at most 2 days, not checked yet) with what was saved from each.
create or replace function public.ingest_audit_todo(_limit int default 20)
returns table (message_id text, group_id text, body text, saved int, saved_titles text[])
language sql security definer set search_path = '' as $$
  select m.message_id, m.group_id, m.body,
         (select count(distinct l.job_id)::int from private.job_ingest_log l where l.source->>'message_id' = m.message_id),
         (select array_agg(distinct l.source->>'title') from private.job_ingest_log l where l.source->>'message_id' = m.message_id)
    from private.ingest_messages m
   where m.checked_at is null and m.first_seen < now() - interval '5 minutes' and m.first_seen > now() - interval '2 days'
   order by m.first_seen limit greatest(_limit, 1)
$$;
create or replace function public.ingest_audit_mark(_message_id text, _expected int, _saved int, _problem text) returns void
language sql security definer set search_path = '' as $$
  update private.ingest_messages set expected = _expected, saved = _saved, checked_at = now(), problem = _problem,
         alerted_at = case when _problem is not null then now() else alerted_at end
   where message_id = _message_id
$$;
create or replace function public.ingest_failures_open()
returns table (id bigint, at timestamptz, message_id text, idx int, title text, error text, body text)
language sql security definer set search_path = '' as $$
  select f.id, f.at, f.message_id, f.idx, f.title, f.error, m.body
    from private.ingest_failures f left join private.ingest_messages m on m.message_id = f.message_id
   where f.alerted_at is null order by f.at limit 50
$$;
create or replace function public.ingest_failures_mark(_ids bigint[]) returns void
language sql security definer set search_path = '' as $$
  update private.ingest_failures set alerted_at = now() where id = any(_ids)
$$;
do $$ declare f text; begin
  foreach f in array array['ingest_note_message(text,text,text)','ingest_note_failure(text,int,text,text,jsonb)','ingest_audit_todo(int)',
    'ingest_audit_mark(text,int,int,text)','ingest_failures_open()','ingest_failures_mark(bigint[])'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- Every 10 minutes (edge function ingest-audit, docs/edge/ingest-audit).
select cron.schedule('ingest-audit', '*/10 * * * *', $$select net.http_post(url := private.fn_url('ingest-audit'), headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||private.cfg('anon_jwt')), body := '{}'::jsonb, timeout_milliseconds := 150000)$$);
