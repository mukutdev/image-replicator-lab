-- Dec 24 (concierge / Aron "2 jobs daily"): admin can give a company a monthly plan without Stripe
-- (recruiters who pay Aron directly, concierge posting). A given plan acts exactly like a Stripe plan
-- everywhere that reads private.live_subscription (plan limits, featured, interviews, the daily
-- WhatsApp digest, billing page). A live Stripe plan always wins over a given one.
-- Rollback: drop the union branch / manual_plans exists-clauses from live_subscription,
-- has_paid_talent_access and viewer_early_resumes, then drop the admin_* functions and private.manual_plans.
-- A given plan shows cancel_at_period_end = true so the billing page says "Ends on …" (it never renews).

create table if not exists private.manual_plans (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  plan_key text not null references public.plans(key) on update cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  paid_cents integer check (paid_cents is null or paid_cents >= 0),
  note text check (note is null or char_length(note) <= 300),
  source text not null default 'admin' check (source in ('admin', 'concierge')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by uuid references auth.users(id) on delete set null,
  check (ends_at > starts_at)
);
create index if not exists manual_plans_company on private.manual_plans (company_id, ends_at desc);
alter table private.manual_plans enable row level security;
revoke all on private.manual_plans from anon, authenticated;

-- A given plan, shaped like a company_subscriptions row (status 'active', livemode true,
-- stripe_subscription_id 'sub_manual…' so callers can tell it apart; never stored in company_subscriptions).
create or replace function private.live_subscription(_company uuid)
 returns public.company_subscriptions
 language sql stable security definer set search_path to 'public'
as $$
  select (x.r).* from (
    select s as r, 0 as pri, s.created_at from public.company_subscriptions s
     where s.company_id = _company and s.status in ('trialing', 'active', 'past_due', 'unpaid')
    union all
    select row(m.id, m.company_id, m.plan_key, 'active'::text, coalesce(m.paid_cents, 0),
           'sub_manual' || replace(m.id::text, '-', ''), null::text, m.starts_at, m.ends_at,
           true, null::timestamptz, null::timestamptz, true, m.created_by, m.created_at, m.created_at)::public.company_subscriptions,
           1, m.created_at
      from private.manual_plans m
     where m.company_id = _company and m.ended_at is null and now() >= m.starts_at and now() < m.ends_at
  ) x
  order by x.pri, x.created_at desc limit 1
$$;

create or replace function private.has_paid_talent_access()
 returns boolean language sql stable security definer set search_path to 'public'
as $$
  select private.is_admin()
    or exists (select 1 from public.company_members m join public.company_subscriptions s on s.company_id = m.company_id
               join public.plans p on p.key = s.plan_key
               where m.user_id = auth.uid() and s.status in ('trialing', 'active', 'past_due') and p.candidate_search)
    or exists (select 1 from public.company_members m join private.manual_plans mp on mp.company_id = m.company_id
               join public.plans p on p.key = mp.plan_key
               where m.user_id = auth.uid() and mp.ended_at is null and now() >= mp.starts_at and now() < mp.ends_at and p.candidate_search)
    or (coalesce((select (value #>> '{}')::boolean from private.app_settings where key = 'search_for_paid_posts'), true)
        and exists (select 1 from public.jobs j join public.company_members m on m.company_id = j.company_id
                    where m.user_id = auth.uid() and j.paid_at is not null and j.paid_at > now() - interval '90 days' and not j.is_demo))
$$;

create or replace function private.viewer_early_resumes()
 returns boolean language sql stable security definer set search_path to 'public'
as $$
  select private.is_admin() or exists (
    select 1 from public.company_members m
    join public.company_subscriptions s on s.company_id = m.company_id and s.status in ('trialing', 'active')
    join public.plans p on p.key = s.plan_key and p.resume_early_access
    where m.user_id = auth.uid())
  or exists (
    select 1 from public.company_members m
    join private.manual_plans mp on mp.company_id = m.company_id and mp.ended_at is null and now() >= mp.starts_at and now() < mp.ends_at
    join public.plans p on p.key = mp.plan_key and p.resume_early_access
    where m.user_id = auth.uid())
$$;

-- Admin: list given plans (all companies, or one).
create or replace function public.admin_manual_plans(_company uuid default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', m.id, 'company_id', m.company_id, 'company', co.name, 'plan_key', m.plan_key, 'plan', p.label,
      'starts_at', m.starts_at, 'ends_at', m.ends_at, 'paid_cents', m.paid_cents, 'note', m.note, 'source', m.source,
      'created_at', m.created_at, 'ended_at', m.ended_at,
      'live', m.ended_at is null and now() >= m.starts_at and now() < m.ends_at,
      'stripe_plan', exists (select 1 from public.company_subscriptions s where s.company_id = m.company_id and s.status in ('trialing', 'active', 'past_due', 'unpaid'))
    ) order by m.created_at desc)
    from private.manual_plans m join public.companies co on co.id = m.company_id join public.plans p on p.key = m.plan_key
    where _company is null or m.company_id = _company), '[]'::jsonb);
end $$;

-- Admin: give a plan for N months (1–12). Starts now, or right after the company's current given plan ends.
create or replace function public.admin_grant_plan(_company uuid, _plan_key text, _months integer, _paid_cents integer default null, _note text default null)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $$
declare st timestamptz; new_id uuid;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if not exists (select 1 from public.companies where id = _company) then raise exception 'Company not found.'; end if;
  if not exists (select 1 from public.plans where key = _plan_key) then raise exception 'Plan not found.'; end if;
  if _months is null or _months < 1 or _months > 12 then raise exception 'Months must be between 1 and 12.'; end if;
  if _paid_cents is not null and (_paid_cents < 0 or _paid_cents > 10000000) then raise exception 'Amount paid is out of range.'; end if;
  if exists (select 1 from public.company_subscriptions s where s.company_id = _company and s.status in ('trialing', 'active', 'past_due', 'unpaid')) then
    raise exception 'This company already pays for a plan by card. Cancel that first.'; end if;
  select greatest(now(), coalesce(max(ends_at), now())) into st from private.manual_plans
   where company_id = _company and ended_at is null and ends_at > now();
  insert into private.manual_plans (company_id, plan_key, starts_at, ends_at, paid_cents, note, source, created_by)
  values (_company, _plan_key, st, st + make_interval(months => _months), _paid_cents, nullif(trim(coalesce(_note, '')), ''), 'admin', auth.uid())
  returning id into new_id;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'plan.given', 'company', _company, jsonb_build_object('id', new_id, 'plan', _plan_key, 'months', _months, 'paid_cents', _paid_cents, 'starts_at', st));
  return jsonb_build_object('ok', true, 'id', new_id, 'starts_at', st, 'ends_at', st + make_interval(months => _months));
end $$;

-- Admin: end a given plan now.
create or replace function public.admin_end_manual_plan(_id uuid)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $$
declare m private.manual_plans;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  update private.manual_plans set ended_at = now(), ended_by = auth.uid() where id = _id and ended_at is null returning * into m;
  if m.id is null then raise exception 'Plan not found or already ended.'; end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'plan.given_ended', 'company', m.company_id, jsonb_build_object('id', m.id, 'plan', m.plan_key));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.admin_manual_plans(uuid) from public, anon;
revoke all on function public.admin_grant_plan(uuid, text, integer, integer, text) from public, anon;
revoke all on function public.admin_end_manual_plan(uuid) from public, anon;
grant execute on function public.admin_manual_plans(uuid) to authenticated;
grant execute on function public.admin_grant_plan(uuid, text, integer, integer, text) to authenticated;
grant execute on function public.admin_end_manual_plan(uuid) to authenticated;

-- employer_plan: plan JSON also carries 'given' (true for an admin-given plan) so the billing page
-- hides the card/cancel buttons. Applied as a one-line replace of the 'test_mode' entry:
--   'test_mode', not s.livemode, 'given', s.stripe_subscription_id like 'sub_manual%',
