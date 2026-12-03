-- B6 step 2a: employer_plan() returns every pack ('offers.packs', company price applied) and 'offers.pack' = first pack by sort_order, quantity.
-- Fixes: after pack_5/pack_10 were added (same sort_order 3) the old 'order by sort_order limit 1' could return any pack.
-- Undo: re-run the previous definition (same as below, with 'pack' = (select ... order by sort_order limit 1) using list cents, and no 'packs').
CREATE OR REPLACE FUNCTION public.employer_plan(_company_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c uuid := private.my_company(_company_id); s public.company_subscriptions; p public.plans; packs jsonb;
begin
  select * into s from private.live_subscription(c);
  if s.id is not null then select * into p from public.plans where key = s.plan_key; end if;
  select coalesce(jsonb_agg(jsonb_build_object('key', key, 'label', label, 'price_cents', private.price_for(c, key), 'quantity', quantity) order by sort_order, quantity), '[]'::jsonb)
    into packs from public.price_settings where kind = 'pack' and cents >= 100 and quantity is not null;
  return jsonb_build_object(
    'company_id', c,
    'plan', case when s.id is null then null else jsonb_build_object(
      'id', s.id, 'key', s.plan_key, 'label', p.label, 'status', s.status, 'price_cents', s.price_cents,
      'current_period_start', s.current_period_start, 'current_period_end', s.current_period_end,
      'cancel_at_period_end', s.cancel_at_period_end, 'canceled_at', s.canceled_at, 'test_mode', not s.livemode,
      'max_active_posts', p.max_active_posts, 'active_posts', private.plan_active_posts(c),
      'interviews_included', p.interviews_included, 'interviews_used', private.plan_interviews_used(c),
      'voice_free', p.voice_free, 'whatsapp_jobs_per_day', p.whatsapp_jobs_per_day, 'candidate_search', p.candidate_search,
      'features', to_jsonb(p.features), 'can_post', private.plan_can_post(c)) end,
    'last_plan', (select jsonb_build_object('key', x.plan_key, 'label', pl.label, 'status', x.status, 'ended_at', coalesce(x.ended_at, x.canceled_at, x.updated_at))
                    from public.company_subscriptions x join public.plans pl on pl.key = x.plan_key
                   where x.company_id = c and x.status not in ('trialing', 'active', 'past_due', 'unpaid') order by x.created_at desc limit 1),
    'pack_credits', private.post_credits(c),
    'pack_history', coalesce((select jsonb_agg(x order by rn desc) from (
        select jsonb_build_object('id', l.id, 'created_at', l.created_at, 'kind', l.kind, 'delta', l.delta, 'note', l.note,
          'job_id', l.job_id, 'job_title', j.title, 'stripe_session_id', pay.stripe_session_id,
          'balance_after', sum(l.delta) over w) x, row_number() over w rn
        from public.post_credit_ledger l left join public.jobs j on j.id = l.job_id left join public.payments pay on pay.id = l.payment_id
        where l.company_id = c
        window w as (order by l.created_at, l.id rows between unbounded preceding and current row)
        order by l.created_at desc, l.id desc limit 100) t), '[]'::jsonb),
    'offers', jsonb_build_object(
      'plans', coalesce((select jsonb_agg(jsonb_build_object('key', pl.key, 'label', pl.label, 'price_cents', pr.cents,
          'max_active_posts', pl.max_active_posts, 'interviews_included', pl.interviews_included, 'voice_free', pl.voice_free,
          'whatsapp_jobs_per_day', pl.whatsapp_jobs_per_day, 'candidate_search', pl.candidate_search, 'features', to_jsonb(pl.features)) order by pl.sort_order)
        from public.plans pl join public.price_settings pr on pr.key = pl.key where pr.cents >= 100), '[]'::jsonb),
      'pack', case when jsonb_array_length(packs) > 0 then packs -> 0 end,
      'packs', packs),
    'can_buy_plan', s.id is null);
end $function$;
