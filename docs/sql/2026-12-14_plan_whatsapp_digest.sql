-- Plan jobs to WhatsApp (Aron Dec 14, quoted $150, agreed): every Sunday–Friday (never Shabbos) each employer on a monthly plan
-- with WhatsApp posts (Agency 2/day, Premium 3/day = plans.whatsapp_jobs_per_day) gets up to that many of its live jobs,
-- not posted before, oldest first, sent as ONE message to every group via the n8n "Auto Post to multiple groups" webhook
-- (body.digest_text / digest_text_no_links; same group list, waits and footer as single job posts).
create table if not exists private.whatsapp_plan_posts (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  company_id uuid not null,
  batch_id uuid not null,
  sent_at timestamptz not null default now(),
  request_id bigint
);

insert into private.app_settings(key, value)
values ('whatsapp_plan_digest', '{"webhook":"https://n8n-sbdn.srv1765080.hstgr.cloud/webhook/job-published","site":"https://jobsanytime.net","enabled":true}'::jsonb)
on conflict (key) do nothing;

-- One message per company. _send = false only previews (nothing sent or marked).
create or replace function private.plan_whatsapp_digest(_send boolean default true)
returns table (company_id uuid, company text, jobs int, digest_text text, digest_text_no_links text, request_id bigint)
language plpgsql security definer set search_path = '' as $$
declare
  cfg jsonb := (select value from private.app_settings where key = 'whatsapp_plan_digest');
  c record; j record; n int; t text; tn text; ids uuid[]; batch uuid; rid bigint; loc text; pay text;
begin
  if cfg is null or not coalesce((cfg->>'enabled')::boolean, false) then return; end if;
  for c in
    select co.id, co.name, pl.whatsapp_jobs_per_day as per_day
      from public.companies co
      join lateral (select * from private.live_subscription(co.id)) s on s.id is not null
      join public.plans pl on pl.key = s.plan_key
     where coalesce(pl.whatsapp_jobs_per_day, 0) > 0 and not co.is_demo
     order by co.name
  loop
    n := 0; ids := '{}';
    t := '*New jobs from ' || c.name || '*';
    tn := t;
    for j in
      select jb.id, jb.title, jb.slug, jb.city, jb.state, jb.salary_min, jb.salary_max, jb.salary_period, jb.hide_salary, jb.post_type, jb.commission_only
        from public.jobs jb
       where jb.company_id = c.id and jb.status = 'active' and not coalesce(jb.is_demo, false)
         and not exists (select 1 from private.whatsapp_plan_posts p where p.job_id = jb.id)
       order by coalesce(jb.published_at, jb.created_at), jb.id
       limit c.per_day
    loop
      n := n + 1; ids := ids || j.id;
      loc := case when coalesce(j.city, '') ~ ',' or coalesce(j.state, '') = '' then coalesce(j.city, '') else j.city || ', ' || j.state end;
      pay := case
        when j.commission_only then 'Commission only'
        when j.hide_salary and j.post_type <> 'free' then null
        when coalesce(j.salary_min, 0) > 0 or coalesce(j.salary_max, 0) > 0 then
          '$' || trim(to_char(coalesce(j.salary_min, j.salary_max), 'FM999,999,990.##'), '.')
          || case when j.salary_max is not null and j.salary_min is not null and j.salary_max <> j.salary_min
                  then ' – $' || trim(to_char(j.salary_max, 'FM999,999,990.##'), '.') else '' end
          || case when j.salary_period is not null then ' / ' || j.salary_period::text else '' end
        else null end;
      t := t || E'\n\n*' || n || '. ' || j.title || '*'
             || case when loc <> '' then E'\n📍 ' || loc else '' end
             || case when pay is not null then E'\n💵 ' || pay else '' end
             || E'\n📩 Apply here: ' || (cfg->>'site') || '/jobs/' || j.slug;
      tn := tn || E'\n\n*' || n || '. ' || j.title || '*'
              || case when loc <> '' then E'\n📍 ' || loc else '' end
              || case when pay is not null then E'\n💵 ' || pay else '' end;
    end loop;
    continue when n = 0;
    rid := null;
    if _send then
      batch := gen_random_uuid();
      rid := net.http_post(url := cfg->>'webhook', headers := '{"Content-Type":"application/json"}'::jsonb,
               body := jsonb_build_object('digest_text', t, 'digest_text_no_links', tn, 'company', c.name, 'batch_id', batch),
               timeout_milliseconds := 30000);
      insert into private.whatsapp_plan_posts (job_id, company_id, batch_id, request_id)
        select unnest(ids), c.id, batch, rid;
    end if;
    company_id := c.id; company := c.name; jobs := n; digest_text := t; digest_text_no_links := tn; request_id := rid;
    return next;
  end loop;
end $$;
revoke all on function private.plan_whatsapp_digest(boolean) from public;

-- Admin: what went out (last 30 days).
create or replace function public.admin_whatsapp_plan_posts()
returns table (sent_at timestamptz, company text, job_title text, job_slug text, delivered boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return query
    select p.sent_at, co.name::text, jb.title::text, jb.slug::text,
           (select r.status_code between 200 and 299 from net._http_response r where r.id = p.request_id)
      from private.whatsapp_plan_posts p
      join public.jobs jb on jb.id = p.job_id
      join public.companies co on co.id = p.company_id
     where p.sent_at > now() - interval '30 days'
     order by p.sent_at desc, co.name, jb.title;
end $$;
revoke all on function public.admin_whatsapp_plan_posts() from public, anon;
grant execute on function public.admin_whatsapp_plan_posts() to authenticated;

-- Sunday–Friday 16:17 UTC (11:17 AM New York in winter, 12:17 PM in summer). Never Saturday.
select cron.schedule('plan-whatsapp-digest', '17 16 * * 0-5', $c$select count(*) from private.plan_whatsapp_digest(true)$c$);
