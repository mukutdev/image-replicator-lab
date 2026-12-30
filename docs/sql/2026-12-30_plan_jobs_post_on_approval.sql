-- Dec 30 (Aron, free fix): approved plan jobs (Agency / Premium / Monthly companies: Bhired, B&H, Mai) waited for the
-- daily plan post, which has been paused since Dec 28, while the approval bot told Aron "will be posted to the WhatsApp
-- groups". Now an approval "website + groups" on a plan job queues it in private.whatsapp_broadcasts by itself:
--   * at most the plan's whatsapp_jobs_per_day per company per New York day (Agency 2, Premium 3; Monthly = no limit),
--   * at least 90 minutes after any other group post, counted at the time it really goes out (a post due at night goes
--     out when sending opens at 8 AM),
--   * only in sending hours (private.whatsapp_send_open: no Shabbat / Yom Tov, 8 AM-9 PM NY, Friday until 1 PM).
-- The sender (cron job-broadcasts, every 15 min) is unchanged. The daily plan post (cron 15) stays paused and does not
-- double-post: it skips jobs already in whatsapp_broadcasts.
-- Applied as migrations plan_jobs_post_on_approval, plan_jobs_post_on_approval_trigger, plan_broadcast_due_real_send_time.
-- Tested in a rolled-back transaction: 3 Mai approvals -> 9:30 AM, 11:00 AM (after Bhired's 8:00 AM post), next day 8:00 AM.
-- Rollback: drop trigger approval_plan_broadcast on private.approval_bot.

create or replace function private.plan_daily_cap(_company uuid)
returns integer language sql stable security definer set search_path to ''
as $$
  select p.whatsapp_jobs_per_day from private.live_subscription(_company) s join public.plans p on p.key = s.plan_key where s.id is not null limit 1
$$;

create or replace function private.next_send_open(_t timestamptz)
returns timestamptz language plpgsql stable security definer set search_path to ''
as $$
declare t timestamptz := _t; i int := 0;
begin
  while not private.whatsapp_send_open(t) and i < 700 loop
    t := date_trunc('hour', t) + (floor(extract(minute from t) / 15) + 1) * interval '15 minutes';
    i := i + 1;
  end loop;
  return t;
end $$;

create or replace function private.plan_broadcast_due(_job uuid)
returns timestamptz language plpgsql stable security definer set search_path to ''
as $$
declare comp uuid; cap int; t timestamptz; last_t timestamptz; used int; i int := 0;
begin
  select company_id into comp from public.jobs where id = _job;
  cap := private.plan_daily_cap(comp);
  t := now();
  loop
    i := i + 1;
    exit when i > 60;
    t := private.next_send_open(t);
    select max(e) into last_t from (
      select case when w.sent_at is not null then w.sent_at else private.next_send_open(w.due_at) end e
        from private.whatsapp_broadcasts w
       where w.skipped is null and w.job_id <> _job
         and (w.sent_at is null or w.sent_at > t - interval '90 minutes')
    ) x where e > t - interval '90 minutes' and e <= t + interval '90 minutes';
    if last_t is not null and t < last_t + interval '90 minutes' then
      t := last_t + interval '90 minutes';
      continue;
    end if;
    if cap is not null then
      select count(*) into used from private.whatsapp_broadcasts w join public.jobs jj on jj.id = w.job_id
       where jj.company_id = comp and w.skipped is null and jj.id <> _job
         and (coalesce(w.sent_at, private.next_send_open(w.due_at)) at time zone 'America/New_York')::date = (t at time zone 'America/New_York')::date;
      if used >= cap then
        t := (((t at time zone 'America/New_York')::date + 1)::timestamp + time '08:00') at time zone 'America/New_York';
        continue;
      end if;
    end if;
    return t;
  end loop;
  return t;
end $$;

create or replace function private.tg_approval_plan_broadcast()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  if new.outcome = 'approved: website + groups' and old.outcome is distinct from new.outcome
     and exists (select 1 from public.jobs j where j.id = new.job_id and j.post_type = 'plan' and j.status = 'active' and not coalesce(j.is_demo, false))
     and not exists (select 1 from private.whatsapp_broadcasts w where w.job_id = new.job_id) then
    insert into private.whatsapp_broadcasts (job_id, round, due_at)
    values (new.job_id, 1, private.plan_broadcast_due(new.job_id)) on conflict do nothing;
  end if;
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists approval_plan_broadcast on private.approval_bot;
create trigger approval_plan_broadcast after update of outcome on private.approval_bot
  for each row execute function private.tg_approval_plan_broadcast();
