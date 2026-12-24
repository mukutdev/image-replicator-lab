-- Dec 24 (free, promised Dec 23)
-- A) WhatsApp alert opt-in code (Features #42, Aron "risky to send them the text first"):
--    A job seeker who turns on WhatsApp for an alert gets a code (JA 1234). They send it to our WhatsApp number;
--    only then do alerts go to that phone (WhatsApp sees they messaged us first). STOP still turns it off.
-- B) AI editing in the approval bot: after 3 = hold, Ariella texts what to change; AI proposes the edit
--    (edge fn whatsapp-alerts), the bot shows it, 1 saves it, 0 drops it. Then 1 approve / 2 reject as usual.

-- ---------- A) opt-in ----------
create table if not exists private.whatsapp_optins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone text not null,
  code text not null,
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz
);
alter table private.whatsapp_optins enable row level security;
revoke all on private.whatsapp_optins from anon, authenticated;

-- A phone counts as confirmed when its owner sent the code from it.
create or replace function private.whatsapp_confirmed(_user uuid, _phone text)
 returns boolean language sql stable security definer set search_path to ''
as $$ select exists (select 1 from private.whatsapp_optins o where o.user_id = _user and o.phone = _phone and o.confirmed_at is not null) $$;

-- New / changed code for the signed-in user's current phone (kept if still pending for the same phone).
create or replace function private.whatsapp_optin_code(_user uuid, _phone text)
 returns text language plpgsql security definer set search_path to ''
as $$
declare o private.whatsapp_optins; c text;
begin
  select * into o from private.whatsapp_optins where user_id = _user;
  if o.user_id is not null and o.phone = _phone then return o.code; end if;
  loop
    c := lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
    exit when not exists (select 1 from private.whatsapp_optins where code = c and confirmed_at is null);
  end loop;
  insert into private.whatsapp_optins (user_id, phone, code) values (_user, _phone, c)
  on conflict (user_id) do update set phone = excluded.phone, code = excluded.code, requested_at = now(), confirmed_at = null;
  return c;
end $$;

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
  if _on and not private.whatsapp_confirmed(auth.uid(), private.us_phone(ph)) then
    return jsonb_build_object('ok', true, 'confirmed', false, 'code', private.whatsapp_optin_code(auth.uid(), private.us_phone(ph)));
  end if;
  return jsonb_build_object('ok', true, 'confirmed', true);
end $function$;

create or replace function public.my_alert_whatsapp()
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare em text; ph text; ids jsonb; ok boolean;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select lower(p.email), private.us_phone(p.phone) into em, ph from public.profiles p where p.id = auth.uid();
  ids := coalesce((select jsonb_agg(a.id) from public.job_alerts a
                    where (a.user_id = auth.uid() or lower(a.email) = em) and a.status = 'active' and 'whatsapp' = any(coalesce(a.channels, array['email']))), '[]'::jsonb);
  ok := ph is not null and private.whatsapp_confirmed(auth.uid(), ph);
  return jsonb_build_object(
    'phone', case when ph is not null then '••• ••• ' || right(ph, 4) end,
    'alert_ids', ids,
    'confirmed', ok,
    'code', case when ph is not null and not ok and jsonb_array_length(ids) > 0 then private.whatsapp_optin_code(auth.uid(), ph) end);
end $function$;

-- Only confirmed phones get alerts.
create or replace function private.queue_whatsapp_alerts(_job_id uuid)
 returns void language sql security definer set search_path to 'public'
as $function$
  insert into public.whatsapp_alert_queue (alert_id, job_id, phone)
  select a.id, j.id, private.us_phone(p.phone)
    from public.jobs j
    join public.job_alerts a on a.status = 'active' and 'whatsapp' = any(coalesce(a.channels, array['email']))
    join public.profiles p on p.id = a.user_id
   where j.id = _job_id and not j.is_demo and j.post_type <> 'trial'
     and private.us_phone(p.phone) is not null
     and private.whatsapp_confirmed(p.id, private.us_phone(p.phone))
     and (a.category_slug is null or a.category_slug = j.category_slug)
     and (a.subcategory_slug is null or a.subcategory_slug = j.subcategory_slug)
     and (a.market_slug is null or private.market_match(a.market_slug, j.market_slug) or j.work_arrangement = 'remote')
     and private.alert_filters_ok(a.employment_types, a.min_pay, a.min_pay_period, j.employment_type::text, j.salary_min, j.salary_max, j.salary_period::text)
  limit 2000
  on conflict (alert_id, job_id) do nothing
$function$;

