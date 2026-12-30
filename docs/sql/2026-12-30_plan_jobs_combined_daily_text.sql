-- Dec 30 (Aron): a company's approved plan jobs go in ONE text (not separate posts), every morning.
-- Removed the one-by-one trigger (approval_plan_broadcast), dropped unsent single plan posts, and turned the daily plan
-- post (cron job 15, private.plan_whatsapp_digest) back on at 13:00 UTC = 8:00 AM New York (EST), Sun-Fri.
-- NOTE: when New York moves to daylight time (Mar 8, 2027) 13:00 UTC = 9:00 AM -> change the schedule to '0 12 * * 0-5'.
-- Each company: one text with up to its plan's daily limit (Agency 2, Premium 3), only jobs approved "website + groups".
-- Applied as migration "plan_jobs_combined_daily_text". Helpers plan_daily_cap / next_send_open / plan_broadcast_due stay (unused).
drop trigger if exists approval_plan_broadcast on private.approval_bot;
delete from private.whatsapp_broadcasts w using public.jobs j
 where j.id = w.job_id and j.post_type = 'plan' and w.sent_at is null and w.skipped is null;
select cron.alter_job(15, schedule := '0 13 * * 0-5', active := true);
