-- E24 (Aron Dec 7): see how many people visited the site, in Admin → Analytics.
-- First-party page-view counter: no cookies, no names/emails/IP. Each browser gets a random id
-- (localStorage) so "visitors" can be counted; rows older than 13 months are deleted nightly.
create table if not exists private.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor_id uuid not null,
  session_id uuid not null,
  path text not null,
  referrer_host text,
  utm_source text,
  device text not null check (device in ('mobile','tablet','desktop')),
  role text not null default 'visitor' check (role in ('visitor','candidate','employer','admin'))
);
create index if not exists page_views_created_idx on private.page_views (created_at);
create index if not exists page_views_visitor_idx on private.page_views (visitor_id, created_at);
alter table private.page_views enable row level security;

-- Called by the site on every page change (anyone, signed in or not). Ignores admin pages and
-- repeats of the same page by the same visitor within 10 seconds; caps one visitor at 600 views/day.
create or replace function public.track_page_view(_visitor uuid, _session uuid, _path text, _referrer text default null, _utm text default null, _device text default 'desktop')
returns void language plpgsql security definer set search_path = public, private as $$
declare p text; r text; who text := 'visitor';
begin
  if _visitor is null or _session is null or _path is null then return; end if;
  p := left(split_part(split_part(_path, '?', 1), '#', 1), 200);
  if p !~ '^/' or p like '/admin%' then return; end if;
  if exists (select 1 from private.page_views where visitor_id = _visitor and path = p and created_at > now() - interval '10 seconds') then return; end if;
  if (select count(*) from private.page_views where visitor_id = _visitor and created_at > now() - interval '1 day') >= 600 then return; end if;
  r := lower(nullif(left(regexp_replace(coalesce(_referrer, ''), '^(https?://)?(www\.)?([^/:?#]+).*$', '\3'), 100), ''));
  if r ~ '(jobsanytime|lovable\.app|mukutdev\.site)' then r := null; end if;
  if auth.uid() is not null then
    select case when bool_or(role::text = 'admin') then 'admin' when bool_or(role::text = 'employer') then 'employer' when bool_or(role::text = 'candidate') then 'candidate' else 'visitor' end
      into who from public.user_roles where user_id = auth.uid();
    who := coalesce(who, 'visitor');
    if who = 'admin' then return; end if; -- staff browsing doesn't count
  end if;
  insert into private.page_views (visitor_id, session_id, path, referrer_host, utm_source, device, role)
  values (_visitor, _session, p, r, lower(nullif(left(btrim(coalesce(_utm, '')), 60), '')),
          case when _device in ('mobile','tablet','desktop') then _device else 'desktop' end, who);
end $$;
revoke all on function public.track_page_view(uuid, uuid, text, text, text, text) from public;
grant execute on function public.track_page_view(uuid, uuid, text, text, text, text) to anon, authenticated;

-- Admin → Analytics numbers for the last _days days (New York time).
create or replace function public.admin_site_analytics(_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public, private as $$
declare d int := least(greatest(coalesce(_days, 30), 1), 365); since timestamptz; r jsonb;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  since := (date_trunc('day', now() at time zone 'America/New_York') - make_interval(days => d - 1)) at time zone 'America/New_York';
  with v as (select * from private.page_views where created_at >= since),
  firsts as (select visitor_id, min(created_at) first_at from private.page_views group by 1)
  select jsonb_build_object(
    'days', d,
    'visitors', (select count(distinct visitor_id) from v),
    'new_visitors', (select count(*) from firsts where first_at >= since),
    'visits', (select count(distinct session_id) from v),
    'page_views', (select count(*) from v),
    'today_visitors', (select count(distinct visitor_id) from v where created_at >= date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York'),
    'online_now', (select count(distinct visitor_id) from private.page_views where created_at > now() - interval '5 minutes'),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('date', day::date, 'visitors', coalesce(x.vis, 0), 'page_views', coalesce(x.pv, 0)) order by day)
       from generate_series((now() at time zone 'America/New_York')::date - (d - 1), (now() at time zone 'America/New_York')::date, interval '1 day') day
       left join (select (created_at at time zone 'America/New_York')::date dd, count(distinct visitor_id) vis, count(*) pv from v group by 1) x on x.dd = day::date), '[]'::jsonb),
    'top_pages', coalesce((select jsonb_agg(t) from (select path, count(*) views, count(distinct visitor_id) visitors from v group by 1 order by 2 desc limit 15) t), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(t) from (select coalesce(utm_source, referrer_host, 'direct') source, count(distinct session_id) visits from v group by 1 order by 2 desc limit 10) t), '[]'::jsonb),
    'devices', coalesce((select jsonb_object_agg(device, n) from (select device, count(distinct visitor_id) n from v group by 1) t), '{}'::jsonb),
    'who', coalesce((select jsonb_object_agg(role, n) from (select role, count(distinct visitor_id) n from v group by 1) t), '{}'::jsonb),
    'signups', (select count(*) from public.profiles where created_at >= since),
    'applications', (select count(*) from public.applications where created_at >= since),
    'jobs_posted', (select count(*) from public.jobs where created_at >= since and not is_demo),
    'started_at', (select min(created_at) from private.page_views)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_site_analytics(int) from public, anon;
grant execute on function public.admin_site_analytics(int) to authenticated;

-- Keep 13 months.
select cron.schedule('page-views-cleanup', '17 4 * * *', $$delete from private.page_views where created_at < now() - interval '13 months'$$);
