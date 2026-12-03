-- C20 (Dec 4, Mukut "do everything"): WhatsApp job alerts for job seekers who opt in.
-- The site side is complete: opt-in per alert (job_alerts.channels gets 'whatsapp'), phone on the profile, and a queue filled
-- the moment a matching job goes live. SENDING is done by the n8n/WAHA WhatsApp sender on the VPS (launch-day step in the runbook):
--   POST {SUPABASE_URL}/rest/v1/rpc/whatsapp_alert_batch  {"_limit": 50}   with the service_role key  -> rows to send (marked sent)
--   POST {SUPABASE_URL}/rest/v1/rpc/whatsapp_alert_stop   {"_phone": "+1..."}  when someone replies STOP
-- Rollback: drop the 4 functions + table, restore private.on_job_live_alerts from before (no whatsapp block).

create table if not exists public.whatsapp_alert_queue (
  id bigserial primary key,
  alert_id uuid not null references public.job_alerts(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  phone text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (alert_id, job_id)
);
alter table public.whatsapp_alert_queue enable row level security; -- no policies: service role only
create index if not exists whatsapp_alert_queue_unsent on public.whatsapp_alert_queue(created_at) where sent_at is null;

-- US numbers only for now: 10 digits, or 11 starting with 1 -> +1XXXXXXXXXX
create or replace function private.us_phone(_p text) returns text language sql immutable set search_path to '' as $$
  select case
    when length(regexp_replace(coalesce(_p, ''), '\D', '', 'g')) = 10 then '+1' || regexp_replace(_p, '\D', '', 'g')
    when length(regexp_replace(coalesce(_p, ''), '\D', '', 'g')) = 11 and left(regexp_replace(_p, '\D', '', 'g'), 1) = '1' then '+' || regexp_replace(_p, '\D', '', 'g')
  end
$$;

-- Job seeker: turn WhatsApp on/off for one alert (and save the phone the first time).
create or replace function public.set_my_alert_whatsapp(_id uuid, _on boolean, _phone text default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare em text; ph text;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select lower(p.email), p.phone into em, ph from public.profiles p where p.id = auth.uid();
  if _on then
    if nullif(trim(coalesce(_phone, '')), '') is not null then
      ph := private.us_phone(_phone);
      if ph is null then raise exception 'Please enter a 10-digit US phone number'; end if;
      update public.profiles set phone = ph where id = auth.uid();
    elsif private.us_phone(ph) is null then
      raise exception 'Please add your WhatsApp number first';
    end if;
  end if;
  update public.job_alerts
     set channels = case when _on then (select array_agg(distinct c) from unnest(coalesce(channels, array['email']) || array['whatsapp']) c)
                         else array_remove(coalesce(channels, array['email']), 'whatsapp') end
   where id = _id and (user_id = auth.uid() or lower(email) = em) and status <> 'unsubscribed';
  if not found then raise exception 'Alert not found'; end if;
  insert into public.audit_log(actor_id, action, target_type, target_id, details)
  values (auth.uid(), case when _on then 'alert.whatsapp_on' else 'alert.whatsapp_off' end, 'job_alert', _id, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $function$;
grant execute on function public.set_my_alert_whatsapp(uuid, boolean, text) to authenticated;

-- Job seeker: which of my alerts go to WhatsApp, and my saved number (masked).
create or replace function public.my_alert_whatsapp()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare em text; ph text;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select lower(p.email), private.us_phone(p.phone) into em, ph from public.profiles p where p.id = auth.uid();
  return jsonb_build_object(
    'phone', case when ph is not null then '••• ••• ' || right(ph, 4) end,
    'alert_ids', coalesce((select jsonb_agg(a.id) from public.job_alerts a
                            where (a.user_id = auth.uid() or lower(a.email) = em) and a.status = 'active' and 'whatsapp' = any(coalesce(a.channels, array['email']))), '[]'::jsonb));
end $function$;
grant execute on function public.my_alert_whatsapp() to authenticated;

-- Queue WhatsApp alerts when a job goes live (any frequency; WhatsApp is always sent right away).
create or replace function private.queue_whatsapp_alerts(_job_id uuid) returns void
 language sql security definer set search_path to 'public'
as $$
  insert into public.whatsapp_alert_queue (alert_id, job_id, phone)
  select a.id, j.id, private.us_phone(p.phone)
    from public.jobs j
    join public.job_alerts a on a.status = 'active' and 'whatsapp' = any(coalesce(a.channels, array['email']))
    join public.profiles p on p.id = a.user_id
   where j.id = _job_id and not j.is_demo and j.post_type <> 'trial'
     and private.us_phone(p.phone) is not null
     and (a.category_slug is null or a.category_slug = j.category_slug)
     and (a.subcategory_slug is null or a.subcategory_slug = j.subcategory_slug)
     and (a.market_slug is null or a.market_slug = j.market_slug or j.work_arrangement = 'remote')
     and private.alert_filters_ok(a.employment_types, a.min_pay, a.min_pay_period, j.employment_type::text, j.salary_min, j.salary_max, j.salary_period::text)
  limit 2000
  on conflict (alert_id, job_id) do nothing
$$;

CREATE OR REPLACE FUNCTION private.on_job_live_alerts()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record;
begin
  if new.is_demo or new.status <> 'active' or old.status = 'active' or old.status = 'paused' then return new; end if;
  for r in select alert_id from private.alerts_matching_job(new.id, 'instant') limit 2000 loop
    insert into public.job_alert_deliveries (alert_id, job_id) values (r.alert_id, new.id) on conflict do nothing;
    update public.job_alerts set last_sent_at = now() where id = r.alert_id;
    perform private.enqueue_notification('job_alert', r.alert_id, jsonb_build_object('job_id', new.id));
  end loop;
  begin perform private.queue_whatsapp_alerts(new.id); exception when others then null; end;
  return new;
exception when others then
  return new;
end $function$;

-- n8n / WAHA sender (service role only): next messages to send; returned rows are marked sent.
create or replace function public.whatsapp_alert_batch(_limit int default 50)
 returns table(queue_id bigint, phone text, job_title text, job_slug text, company text, location text, pay text)
 language plpgsql security definer set search_path to 'public'
as $function$
begin
  return query
  with picked as (
    select q.id from public.whatsapp_alert_queue q
      join public.job_alerts a on a.id = q.alert_id and a.status = 'active' and 'whatsapp' = any(coalesce(a.channels, array['email']))
      join public.jobs j on j.id = q.job_id and j.status = 'active' and (j.expires_at is null or j.expires_at > now())
     where q.sent_at is null and q.created_at > now() - interval '3 days'
     order by q.created_at
     limit greatest(1, least(coalesce(_limit, 50), 500))
     for update of q skip locked),
  marked as (update public.whatsapp_alert_queue q set sent_at = now() from picked where q.id = picked.id returning q.id, q.phone, q.job_id)
  select m.id, m.phone, j.title, j.slug,
         coalesce(nullif(trim(j.employer_label), ''), c.name),
         concat_ws(', ', nullif(trim(j.city), ''), nullif(trim(j.state), '')),
         case when j.hide_salary or (j.salary_min is null and j.salary_max is null) then null
              else concat('$', coalesce(j.salary_min::text, ''), case when j.salary_max is not null and j.salary_min is not null then '–$' || j.salary_max::text when j.salary_max is not null then j.salary_max::text else '' end,
                          case j.salary_period::text when 'hour' then '/hr' when 'year' then '/yr' when 'month' then '/mo' when 'week' then '/wk' else '' end) end
    from marked m join public.jobs j on j.id = m.job_id join public.companies c on c.id = j.company_id;
end $function$;
revoke all on function public.whatsapp_alert_batch(int) from public, anon, authenticated;
grant execute on function public.whatsapp_alert_batch(int) to service_role;

-- n8n / WAHA sender (service role only): someone replied STOP -> WhatsApp off on all their alerts.
create or replace function public.whatsapp_alert_stop(_phone text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare ph text := private.us_phone(_phone); n int;
begin
  if ph is null then return jsonb_build_object('ok', false, 'error', 'bad phone'); end if;
  update public.job_alerts a set channels = array_remove(coalesce(a.channels, array['email']), 'whatsapp')
    from public.profiles p
   where p.id = a.user_id and private.us_phone(p.phone) = ph and 'whatsapp' = any(coalesce(a.channels, array['email']));
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'alerts_stopped', n);
end $function$;
revoke all on function public.whatsapp_alert_stop(text) from public, anon, authenticated;
grant execute on function public.whatsapp_alert_stop(text) to service_role;
