-- Dec 31, 2026 — Agreement item 3: recruiter WhatsApp queue + admin control. NOT APPLIED (build only).
-- The queue = jobs Aron approved for "website + groups" that haven't gone out yet (same rule the daily text uses).
-- Approval by Aron's text stays the only way in. This only changes ORDER (and lets a job be held back from groups).
-- Employer: move up/down, remove from groups (stays on website), put back. Admin: same for any company + company send order.
-- The daily text (private.plan_whatsapp_digest) takes the top N in queue order; companies in admin order (then by name).

create table if not exists private.whatsapp_queue (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  position integer,                 -- null = after positioned jobs, by publish date
  removed_at timestamptz,           -- not null = held back from groups (still on the website)
  removed_by uuid,
  updated_at timestamptz not null default now()
);
alter table private.whatsapp_queue enable row level security;

create table if not exists private.whatsapp_company_order (
  company_id uuid primary key references public.companies(id) on delete cascade,
  position integer not null,
  updated_at timestamptz not null default now()
);
alter table private.whatsapp_company_order enable row level security;

-- Companies on a plan with daily WhatsApp posts, in send order.
create or replace function private.whatsapp_plan_companies()
returns table (company_id uuid, company text, per_day integer, ord integer)
language sql stable security definer set search_path to '' as $$
  select co.id, co.name, pl.whatsapp_jobs_per_day,
         (row_number() over (order by o.position nulls last, co.name))::int
    from public.companies co
    join lateral (select * from private.live_subscription(co.id)) s on s.id is not null
    join public.plans pl on pl.key = s.plan_key
    left join private.whatsapp_company_order o on o.company_id = co.id
   where coalesce(pl.whatsapp_jobs_per_day, 0) > 0 and not co.is_demo
$$;

-- A company's queue (approved for groups, not sent yet), in posting order. removed = held back.
create or replace function private.whatsapp_queue_jobs(_company uuid)
returns table (job_id uuid, title text, slug text, published timestamptz, removed boolean, ord integer)
language sql stable security definer set search_path to '' as $$
  select jb.id, jb.title, jb.slug, coalesce(jb.published_at, jb.created_at), q.removed_at is not null,
         (row_number() over (order by (q.removed_at is not null), q.position nulls last, coalesce(jb.published_at, jb.created_at), jb.id))::int
    from public.jobs jb
    left join private.whatsapp_queue q on q.job_id = jb.id
   where jb.company_id = _company and jb.status = 'active' and not coalesce(jb.is_demo, false)
     and not exists (select 1 from private.whatsapp_plan_posts p where p.job_id = jb.id)
     and exists (select 1 from private.approval_bot ab where ab.job_id = jb.id and ab.outcome = 'approved: website + groups')
     and not exists (select 1 from private.whatsapp_broadcasts b where b.job_id = jb.id)
$$;

-- Estimated next send per company (same rules as the cron: from 9:30 NY, one company per run, 90 min apart,
-- runs on :00/:30 until 6:30 PM; Friday/erev until 12:30; none on Shabbat/Yom Tov). eta null = next posting day.
create or replace function private.whatsapp_plan_schedule(_at timestamptz default now())
returns table (company_id uuid, company text, per_day integer, ord integer, waiting integer, sent_today timestamptz, eta timestamptz)
language plpgsql stable security definer set search_path to '' as $$
declare
  cfg jsonb := (select value from private.app_settings where key = 'whatsapp_plan_digest');
  ny timestamp := _at at time zone 'America/New_York';
  d date := (_at at time zone 'America/New_York')::date;
  start_t time := coalesce(cfg->>'start', '09:30')::time;
  gap interval := make_interval(mins => coalesce((cfg->>'gap_minutes')::int, 90));
  closed_day boolean;
  day_end time;
  last_any timestamptz;
  slot timestamp;
  r record;
