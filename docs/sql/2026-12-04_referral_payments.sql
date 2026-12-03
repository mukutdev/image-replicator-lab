-- C32 (Dec 4, Mukut "do everything"): referral bonuses are paid THROUGH JobsAnytime.
-- Flow: hired -> 'due' (employer pays the bonus to JobsAnytime by card, payments action create_referral_checkout)
--       -> 'held' 30 days -> admin sends the referrer 85% and marks 'paid'   (JobsAnytime keeps 15%, setting fee_pct)
--       -> or admin refunds the employer ('refunded', payments action admin_refund_referral) if the hire left within 30 days.
-- Referrer payouts are sent by hand (bank / PayPal / Zelle) from Admin -> Referrals: no Stripe Connect needed.
-- Rollback: restore mark_referral_paid / my_referrals / fulfill_job_payment from docs/sql/2026-12-04_free_post_offer.sql + earlier, drop the 4 columns.

alter table public.applications drop constraint applications_referral_state_check;
alter table public.applications add constraint applications_referral_state_check
  check (referral_state = any (array['not_due','due','held','paid','refunded','voided']));
alter table public.applications
  add column if not exists referral_payment_id uuid references public.payments(id) on delete set null,
  add column if not exists referral_charged_at timestamptz,
  add column if not exists referral_hold_until timestamptz,
  add column if not exists referral_refunded_at timestamptz;
create index if not exists applications_referral_payment_idx on public.applications(referral_payment_id) where referral_payment_id is not null;

-- fee_pct joins the existing referral settings (default 15)
create or replace function public.referral_settings()
 returns jsonb language sql stable security definer set search_path to 'public'
as $function$
  select jsonb_build_object(
    'enabled',   coalesce((v->>'enabled')::boolean, true),
    'min_bonus', coalesce((v->>'min_bonus')::numeric, 50),
    'fee_pct',   coalesce((v->>'fee_pct')::numeric, 15),
    'hold_days', 30)
  from (select coalesce((select value from private.app_settings where key = 'referrals'),
                        '{"enabled": true, "min_bonus": 50}'::jsonb) v) s
$function$;

-- Hold details for one or more referrals: admin, the employer's team, or the referrer.
create or replace function public.referral_hold_info(_ids uuid[])
 returns table(application_id uuid, charged_at timestamptz, hold_until timestamptz, refunded_at timestamptz, referrer_share numeric, fee numeric)
 language plpgsql stable security definer set search_path to 'public'
as $function$
declare _pct numeric := coalesce((public.referral_settings()->>'fee_pct')::numeric, 15);
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  return query
    select a.id, a.referral_charged_at, a.referral_hold_until, a.referral_refunded_at,
           round(a.referral_bonus * (100 - _pct) / 100, 2), round(a.referral_bonus * _pct / 100, 2)
      from public.applications a join public.jobs j on j.id = a.job_id
     where a.id = any(_ids[1:500]) and a.referrer_id is not null
       and (private.is_admin() or private.is_company_member(j.company_id) or a.referrer_id = auth.uid());
end $function$;
grant execute on function public.referral_hold_info(uuid[]) to authenticated;

-- Only JobsAnytime (admin) marks a bonus paid, after the 30-day hold.
create or replace function public.mark_referral_paid(_application_id uuid, _paid_on date default null::date)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare _a record; _d date := coalesce(_paid_on, current_date);
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if not private.is_admin() then raise exception 'JobsAnytime pays the referrer. Pay the bonus to JobsAnytime from Referral bonuses.'; end if;
  select a.id, a.referral_state, a.referral_bonus, a.referral_hold_until into _a
    from public.applications a where a.id = _application_id for update;
  if not found then raise exception 'Referral not found'; end if;
  if _a.referral_state is distinct from 'held' then raise exception 'Only a bonus the employer has paid can be marked paid to the referrer'; end if;
  if _a.referral_hold_until > now() then raise exception 'The 30-day hold ends %', to_char(_a.referral_hold_until at time zone 'America/New_York', 'Mon DD, YYYY'); end if;
  if _d > current_date + 1 then raise exception 'The paid date can''t be in the future'; end if;
  update public.applications set referral_state = 'paid', referral_paid_on = _d where id = _application_id;
  insert into public.audit_log(actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'referral_paid', 'application', _application_id,
          jsonb_build_object('paid_on', _d, 'amount', _a.referral_bonus, 'by_admin', true,
                             'fee_pct', public.referral_settings()->>'fee_pct'));
  return jsonb_build_object('ok', true, 'paid_on', _d);
end $function$;

