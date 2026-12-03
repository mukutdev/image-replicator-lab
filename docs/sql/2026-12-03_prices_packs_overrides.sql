-- B5 custom prices per employer + B6 more pack sizes (database part).
-- Pack rows (pack_5, pack_10) are inserted in a second step, AFTER the payments function knows how to pick a pack by key.

create table if not exists public.company_price_overrides (
  company_id uuid not null references public.companies(id) on delete cascade,
  key text not null references public.price_settings(key) on delete cascade,
  cents integer not null check (cents >= 100 and cents <= 1000000),
  note text,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (company_id, key)
);
alter table public.company_price_overrides enable row level security;
drop policy if exists "price overrides: own company or admin read" on public.company_price_overrides;
create policy "price overrides: own company or admin read" on public.company_price_overrides for select to authenticated using (private.is_company_member(company_id) or private.is_admin());

-- Price a company pays for a product: its own override, else the list price.
create or replace function private.price_for(_company uuid, _key text) returns integer
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select o.cents from public.company_price_overrides o where o.company_id = _company and o.key = _key),
                  (select ps.cents from public.price_settings ps where ps.key = _key))
$$;
revoke all on function private.price_for(uuid, text) from public, anon;

create or replace function public.admin_company_prices(_company uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('key', ps.key, 'label', ps.label, 'kind', ps.kind, 'list_cents', ps.cents,
      'override_cents', o.cents, 'note', o.note, 'updated_at', o.updated_at) order by ps.sort_order, ps.key)
    from public.price_settings ps left join public.company_price_overrides o on o.key = ps.key and o.company_id = _company
    where ps.kind in ('post', 'pack', 'plan') and ps.cents >= 100), '[]'::jsonb);
end $$;

-- _cents null = back to the list price.
create or replace function public.admin_set_company_price(_company uuid, _key text, _cents integer, _note text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if not exists (select 1 from public.price_settings where key = _key and kind in ('post', 'pack', 'plan')) then raise exception 'Unknown product'; end if;
  if not exists (select 1 from public.companies where id = _company) then raise exception 'Company not found'; end if;
  if _cents is null then
    delete from public.company_price_overrides where company_id = _company and key = _key;
  else
    if _cents < 100 or _cents > 1000000 then raise exception 'Price must be between $1 and $10,000'; end if;
    insert into public.company_price_overrides (company_id, key, cents, note, updated_by) values (_company, _key, _cents, left(_note, 200), auth.uid())
      on conflict (company_id, key) do update set cents = excluded.cents, note = excluded.note, updated_at = now(), updated_by = auth.uid();
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
    values (auth.uid(), case when _cents is null then 'price.override_cleared' else 'price.override_set' end, 'company', _company, jsonb_build_object('key', _key, 'cents', _cents));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_company_prices(uuid), public.admin_set_company_price(uuid, text, integer, text) from public, anon;
grant execute on function public.admin_company_prices(uuid), public.admin_set_company_price(uuid, text, integer, text) to authenticated;

-- Posting options: company prices, and every pack ('packs'); 'offer' stays the first pack for older screens.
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
    'pack', jsonb_build_object('credits', private.post_credits(c), 'offer', case when jsonb_array_length(packs) > 0 then packs -> 0 end, 'offers', packs),
    'plan', case when s.id is null then null else jsonb_build_object('key', s.plan_key, 'label', p.label, 'status', s.status,
       'can_post', r = 'ok', 'reason', case r when 'payment_issue' then 'Your last plan payment didn''t go through. Please update your card under Billing.'
                                             when 'limit' then 'Your plan allows ' || p.max_active_posts || ' active posts. Close one or wait until one ends.' end,
       'active_posts', private.plan_active_posts(c), 'max_active_posts', p.max_active_posts) end);
end $function$;