begin
  select y.kind = 'yomtov' or extract(dow from d) = 6, case when y.kind = 'erev' or extract(dow from d) = 5 then '12:30'::time else '18:30'::time end
    into closed_day, day_end from (select 1) x left join private.yom_tov y on y.day = d;
  closed_day := coalesce(closed_day, false) or not coalesce((cfg->>'enabled')::boolean, false);
  select max(p.sent_at) into last_any from private.whatsapp_plan_posts p where (p.sent_at at time zone 'America/New_York')::date = d;
  slot := greatest(d + start_t,
                   coalesce((last_any at time zone 'America/New_York') + gap - interval '5 minutes', d + start_t),
                   ny);
  -- round up to the next cron run (:00 / :30)
  slot := date_trunc('hour', slot) + make_interval(mins => (ceil(extract(minute from slot) / 30.0) * 30)::int);
  for r in
    select c.company_id, c.company, c.per_day, c.ord,
           (select count(*) from private.whatsapp_queue_jobs(c.company_id) q where not q.removed)::int as waiting,
           (select max(p.sent_at) from private.whatsapp_plan_posts p where p.company_id = c.company_id and (p.sent_at at time zone 'America/New_York')::date = d) as sent
      from private.whatsapp_plan_companies() c order by c.ord
  loop
    company_id := r.company_id; company := r.company; per_day := r.per_day; ord := r.ord; waiting := r.waiting; sent_today := r.sent; eta := null;
    if r.sent is null and r.waiting > 0 and not closed_day and slot::time <= day_end and slot::date = d then
      eta := slot at time zone 'America/New_York';
      slot := slot + gap;
    end if;
    return next;
  end loop;
end $$;

-- Daily text: same as live, plus queue order, held-back jobs skipped, companies in admin order.
create or replace function private.plan_whatsapp_digest(_send boolean DEFAULT true, _at timestamp with time zone DEFAULT now())
 RETURNS TABLE(company_id uuid, company text, jobs integer, digest_text text, digest_text_no_links text, request_id bigint)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
  cfg jsonb := (select value from private.app_settings where key = 'whatsapp_plan_digest');
  c record; j record; n int; t text; tn text; ids uuid[]; batch uuid; rid bigint; loc text; pay text; jt text; ex text; extra text;
  ny timestamp := _at at time zone 'America/New_York';
  start_t time := coalesce(cfg->>'start', '09:30')::time;
  gap interval := make_interval(mins => coalesce((cfg->>'gap_minutes')::int, 90));
  last_sent timestamptz;
begin
  if cfg is null or not coalesce((cfg->>'enabled')::boolean, false) then return; end if;
  if _send then
    if not private.whatsapp_send_open(_at) or ny::time < start_t then return; end if;
    select max(p.sent_at) into last_sent from private.whatsapp_plan_posts p
     where (p.sent_at at time zone 'America/New_York')::date = ny::date;
    if last_sent is not null and _at - last_sent < gap - interval '5 minutes' then return; end if;
  end if;
  for c in
    select pc.company_id as id, pc.company as name, pc.per_day
      from private.whatsapp_plan_companies() pc
     where not (_send and exists (select 1 from private.whatsapp_plan_posts p
                                   where p.company_id = pc.company_id and (p.sent_at at time zone 'America/New_York')::date = ny::date))
     order by pc.ord
  loop
    n := 0; ids := '{}';
    t := '*New jobs on JobsAnytime*';  -- Dec 26 (Aron): never name the company
    tn := t;
    for j in
      select jb.id, jb.title, jb.slug, jb.city, jb.state, jb.salary_min, jb.salary_max, jb.salary_period, jb.hide_salary, jb.post_type, jb.commission_only,
             jb.employment_type, jb.description
        from private.whatsapp_queue_jobs(c.id) q join public.jobs jb on jb.id = q.job_id
       where not q.removed
       order by q.ord
       limit c.per_day
    loop
      n := n + 1; ids := ids || j.id;
      loc := case when coalesce(j.city, '') ~ '[,&]' or coalesce(j.state, '') = '' then coalesce(j.city, '') else j.city || ', ' || j.state end;
      pay := case
        when j.commission_only then 'Commission only'
        when j.hide_salary and j.post_type <> 'free' then null
        when coalesce(j.salary_min, 0) > 0 or coalesce(j.salary_max, 0) > 0 then
          '$' || trim(to_char(coalesce(j.salary_min, j.salary_max), 'FM999,999,990.##'), '.')
          || case when j.salary_max is not null and j.salary_min is not null and j.salary_max <> j.salary_min
                  then ' – $' || trim(to_char(j.salary_max, 'FM999,999,990.##'), '.') else '' end
          || case when j.salary_period is not null then ' / ' || j.salary_period::text else '' end
        else null end;
      jt := case j.employment_type::text when 'full_time' then 'Full-time' when 'part_time' then 'Part-time'
              when 'temporary' then 'Temporary' when 'contract' then 'Contract' when 'internship' then 'Internship' else null end;
      ex := private.job_summary(j.description, 220);
      extra := case when loc <> '' then E'\n📍 ' || loc else '' end
            || case when jt is not null then E'\n💼 ' || jt else '' end
            || case when pay is not null then E'\n💵 ' || pay else '' end
            || case when coalesce(ex, '') <> '' then E'\n📝 ' || ex else '' end;
      t := t || E'\n\n*' || n || '. ' || j.title || '*' || extra
             || E'\n📩 Apply here: ' || (cfg->>'site') || '/jobs/' || j.slug;
      tn := tn || E'\n\n*' || n || '. ' || j.title || '*' || extra;
    end loop;
    continue when n = 0;
    rid := null;
    if _send then
      batch := gen_random_uuid();
      rid := net.http_post(url := cfg->>'webhook', headers := '{"Content-Type":"application/json"}'::jsonb,
               body := jsonb_build_object('digest_text', t, 'digest_text_no_links', tn, 'company', c.name, 'batch_id', batch),
               timeout_milliseconds := 30000);
      insert into private.whatsapp_plan_posts (job_id, company_id, batch_id, request_id, sent_at)
        select unnest(ids), c.id, batch, rid, _at;
    end if;
    company_id := c.id; company := c.name; jobs := n; digest_text := t; digest_text_no_links := tn; request_id := rid;
    return next;
    exit when _send;  -- one company per run; the next one waits 90 minutes
  end loop;
