-- C27 (Dec 4): offer shown after a free post is submitted: Blast $59 (regular $89) or Blast + Featured $99.
-- Two add-on price rows (editable in Admin → Pricing) and fulfill_job_payment turns a paid offer into a Blast / Advanced post.
-- Rollback: delete the two price rows and remove the 'offer_free_*' branch below.
insert into public.price_settings (key, label, cents, kind)
values ('offer_free_blast', 'Blast (free-post offer)', 5900, 'addon'),
       ('offer_free_blast_featured', 'Blast + Featured (free-post offer)', 9900, 'addon')
on conflict (key) do nothing;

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