-- Called by whatsapp-alerts when a private chat sends "JA 1234". _phone = sender's number (digits).
create or replace function public.whatsapp_optin_confirm(_phone text, _code text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $$
declare o private.whatsapp_optins; ph text := private.us_phone(_phone);
begin
  select * into o from private.whatsapp_optins where code = _code and requested_at > now() - interval '30 days'
   order by confirmed_at nulls first limit 1;
  if o.user_id is null then return jsonb_build_object('ok', false, 'reply', 'That code didn''t work. Please open Job alerts on jobsanytime.net and send the code shown there.'); end if;
  if ph is null then return jsonb_build_object('ok', false, 'reply', 'Sorry, WhatsApp job alerts are for US numbers only for now.'); end if;
  -- They sent it from this WhatsApp: use this number for their alerts.
  if ph <> o.phone then update public.profiles set phone = ph where id = o.user_id; end if;
  update private.whatsapp_optins set phone = ph, confirmed_at = coalesce(case when phone = ph then confirmed_at end, now()) where user_id = o.user_id;
  insert into public.audit_log(actor_id, action, target_type, target_id, details)
  values (null, 'alert.whatsapp_confirmed', 'user', o.user_id, jsonb_build_object('last4', right(ph, 4)));
  return jsonb_build_object('ok', true, 'reply', '✅ WhatsApp job alerts are on. New jobs that match your alerts will come here. Reply STOP anytime to stop.');
end $$;
revoke all on function public.whatsapp_optin_confirm(text, text) from public, anon, authenticated;
grant execute on function public.whatsapp_optin_confirm(text, text) to service_role;

-- Multi-town jobs: show the towns without the state in alerts too.
-- (whatsapp_alert_batch location: city as-is when it has ',' or '&', else "City, ST") — applied by in-place replace.

-- ---------- B) bot AI editing ----------
alter table private.approval_bot add column if not exists pending_edit jsonb;

-- Edge fn stores the AI's proposed change (whitelisted fields only) and gets the text to show.
create or replace function public.approval_bot_propose_edit(_job uuid, _patch jsonb)
 returns jsonb language plpgsql security definer set search_path to ''
as $$
declare b private.approval_bot; j public.jobs; p jsonb := '{}'::jsonb; k text; lines text := ''; v text;
  allowed text[] := array['title','description','city','state','salary_min','salary_max','salary_period','employment_type','work_arrangement','hide_salary'];
begin
  select * into b from private.approval_bot where job_id = _job;
  select * into j from public.jobs where id = _job;
  if b.job_id is null or j.id is null or j.status <> 'pending_approval' then return jsonb_build_object('reply', 'That job is no longer waiting.'); end if;
  for k in select jsonb_object_keys(coalesce(_patch, '{}'::jsonb)) loop
    if k = any (allowed) and (_patch->k) is not null and jsonb_typeof(_patch->k) <> 'null' then p := p || jsonb_build_object(k, _patch->k); end if;
  end loop;
  if p = '{}'::jsonb then return jsonb_build_object('job_id', _job, 'reply', 'I couldn''t tell what to change. Please say it another way (e.g. "pay is $25–30 an hour" or "location Monsey, NY").'); end if;
  update private.approval_bot set pending_edit = p where job_id = _job;
  for k in select jsonb_object_keys(p) loop
    v := case when k = 'description' then left(regexp_replace(regexp_replace(p->>k, '<li>', '• ', 'g'), '<[^>]+>', ' ', 'g'), 700) else p->>k end;
    lines := lines || E'\n' || '• ' || replace(initcap(replace(k, '_', ' ')), 'Min', 'min') || ': ' || regexp_replace(v, '\s+', ' ', 'g');
  end loop;
  return jsonb_build_object('job_id', _job, 'reply', '✏️ Change for "' || j.title || '":' || lines || E'\n\n' || 'Reply 1 to save it, 0 to cancel, or send another change.');
end $$;
revoke all on function public.approval_bot_propose_edit(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.approval_bot_propose_edit(uuid, jsonb) to service_role;

-- Applied Dec 24: migrations whatsapp_optin_and_bot_edit + approval_bot_answer_ai_edit (full body in 2026-12-24_approval_bot_answer_edit.sql);
-- approval_bot_propose_edit labels (Pay from / Pay to / Pay per / Hide pay / Job type / Where); whatsapp_alert_batch shows multi-town city as-is.
-- Tests (rolled back): opt-in set -> code -> confirm -> confirmed; bot: 3 hold -> text change -> edit payload -> propose -> 1 saves -> 1 approve flow.
-- Webhook test: "JA 4242" from Mukut's (non-US) number -> "US numbers only" reply (test row deleted).
-- Note: the 8 alerts that already had WhatsApp on now need the code once (shown on their Job alerts page) before WhatsApp alerts resume.