end $function$;

-- Shared actions
create or replace function private.whatsapp_queue_move(_company uuid, _job uuid, _dir integer)
returns void language plpgsql security definer set search_path to '' as $$
declare ids uuid[]; i int; k int; tmp uuid;
begin
  if _dir not in (-1, 1) then raise exception 'Move up or down only'; end if;
  select array_agg(q.job_id order by q.ord) into ids from private.whatsapp_queue_jobs(_company) q where not q.removed;
  i := array_position(ids, _job);
  if i is null then raise exception 'This job isn''t in the WhatsApp queue'; end if;
  k := i + _dir;
  if k < 1 or k > array_length(ids, 1) then return; end if;
  tmp := ids[i]; ids[i] := ids[k]; ids[k] := tmp;
  insert into private.whatsapp_queue (job_id, company_id, position, updated_at)
  select ids[s], _company, s, now() from generate_subscripts(ids, 1) s
  on conflict (job_id) do update set position = excluded.position, updated_at = now();
end $$;

create or replace function private.whatsapp_queue_hold(_company uuid, _job uuid, _remove boolean)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from private.whatsapp_queue_jobs(_company) q where q.job_id = _job) then
    raise exception 'This job isn''t in the WhatsApp queue';
  end if;
  insert into private.whatsapp_queue (job_id, company_id, position, removed_at, removed_by, updated_at)
  values (_job, _company, null, case when _remove then now() end, case when _remove then auth.uid() end, now())
  on conflict (job_id) do update set removed_at = excluded.removed_at, removed_by = excluded.removed_by,
     position = case when _remove then private.whatsapp_queue.position else null end, updated_at = now();
end $$;

-- Employer
create or replace function public.employer_whatsapp_queue()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare _co uuid; s record;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  _co := private.my_company();
  select * into s from private.whatsapp_plan_schedule() x where x.company_id = _co;
  return jsonb_build_object(
    'on_plan', s.company_id is not null,
    'per_day', coalesce(s.per_day, 0),
    'next_send_at', s.eta,
    'sent_today_at', s.sent_today,
    'items', coalesce((select jsonb_agg(jsonb_build_object('job_id', q.job_id, 'title', q.title, 'slug', q.slug,
                         'published_at', q.published, 'removed', q.removed, 'position', q.ord,
                         'next_batch', not q.removed and q.ord <= coalesce(s.per_day, 0)) order by q.ord)
                       from private.whatsapp_queue_jobs(_co) q), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(x order by x->>'sent_at' desc) from (
                       select jsonb_build_object('job_id', p.job_id, 'title', j.title, 'slug', j.slug, 'sent_at', p.sent_at) x
                         from private.whatsapp_plan_posts p join public.jobs j on j.id = p.job_id
                        where p.company_id = _co order by p.sent_at desc limit 20) y), '[]'::jsonb));
end $$;

