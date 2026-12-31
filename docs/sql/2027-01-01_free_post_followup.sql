-- Jan 1, 2027 — Aron: "Free posts … get a follow up email 24 hours [later] with an option to get blasted on the WhatsApp network". NOT APPLIED.
-- Needs notify v37 (docs/edge/notify/index.ts, case "free_post_followup") deployed first.
-- One email per free job, 24–72 h after it went live, only while it is still a live, unpaid free post.
-- Skips: companies on a monthly plan, the admin's own (imported) jobs, sample jobs, closed/expired/paid jobs, and the
-- offer being switched off (price 0). Sends only when WhatsApp posting is open (not Shabbat/Yom Tov, 8 AM–9 PM New York).
-- The button opens the same free-post offer (Blast $59 / Blast + Featured $99 from price_settings) on Employer → Jobs.

-- Allow the new email kind (enqueue_notification swallows errors, so without this nothing would queue).
alter table public.notification_queue drop constraint if exists notification_queue_kind_check;
alter table public.notification_queue add constraint notification_queue_kind_check check (kind = any (array[
  'application_created', 'application_status', 'job_submitted', 'job_approved', 'job_rejected', 'payment_receipt', 'alert_confirm',
  'job_alert', 'job_alert_digest', 'job_invite', 'new_message', 'test', 'applicants_waiting', 'job_closed_update', 'prescreen_invite',
  'prescreen_completed', 'credits_low', 'plan_payment_failed', 'free_post_followup']));

create or replace function private.queue_free_post_followups()
returns integer language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0;
begin
  if not private.whatsapp_send_open(now()) then return 0; end if;
  if coalesce((select max(cents) from public.price_settings where key in ('offer_free_blast', 'offer_free_blast_featured')), 0) < 100 then return 0; end if;
  for r in
    select j.id from public.jobs j join public.companies c on c.id = j.company_id
     where j.post_type = 'free' and j.paid_at is null and j.status = 'active' and j.expires_at > now() and not j.is_demo and not c.is_demo
       and coalesce(j.published_at, j.created_at) between now() - interval '72 hours' and now() - interval '24 hours'
       and not private.has_role(c.owner_id, 'admin')
       and not exists (select 1 from private.live_subscription(c.id) s where s.id is not null)
       and not exists (select 1 from public.notification_queue q where q.kind = 'free_post_followup' and q.ref_id = j.id)
     order by coalesce(j.published_at, j.created_at)
     limit 20
  loop
    perform private.enqueue_notification('free_post_followup', r.id, '{}'::jsonb);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.queue_free_post_followups() from public, anon, authenticated;

-- Hourly at :23 (spread from the other jobs).
select cron.schedule('free-post-followup', '23 * * * *', $$ select private.queue_free_post_followups() $$);
