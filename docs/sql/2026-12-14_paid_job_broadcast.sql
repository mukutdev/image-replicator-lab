-- Paid jobs to the WhatsApp groups (owed from C29 "Every paid job featured in our WhatsApp network", B1b Bombard,
-- C27 upgraded free posts; launch runbook Step 7 item 9). Free, part of paid scope.
-- Blast (standard) and Advanced (featured) jobs posted on the website: 1 round when the job goes live.
-- Bombard (payments.product = 'bomb'): 3 rounds (live, +2 days, +4 days). Free post upgraded to Blast/Advanced: 1 round.
-- Sent through the same n8n "Auto Post to multiple groups" webhook as WhatsApp-sourced jobs (same groups, format, waits).
-- Never on Shabbos: only Sun–Thu 8 AM–9 PM and Fri 8 AM–1 PM New York time; otherwise waits. Max 2 jobs per 15 minutes.
-- WhatsApp-sourced / imported jobs (admin-owned company, e.g. JobsAnytime) are skipped: n8n already broadcasts those.
-- Off switch: private.app_settings whatsapp_broadcast.enabled = false. Log: Admin -> Subscriptions.
create table if not exists private.whatsapp_broadcasts (
  id bigserial primary key,
  job_id uuid not null references public.jobs(id) on delete cascade,
  round int not null,
  due_at timestamptz not null default now(),
  sent_at timestamptz,
  skipped text,
  request_id bigint,
  created_at timestamptz not null default now(),
  unique (job_id, round)
);

insert into private.app_settings(key, value)
values ('whatsapp_broadcast', '{"webhook":"https://n8n-sbdn.srv1765080.hstgr.cloud/webhook/job-published","site":"https://jobsanytime.net","enabled":true}'::jsonb)
on conflict (key) do nothing;

create or replace function private.is_bomb_job(_job uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.payments p where p.job_id = _job and p.product = 'bomb' and p.status = 'paid');
$$;

-- Queue the job's rounds (idempotent). Only live, paid, real employer jobs.
create or replace function private.queue_job_broadcast(_job uuid) returns void language plpgsql security definer set search_path = '' as $$
declare j record;
begin
  select jb.id, jb.status, jb.post_type, jb.is_demo, co.owner_id into j
    from public.jobs jb join public.companies co on co.id = jb.company_id where jb.id = _job;
  if j.id is null or j.status <> 'active' or j.post_type not in ('standard', 'featured') or coalesce(j.is_demo, false) then return; end if;
  if exists (select 1 from public.user_roles r where r.user_id = j.owner_id and r.role = 'admin') then return; end if;
  insert into private.whatsapp_broadcasts (job_id, round, due_at) values (_job, 1, now()) on conflict do nothing;
  if private.is_bomb_job(_job) then
    insert into private.whatsapp_broadcasts (job_id, round, due_at)
    values (_job, 2, now() + interval '2 days'), (_job, 3, now() + interval '4 days') on conflict do nothing;
  end if;
end $$;

create or replace function private.tg_jobs_broadcast() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and new.post_type in ('standard', 'featured')
     and (tg_op = 'INSERT' or old.status is distinct from 'active' or old.post_type is distinct from new.post_type) then
    perform private.queue_job_broadcast(new.id);
  end if;
  return new;
end $$;
drop trigger if exists jobs_whatsapp_broadcast on public.jobs;
create trigger jobs_whatsapp_broadcast after insert or update of status, post_type on public.jobs
  for each row execute function private.tg_jobs_broadcast();

-- Sender (cron every 15 min).
create or replace function private.run_job_broadcasts(_limit int default 2) returns int language plpgsql security definer set search_path = '' as $$
declare
  cfg jsonb := (select value from private.app_settings where key = 'whatsapp_broadcast');
  ny timestamp := now() at time zone 'America/New_York';
  dow int := extract(dow from ny); hr numeric := extract(hour from ny) + extract(minute from ny) / 60.0;
  b record; n int := 0; loc text; pay text; ex text; rid bigint;