create or replace function public.employer_whatsapp_queue_move(_job_id uuid, _dir integer)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  perform private.whatsapp_queue_move(private.my_company(), _job_id, _dir);
end $$;

create or replace function public.employer_whatsapp_queue_hold(_job_id uuid, _remove boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  perform private.whatsapp_queue_hold(private.my_company(), _job_id, _remove);
end $$;

-- Admin
create or replace function public.admin_whatsapp_queue()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'companies', coalesce((select jsonb_agg(jsonb_build_object(
        'company_id', s.company_id, 'company', s.company, 'per_day', s.per_day, 'order', s.ord, 'waiting', s.waiting,
        'sent_today_at', s.sent_today, 'next_send_at', s.eta,
        'items', coalesce((select jsonb_agg(jsonb_build_object('job_id', q.job_id, 'title', q.title, 'slug', q.slug,
                    'published_at', q.published, 'removed', q.removed, 'position', q.ord,
                    'next_batch', not q.removed and q.ord <= s.per_day) order by q.ord)
                  from private.whatsapp_queue_jobs(s.company_id) q), '[]'::jsonb)) order by s.ord)
      from private.whatsapp_plan_schedule() s), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(x order by x->>'sent_at' desc) from (
        select jsonb_build_object('company', c.name, 'sent_at', p.sent_at, 'jobs', count(*),
                 'titles', jsonb_agg(j.title order by j.title),
                 'delivery', case when r.id is null then null when r.status_code between 200 and 299 then 'ok'
                                  else coalesce(r.status_code::text, left(r.error_msg, 80)) end) x
          from private.whatsapp_plan_posts p join public.companies c on c.id = p.company_id join public.jobs j on j.id = p.job_id
          left join net._http_response r on r.id = p.request_id
         where p.sent_at > now() - interval '7 days'
         group by c.name, p.batch_id, p.sent_at, r.id, r.status_code, r.error_msg) y), '[]'::jsonb));
end $$;

create or replace function public.admin_whatsapp_queue_move(_company_id uuid, _job_id uuid, _dir integer)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  perform private.whatsapp_queue_move(_company_id, _job_id, _dir);
end $$;

create or replace function public.admin_whatsapp_queue_hold(_company_id uuid, _job_id uuid, _remove boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  perform private.whatsapp_queue_hold(_company_id, _job_id, _remove);
end $$;

create or replace function public.admin_whatsapp_company_move(_company_id uuid, _dir integer)
returns void language plpgsql security definer set search_path to 'public' as $$
declare ids uuid[]; i int; k int; tmp uuid;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if _dir not in (-1, 1) then raise exception 'Move up or down only'; end if;
  select array_agg(c.company_id order by c.ord) into ids from private.whatsapp_plan_companies() c;
  i := array_position(ids, _company_id);
  if i is null then raise exception 'This company has no daily WhatsApp posts'; end if;
  k := i + _dir;
  if k < 1 or k > array_length(ids, 1) then return; end if;
  tmp := ids[i]; ids[i] := ids[k]; ids[k] := tmp;
  insert into private.whatsapp_company_order (company_id, position, updated_at)
  select ids[s], s, now() from generate_subscripts(ids, 1) s
  on conflict (company_id) do update set position = excluded.position, updated_at = now();
end $$;

revoke all on function private.whatsapp_plan_companies(), private.whatsapp_queue_jobs(uuid), private.whatsapp_plan_schedule(timestamptz),
  private.whatsapp_queue_move(uuid, uuid, integer), private.whatsapp_queue_hold(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.employer_whatsapp_queue(), public.employer_whatsapp_queue_move(uuid, integer), public.employer_whatsapp_queue_hold(uuid, boolean),
  public.admin_whatsapp_queue(), public.admin_whatsapp_queue_move(uuid, uuid, integer), public.admin_whatsapp_queue_hold(uuid, uuid, boolean),
  public.admin_whatsapp_company_move(uuid, integer) from public, anon;
grant execute on function public.employer_whatsapp_queue(), public.employer_whatsapp_queue_move(uuid, integer), public.employer_whatsapp_queue_hold(uuid, boolean),
  public.admin_whatsapp_queue(), public.admin_whatsapp_queue_move(uuid, uuid, integer), public.admin_whatsapp_queue_hold(uuid, uuid, boolean),
  public.admin_whatsapp_company_move(uuid, integer) to authenticated;