-- Referrer view: held/refunded states, totals at the referrer's share.
create or replace function public.my_referrals()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare _uid uuid := auth.uid(); _items jsonb; _tot jsonb;
        _share numeric := (100 - coalesce((public.referral_settings()->>'fee_pct')::numeric, 15)) / 100;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.applied_at desc), '[]'::jsonb) into _items from (
    select a.id as application_id, j.id as job_id, j.title as job_title, j.slug as job_slug,
           c.name as company_name,
           coalesce(nullif(trim(p.full_name), ''), 'Candidate') as candidate_name,
           private.referral_status(a.status, j.status, a.referral_state) as status,
           a.referral_bonus as bonus,
           case when a.referral_state in ('due', 'held', 'paid', 'refunded', 'voided') then a.referral_state else 'not_due' end as payout_state,
           a.referral_due_at as due_at, a.referral_paid_on as paid_on, a.created_at as applied_at
      from public.applications a
      join public.jobs j on j.id = a.job_id
      join public.companies c on c.id = j.company_id
      left join public.profiles p on p.id = a.candidate_id
     where a.referrer_id = _uid
     order by a.created_at desc
     limit 500) x;
  select jsonb_build_object(
           'total_earned', round(coalesce(sum(referral_bonus) filter (where referral_state in ('due', 'held', 'paid')), 0) * _share, 2),
           'total_paid',   round(coalesce(sum(referral_bonus) filter (where referral_state = 'paid'), 0) * _share, 2),
           'total_due',    round(coalesce(sum(referral_bonus) filter (where referral_state in ('due', 'held')), 0) * _share, 2),
           'referrals',    count(*))
    into _tot from public.applications where referrer_id = _uid;
  return jsonb_build_object('totals', _tot, 'items', _items);
end $function$;

-- Paying the bonus (product 'referral_bonus') starts the 30-day hold.
CREATE OR REPLACE FUNCTION public.fulfill_job_payment(_session_id text, _payment_intent text, _amount_cents integer, _livemode boolean, _discount_cents integer DEFAULT 0, _promo_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p public.payments; pkind text; qty int; _disc int := coalesce(_discount_cents, 0);
begin
  select * into p from public.payments where stripe_session_id = _session_id for update;
  if not found then raise exception 'Unknown checkout session'; end if;
  select ps.kind, ps.quantity into pkind, qty from public.price_settings ps where ps.key = p.product;
  if p.status = 'paid' then return jsonb_build_object('ok', true, 'already_paid', true, 'job_id', p.job_id, 'credits', p.product = 'credits', 'product', p.product, 'kind', pkind); end if;
  if _amount_cents is null or _amount_cents < 0 or _disc < 0
     or (_amount_cents + _disc <> p.amount_cents
         and not (pkind = 'plan' and _amount_cents = 0 and _disc = 0)) then
    raise exception 'Paid amount does not match';
  end if;
  if _disc > 0 and p.product in ('credits', 'referral_bonus') then raise exception 'Promo codes can''t be used here'; end if;

  update public.payments
     set status = 'paid', paid_at = now(), stripe_payment_intent = _payment_intent, livemode = coalesce(_livemode, false),
         list_cents = p.amount_cents, amount_cents = _amount_cents, discount_cents = _disc,
         promo_code = case when _disc > 0 then left(nullif(trim(coalesce(_promo_code, '')), ''), 60) end
   where id = p.id;

  if p.product = 'credits' then
    insert into public.interview_credit_ledger as l (company_id, amount_cents, kind, payment_id, note, created_by)
    values (p.company_id, p.amount_cents, 'topup', p.id, 'Credit added', p.user_id)
    on conflict (payment_id) where kind = 'topup' do nothing;
  elsif p.product = 'referral_bonus' then
    update public.applications
       set referral_state = 'held', referral_charged_at = now(), referral_hold_until = now() + interval '30 days'
     where referral_payment_id = p.id and referral_state = 'due';
  elsif pkind = 'pack' then
    insert into public.post_credit_ledger as l (company_id, delta, kind, payment_id, note, created_by)
    values (p.company_id, coalesce(qty, 1), 'purchase', p.id, 'Bought ' || coalesce(qty, 1) || '-post pack', p.user_id)
    on conflict (payment_id) where kind = 'purchase' do nothing;
  elsif pkind = 'plan' then
    null;
  elsif p.product = 'addon_featured_upgrade' then
    update public.jobs set post_type = 'featured'::public.post_type
     where id = p.job_id and post_type = 'standard'::public.post_type;
  elsif p.product in ('offer_free_blast', 'offer_free_blast_featured') then
    update public.jobs
       set paid_at = now(),
           post_type = (case when p.product = 'offer_free_blast_featured' then 'featured' else 'standard' end)::public.post_type
     where id = p.job_id and post_type = 'free'::public.post_type;
  elsif p.product in ('standard', 'featured', 'bomb') then
    update public.jobs
       set paid_at = now(),
           post_type = (case when p.product = 'bomb' then 'featured' else p.product end)::public.post_type,
           status = case when status in ('draft', 'rejected') then 'pending_approval'::public.job_status else status end
     where id = p.job_id;
  end if;

  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (p.user_id, 'payment.paid', case when p.job_id is null then 'company' else 'job' end, coalesce(p.job_id, p.company_id),
          jsonb_build_object('amount_cents', _amount_cents, 'list_cents', p.amount_cents, 'discount_cents', _disc,
                             'promo_code', case when _disc > 0 then left(_promo_code, 60) end,
                             'product', p.product, 'livemode', coalesce(_livemode, false), 'payment_id', p.id));

  perform private.enqueue_notification('payment_receipt', p.id);
  return jsonb_build_object('ok', true, 'job_id', p.job_id, 'credits', p.product = 'credits', 'product', p.product, 'kind', pkind);
end $function$;