begin
  if cfg is null or not coalesce((cfg->>'enabled')::boolean, false) then return 0; end if;
  -- Sun(0)–Thu(4) 8:00–21:00, Fri(5) 8:00–13:00; never Saturday.
  if not ((dow between 0 and 4 and hr >= 8 and hr < 21) or (dow = 5 and hr >= 8 and hr < 13)) then return 0; end if;
  for b in
    select wb.id, wb.job_id, wb.round, jb.title, jb.slug, jb.city, jb.state, jb.status, jb.description, jb.employment_type,
           jb.salary_min, jb.salary_max, jb.salary_period, jb.hide_salary, jb.post_type, jb.commission_only,
           coalesce(nullif(jb.employer_label, ''), co.name) as company
      from private.whatsapp_broadcasts wb
      join public.jobs jb on jb.id = wb.job_id
      join public.companies co on co.id = jb.company_id
     where wb.sent_at is null and wb.skipped is null and wb.due_at <= now()
     order by wb.due_at, wb.id
     limit greatest(_limit, 0) for update of wb skip locked
  loop
    if b.status <> 'active' then
      update private.whatsapp_broadcasts set skipped = 'job not live' where id = b.id;
      continue;
    end if;
    if b.round = 1 and private.is_bomb_job(b.job_id) then perform private.queue_job_broadcast(b.job_id); end if;
    loc := case when coalesce(b.city, '') ~ ',' or coalesce(b.state, '') = '' then coalesce(b.city, '') else b.city || ', ' || b.state end;
    pay := case
      when b.commission_only then 'Commission only'
      when b.hide_salary and b.post_type <> 'free' then null
      when coalesce(b.salary_min, 0) > 0 or coalesce(b.salary_max, 0) > 0 then
        '$' || trim(to_char(coalesce(b.salary_min, b.salary_max), 'FM999,999,990.##'), '.')
        || case when b.salary_max is not null and b.salary_min is not null and b.salary_max <> b.salary_min
                then ' – $' || trim(to_char(b.salary_max, 'FM999,999,990.##'), '.') else '' end
        || case when b.salary_period is not null then ' / ' || b.salary_period::text else '' end
      else null end;
    ex := trim(regexp_replace(regexp_replace(regexp_replace(coalesce(b.description, ''), '<(br|/p|/li)[^>]*>', ' ', 'gi'), '<[^>]+>', '', 'g'), '\s+', ' ', 'g'));
    ex := replace(replace(replace(replace(ex, '&amp;', '&'), '&nbsp;', ' '), '&lt;', '<'), '&gt;', '>');
    if length(ex) > 300 then ex := regexp_replace(left(ex, 300), '\s+\S*$', '') || '…'; end if;
    rid := net.http_post(url := cfg->>'webhook', headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('title', b.title, 'link', (cfg->>'site') || '/jobs/' || b.slug, 'company', b.company,
                                 'salary', coalesce(pay, ''), 'location', loc,
                                 'job_type', case b.employment_type::text when 'full_time' then 'Full-time' when 'part_time' then 'Part-time'
                                   when 'temporary' then 'Temporary' when 'contract' then 'Contract' when 'internship' then 'Internship' else '' end,
                                 'excerpt', ex, 'source', 'website', 'round', b.round),
      timeout_milliseconds := 30000);
    update private.whatsapp_broadcasts set sent_at = now(), request_id = rid where id = b.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.run_job_broadcasts(int) from public;

create or replace function public.admin_whatsapp_broadcasts()
returns table (created_at timestamptz, due_at timestamptz, sent_at timestamptz, skipped text, round int, company text, job_title text, job_slug text, delivered boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return query
    select wb.created_at, wb.due_at, wb.sent_at, wb.skipped, wb.round, coalesce(nullif(jb.employer_label, ''), co.name)::text, jb.title::text, jb.slug::text,
           (select r.status_code between 200 and 299 from net._http_response r where r.id = wb.request_id)
      from private.whatsapp_broadcasts wb
      join public.jobs jb on jb.id = wb.job_id
      join public.companies co on co.id = jb.company_id
     where wb.created_at > now() - interval '30 days'
     order by coalesce(wb.sent_at, wb.due_at) desc;
end $$;
revoke all on function public.admin_whatsapp_broadcasts() from public, anon;
grant execute on function public.admin_whatsapp_broadcasts() to authenticated;

select cron.schedule('job-broadcasts', '*/15 * * * *', $c$select private.run_job_broadcasts(2)$c$);
