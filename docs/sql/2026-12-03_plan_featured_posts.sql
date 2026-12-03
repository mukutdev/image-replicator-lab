-- B1a: Premium plan includes 4 Featured posts per billing period (resets each period).
-- A plan post can be submitted as Featured (post_type 'featured') while the plan still has Featured posts left this period.
-- Usage is recorded in plan_featured_posts and counted per subscription + period start. These posts still count as plan posts.
-- Undo: drop function public.employer_submit_with_plan_featured(uuid); drop function private.plan_featured_left(uuid);
--       re-run plan_active_posts / employer_posting_options from before; drop table public.plan_featured_posts; alter table public.plans drop column featured_per_period;

alter table public.plans add column if not exists featured_per_period integer not null default 0
  check (featured_per_period between 0 and 100);
update public.plans set featured_per_period = 4,
  features = case when not ('4 Featured listings a month' = any(features)) then features || array['4 Featured listings a month'] else features end
 where key = 'recruiter_agency';

create table if not exists public.plan_featured_posts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null unique references public.jobs(id) on delete cascade,
  subscription_id uuid not null references public.company_subscriptions(id) on delete cascade,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists plan_featured_posts_sub_idx on public.plan_featured_posts (subscription_id, created_at);
alter table public.plan_featured_posts enable row level security;
-- no policies: only security-definer functions read/write it

-- Featured posts left this billing period (0 without a plan or when the plan has none).
create or replace function private.plan_featured_left(_company uuid) returns integer
language plpgsql stable security definer set search_path to 'public' as $$
declare s public.company_subscriptions; allowance int; used int;
begin
  select * into s from private.live_subscription(_company);
  if s.id is null then return 0; end if;
  select coalesce(featured_per_period, 0) into allowance from public.plans where key = s.plan_key;
  if coalesce(allowance, 0) <= 0 then return 0; end if;
  select count(*)::int into used from public.plan_featured_posts f
   where f.subscription_id = s.id and f.created_at >= coalesce(s.current_period_start, s.created_at);
  return greatest(allowance - used, 0);
end $$;

-- Plan posts submitted as Featured still count toward the plan's active-post limit.
create or replace function private.plan_active_posts(_company uuid) returns integer
language sql stable security definer set search_path to 'public' as $$
  select count(*)::int from public.jobs j
   where j.company_id = _company and j.status in ('pending_approval', 'active', 'paused')
     and (j.post_type = 'plan' or exists (select 1 from public.plan_featured_posts f where f.job_id = j.id))
$$;

create or replace function public.employer_submit_with_plan_featured(_job_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare j public.jobs; r text; mx int; s public.company_subscriptions;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Not signed in'; end if;
  select * into j from public.jobs where id = _job_id for update;
  if not found or not private.can_manage_job(_job_id) then raise exception 'Job not found'; end if;
  if j.is_demo then raise exception 'Sample jobs can''t be posted.'; end if;
  if j.paid_at is not null then raise exception 'This job is already paid for.'; end if;
  if j.status not in ('draft', 'rejected') then raise exception 'Only draft jobs can be posted this way.'; end if;
  perform pg_advisory_xact_lock(hashtext('planposts:' || j.company_id::text));
  r := private.plan_can_post(j.company_id);
  if r = 'no_plan' then raise exception 'You don''t have an active monthly plan.'; end if;
  if r = 'payment_issue' then raise exception 'Your last plan payment didn''t go through. Please update your card under Billing.'; end if;
  if r = 'limit' then
    select p.max_active_posts into mx from private.live_subscription(j.company_id) s2 join public.plans p on p.key = s2.plan_key;
    raise exception 'Your plan allows % active posts. Close one or wait until one ends.', mx;
  end if;
  if private.plan_featured_left(j.company_id) <= 0 then raise exception 'You''ve used all Featured posts in your plan this month.'; end if;
  select * into s from private.live_subscription(j.company_id);
  perform set_config('ja.trusted_op', 'on', true);
  update public.jobs set post_type = 'featured', paid_at = now(), status = 'pending_approval' where id = j.id;
  perform set_config('ja.trusted_op', 'off', true);
  insert into public.plan_featured_posts (company_id, job_id, subscription_id, created_by) values (j.company_id, j.id, s.id, auth.uid());
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'job.plan_featured_post', 'job', j.id, jsonb_build_object('company_id', j.company_id, 'subscription_id', s.id));
  return jsonb_build_object('ok', true, 'job_id', j.id, 'featured_left', private.plan_featured_left(j.company_id));
end $$;
revoke all on function public.employer_submit_with_plan_featured(uuid) from public, anon;
grant execute on function public.employer_submit_with_plan_featured(uuid) to authenticated;
revoke all on function private.plan_featured_left(uuid) from public, anon, authenticated;

-- Posting options: plan.featured_left / plan.featured_per_period.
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
       'active_posts', private.plan_active_posts(c), 'max_active_posts', p.max_active_posts,
       'featured_per_period', coalesce(p.featured_per_period, 0), 'featured_left', private.plan_featured_left(c)) end);
end $function$;
