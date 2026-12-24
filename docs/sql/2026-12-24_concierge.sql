-- Dec 24 (paid $50): WhatsApp concierge posting. Ariella sends the bot a message starting with POST:
--   POST
--   Email: boss@acme.com           (required: the employer's sign-in email)
--   Company: Acme Inc              (optional; else the AI's company name, else the email domain)
--   Plan: Agency 3 months          (optional: Agency / Premium / Monthly + months, or Blast / Advanced / Bombard / Free)
--   Paid: 450                      (optional, what they paid Aron)
--   <the job text>
-- whatsapp-alerts (edge) -> AI parse (ai-job-split with a one-time ops key) -> find or create the user
-- (auth admin) -> public.concierge_post per job. Logged in private.concierge_posts; given plans have source 'concierge'.
-- No Stripe. The employer gets the usual "your job is live" email (job_approved) with a link to sign in.

create table if not exists private.concierge_posts (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  email text not null,
  plan text,
  months integer,
  paid_cents integer,
  new_company boolean not null default false,
  manual_plan_id uuid,
  raw text,
  created_at timestamptz not null default now()
);
alter table private.concierge_posts enable row level security;
revoke all on private.concierge_posts from anon, authenticated;

-- One-time key for a service call to another edge function (15 min, single use; see consume_ops_key).
create or replace function public.mint_ops_key(_purpose text)
 returns text language plpgsql security definer set search_path to ''
as $$
declare k text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if _purpose not in ('ai_test') then raise exception 'purpose'; end if;
  insert into private.ops_keys (key, purpose) values (k, _purpose);
  return k;
end $$;
revoke all on function public.mint_ops_key(text) from public, anon, authenticated;
grant execute on function public.mint_ops_key(text) to service_role;

-- _plan: agency | premium | monthly | blast | advanced | bombard | free | null (null = the company's live plan, else Blast).
create or replace function public.concierge_post(_user uuid, _email text, _company text, _plan text, _months integer,
                                                  _paid_cents integer, _job jsonb, _raw text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $$
declare
  comp uuid; comp_name text; new_comp boolean := false; s public.company_subscriptions; plan_key text; pt public.post_type;
  mp uuid; jid uuid; jslug text; ttl text; cty text; st text; mkt text; now_ts timestamptz := now(); exp_days int := 30;
  p text := lower(coalesce(nullif(btrim(_plan), ''), ''));
  m int := least(greatest(coalesce(_months, 1), 1), 12);
begin
  ttl := left(btrim(coalesce(_job->>'title', '')), 200);
  if ttl = '' then raise exception 'The AI found no job title.'; end if;
  if _user is null then raise exception 'No user.'; end if;

  -- Company: one the user owns or belongs to; else the account linked to the email's domain; else a new one.
  select c.id, c.name into comp, comp_name from public.companies c
    left join public.company_members cm on cm.company_id = c.id and cm.user_id = _user
   where (c.owner_id = _user or cm.user_id is not null) and not c.is_demo
   order by (c.owner_id = _user) desc, c.created_at limit 1;
  if comp is null then
    comp := private.company_for_email(_email);
    if comp is not null then
      select name into comp_name from public.companies where id = comp;
      insert into public.company_members (company_id, user_id, role) values (comp, _user, 'member') on conflict do nothing;
    end if;
  end if;
  if comp is null then
    comp_name := left(coalesce(nullif(btrim(_company), ''), nullif(btrim(_job->>'company_name'), ''),
                      initcap(split_part(split_part(_email, '@', 2), '.', 1))), 120);
    insert into public.companies (name, owner_id) values (comp_name, _user) returning id into comp;
    new_comp := true;
  end if;

  -- Plan / post type.
  plan_key := case when p ~ 'premium' then 'recruiter_agency' when p ~ '(agency|pro\M)' then 'recruiter_pro'
                   when p ~ '(monthly|employer)' then 'employer_monthly' end;
  select * into s from private.live_subscription(comp);
  if plan_key is not null then
    if s.id is null or s.plan_key <> plan_key then
      if exists (select 1 from public.company_subscriptions x where x.company_id = comp and x.status in ('trialing', 'active', 'past_due', 'unpaid')) then
        raise exception 'This employer already pays for a plan by card.';
      end if;
      insert into private.manual_plans (company_id, plan_key, starts_at, ends_at, paid_cents, note, source)
      values (comp, plan_key, now_ts, now_ts + make_interval(months => m), _paid_cents, 'Concierge (WhatsApp)', 'concierge')
      returning id into mp;
    elsif s.stripe_subscription_id like 'sub_manual%' and _months is not null and s.current_period_end < now_ts + interval '7 days' then
      -- Same given plan ends within 7 days and months were named: renewal, added after it.
      insert into private.manual_plans (company_id, plan_key, starts_at, ends_at, paid_cents, note, source)
      values (comp, plan_key, s.current_period_end, s.current_period_end + make_interval(months => m), _paid_cents, 'Concierge (WhatsApp) renewal', 'concierge')
      returning id into mp;
    end if;
    pt := 'plan';
  elsif p ~ 'free' then pt := 'free';
  elsif p ~ '(advanced|featured|bomb)' then pt := 'featured';
  elsif p ~ '(blast|standard)' then pt := 'standard';
  elsif s.id is not null then pt := 'plan';
  else pt := 'standard';
  end if;

  cty := left(coalesce(nullif(btrim(_job->>'city'), ''), 'New York'), 80);
  st := upper(left(coalesce(nullif(btrim(_job->>'state'), ''), 'NY'), 2));
  select j.market_slug into mkt from public.jobs j
   where lower(j.city) = lower(cty) and j.state = st and j.market_slug is not null and not j.is_demo
   group by 1 order by count(*) desc limit 1;

  perform set_config('ja.trusted_op', 'on', true);
  insert into public.jobs (company_id, created_by, title, description, category_slug, subcategory_slug, employment_type, work_arrangement,
                           city, state, market_slug, salary_min, salary_max, salary_period, hide_salary, post_type, status,
                           approved_at, published_at, expires_at, paid_at, is_demo, experience_level)
  values (comp, _user, ttl, coalesce(nullif(_job->>'description', ''), '<p>' || ttl || '</p>'),
          coalesce(nullif(_job->>'category_slug', ''), 'other'), nullif(_job->>'subcategory_slug', ''),
          coalesce(nullif(_job->>'employment_type', ''), 'full_time')::public.employment_type,
          coalesce(nullif(_job->>'work_arrangement', ''), 'on_site')::public.work_arrangement,
          cty, st, mkt, nullif(_job->>'salary_min', '')::numeric, nullif(_job->>'salary_max', '')::numeric,
          nullif(_job->>'salary_period', '')::public.salary_period, false, pt, 'active',
          now_ts, now_ts, now_ts + make_interval(days => exp_days), case when pt in ('standard', 'featured') then now_ts end, false, 'any')
  returning id, slug into jid, jslug;

  -- Bombard: 2 extra WhatsApp rounds (2 and 4 days later), like a paid Bombard post.
  if p ~ 'bomb' then
    insert into private.whatsapp_broadcasts (job_id, round, due_at)
    values (jid, 2, now_ts + interval '2 days'), (jid, 3, now_ts + interval '4 days') on conflict do nothing;
  end if;

  insert into private.concierge_posts (job_id, company_id, email, plan, months, paid_cents, new_company, manual_plan_id, raw)
  values (jid, comp, lower(_email), coalesce(plan_key, pt::text), case when plan_key is not null then m end, _paid_cents, new_comp, mp, left(_raw, 8000));
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (null, 'job.concierge_posted', 'job', jid, jsonb_build_object('email', lower(_email), 'company', comp_name, 'plan', coalesce(plan_key, pt::text), 'months', m, 'paid_cents', _paid_cents));
  -- "Your job is live" email to the owner (link to sign in).
  perform private.enqueue_notification('job_approved', jid);

  select * into s from private.live_subscription(comp);
  return jsonb_build_object('job_id', jid, 'slug', jslug, 'title', ttl, 'company', comp_name, 'new_company', new_comp,
    'post_type', pt, 'plan', (select label from public.plans where key = s.plan_key), 'plan_until', s.current_period_end);
end $$;
revoke all on function public.concierge_post(uuid, text, text, text, integer, integer, jsonb, text) from public, anon, authenticated;
grant execute on function public.concierge_post(uuid, text, text, text, integer, integer, jsonb, text) to service_role;

-- Admin list of concierge posts.
create or replace function public.admin_concierge_posts()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('created_at', cp.created_at, 'email', cp.email, 'company', co.name,
      'job_title', j.title, 'job_slug', j.slug, 'plan', cp.plan, 'months', cp.months, 'paid_cents', cp.paid_cents, 'new_company', cp.new_company)
      order by cp.created_at desc)
    from private.concierge_posts cp left join public.companies co on co.id = cp.company_id left join public.jobs j on j.id = cp.job_id
    where cp.created_at > now() - interval '90 days'), '[]'::jsonb);
end $$;
revoke all on function public.admin_concierge_posts() from public, anon;
grant execute on function public.admin_concierge_posts() to authenticated;

-- Also applied Dec 24: concierge_post checks the description length (30–10,000 chars) with a clear message;
-- approval_bot_config returns 'concierge_phones' (approval_bot.concierge_phones: numbers that may send POST only, never approvals).
-- Mukut's test number 8801867416781 is in that list. Live test Dec 24 06:02 UTC from it: new account + company + free job + "job live" email OK;
-- second POST same email reused the account (blocked by one-open-free-post, as designed). Test data deleted.
