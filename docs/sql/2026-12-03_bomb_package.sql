-- B1b Bomb package: one-time $249 = Advanced (Featured) post + 2 extra WhatsApp blast rounds.
-- price row post_bomb (Admin -> Pricing, custom per-employer price works too); payment product 'bomb' -> job becomes Featured.
-- Only change in fulfill_job_payment: 'bomb' handled like 'featured'. employer_posting_options adds bomb_cents (null when no price row).
-- Undo: delete from price_settings where key = 'post_bomb' (the option disappears); re-run the older fulfill/posting functions.
insert into public.price_settings (key, label, cents, kind, charged_at_checkout, note, sort_order, quantity, includes, interviews_included)
values ('post_bomb', 'Bomb', 24900, 'post', true, '30 days, featured placement, Facebook/Instagram post, 2 extra WhatsApp rounds', 2, null,
  array['Everything in Advanced', '2 extra WhatsApp blast rounds (3 in total)', 'Featured placement on the website', '275 AI interviews included'], 275)
on conflict (key) do nothing;

create or replace function public.fulfill_job_payment(_session_id text, _payment_intent text, _amount_cents integer, _livemode boolean, _discount_cents integer default 0, _promo_code text default null::text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare p public.payments; pkind text; qty int; _disc int := coalesce(_discount_cents, 0);
begin
  select * into p from public.payments where stripe_session_id = _session_id for update;
  if not found then raise exception 'Unknown checkout session'; end if;
  select ps.kind, ps.quantity into pkind, qty from public.price_settings ps where ps.key = p.product;
  if p.status = 'paid' then return jsonb_build_object('ok', true, 'already_paid', true, 'job_id', p.job_id, 'credits', p.product = 'credits', 'product', p.product, 'kind', pkind); end if;
  if _amount_cents is null or _amount_cents < 0 or _disc < 0
     or (_amount_cents + _disc <> p.amount_cents
         -- a monthly plan with a free trial: Stripe charges $0 now and the first invoice after the trial
         and not (pkind = 'plan' and _amount_cents = 0 and _disc = 0)) then
    raise exception 'Paid amount does not match';
  end if;
  if _disc > 0 and p.product = 'credits' then raise exception 'Promo codes can''t be used on interview credit'; end if;

  update public.payments
     set status = 'paid', paid_at = now(), stripe_payment_intent = _payment_intent, livemode = coalesce(_livemode, false),
         list_cents = p.amount_cents, amount_cents = _amount_cents, discount_cents = _disc,
         promo_code = case when _disc > 0 then left(nullif(trim(coalesce(_promo_code, '')), ''), 60) end
   where id = p.id;

  if p.product = 'credits' then
    insert into public.interview_credit_ledger as l (company_id, amount_cents, kind, payment_id, note, created_by)
    values (p.company_id, p.amount_cents, 'topup', p.id, 'Credit added', p.user_id)
    on conflict (payment_id) where kind = 'topup' do nothing;
  elsif pkind = 'pack' then
    insert into public.post_credit_ledger as l (company_id, delta, kind, payment_id, note, created_by)
    values (p.company_id, coalesce(qty, 1), 'purchase', p.id, 'Bought ' || coalesce(qty, 1) || '-post pack', p.user_id)
    on conflict (payment_id) where kind = 'purchase' do nothing;
  elsif pkind = 'plan' then
    null;
  elsif p.product = 'addon_featured_upgrade' then
    -- Standard post becomes Featured for the rest of its run (end date unchanged)
    update public.jobs set post_type = 'featured'::public.post_type
     where id = p.job_id and post_type = 'standard'::public.post_type;
  elsif p.product in ('standard', 'featured', 'bomb') then
    -- 'bomb' (B1) = Advanced (Featured) post + 2 extra WhatsApp rounds; the rounds are recorded by payments.product = 'bomb'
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

create or replace function public.employer_posting_options(_job_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare c uuid; j record; job_paid boolean := false; free_reason text; r text; s public.company_subscriptions; p public.plans; packs jsonb;
begin
  if _job_id is not null then
    select id, company_id, post_type, status, paid_at into j from public.jobs where id = _job_id;
    if not found or not (private.can_manage_job(_job_id) or private.is_admin()) then raise exception 'Job not found'; end if;
    c := j.company_id; job_paid := j.paid_at is not null;
  else
    c := private.my_company(null);
  end if;
  free_reason := private.free_post_block(c, _job_id);
  r := private.plan_can_post(c);
  select * into s from private.live_subscription(c);
  if s.id is not null then select * into p from public.plans where key = s.plan_key; end if;
  select coalesce(jsonb_agg(jsonb_build_object('key', key, 'label', label, 'price_cents', private.price_for(c, key), 'quantity', quantity) order by sort_order, quantity), '[]'::jsonb)
    into packs from public.price_settings where kind = 'pack' and cents >= 100 and quantity is not null;
  return jsonb_build_object(
    'company_id', c,
    'job_paid', job_paid,
    'free', jsonb_build_object('allowed', free_reason is null, 'reason', free_reason),
    'standard_cents', private.price_for(c, 'post_standard'),
    'featured_cents', private.price_for(c, 'post_featured'),
    'bomb_cents', (select private.price_for(c, ps.key) from public.price_settings ps where ps.key = 'post_bomb' and ps.cents >= 100),
    'pack', jsonb_build_object('credits', private.post_credits(c), 'offer', case when jsonb_array_length(packs) > 0 then packs -> 0 end, 'offers', packs),
    'plan', case when s.id is null then null else jsonb_build_object('key', s.plan_key, 'label', p.label, 'status', s.status,
       'can_post', r = 'ok', 'reason', case r when 'payment_issue' then 'Your last plan payment didn''t go through. Please update your card under Billing.'
                                             when 'limit' then 'Your plan allows ' || p.max_active_posts || ' active posts. Close one or wait until one ends.' end,
       'active_posts', private.plan_active_posts(c), 'max_active_posts', p.max_active_posts,
       'featured_per_period', coalesce(p.featured_per_period, 0), 'featured_left', private.plan_featured_left(c)) end);
end $function$;
