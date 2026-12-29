-- Aron fix list #1 + #2 (Dec 29): server-side PostHog events. Applied as migration "posthog_server_events".
-- Why: payment_completed only fired when the buyer came back to the success page (0 ever in PostHog, 3 real payments since Dec 7),
-- and signup_completed only fired on the /signup email form (Google sign-ups and accounts made by guest apply never counted:
-- the database shows 17-87 new accounts a day, PostHog 1-2).
-- Now the database sends both events itself. distinct_id = the user id, which is the same id the site uses in identify(),
-- so the events join the person's browser history. No emails or names are sent. A PostHog failure can never block a
-- sign-up or a payment (async pg_net call, errors swallowed).

create or replace function private.ph_capture(_event text, _distinct_id text, _props jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path to ''
as $$
begin
  if _distinct_id is null then return; end if;
  perform net.http_post(
    url := 'https://us.i.posthog.com/i/v0/e/',
    body := jsonb_build_object(
      'api_key', 'phc_mrDiZX57BS2Nm56hk8d7z3UsL6RFtE9qUrpXwQ7ZJo4p',
      'event', _event,
      'distinct_id', _distinct_id,
      'timestamp', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'properties', coalesce(_props, '{}'::jsonb) || jsonb_build_object('source', 'server', '$lib', 'jobsanytime-server')
    ),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
exception when others then
  null; -- analytics must never break the real action
end $$;
revoke all on function private.ph_capture(text, text, jsonb) from public, anon, authenticated;

-- signup_completed: every new account (sign-up form, Google, or made by the apply form). method = google / email.
create or replace function private.tg_ph_signup()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  perform private.ph_capture('signup_completed', new.id::text, jsonb_build_object(
    'method', coalesce(new.raw_app_meta_data->>'provider', 'email'),
    '$set_once', jsonb_build_object('signed_up_at', new.created_at)
  ));
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists ph_signup_completed on auth.users;
create trigger ph_signup_completed after insert on auth.users for each row execute function private.tg_ph_signup();

-- payment_completed: when a live payment turns paid (once per payment).
create or replace function private.tg_ph_payment()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if new.status = 'paid' and coalesce(new.livemode, true)
     and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    perform private.ph_capture('payment_completed', coalesce(new.user_id::text, 'company:' || new.company_id::text), jsonb_strip_nulls(jsonb_build_object(
      'product', new.product,
      'cents', new.amount_cents,
      'amount', round(new.amount_cents / 100.0, 2),
      'currency', new.currency,
      'job_id', new.job_id,
      'company_id', new.company_id,
      'promo_code', new.promo_code,
      'kind', case when new.subscription_id is not null then 'plan' when new.job_id is not null then 'post' else 'pack' end
    )));
  end if;
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists ph_payment_completed on public.payments;
create trigger ph_payment_completed after insert or update of status on public.payments for each row execute function private.tg_ph_payment();
