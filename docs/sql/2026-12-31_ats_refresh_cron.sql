-- Item 2 (RecruiterFlow auto-link), step 2 — NOT APPLIED. Apply only after:
--   1) docs/sql/2026-12-31_ats_auto_link.sql is applied, and
--   2) ats-sync v14 (docs/edge/ats-sync/index.ts) is deployed.
-- Every 30 minutes (7 and 37 past): read the Recruiterflow job list slowly, store it, auto-link.
-- The token lives only in private.app_config (created by the auto-link migration); never printed.
select cron.schedule('ats-refresh-jobs', '7,37 * * * *', $$
  select net.http_post(
    url := private.fn_url('ats-sync'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || private.cfg('anon_jwt')),
    body := jsonb_build_object('action', 'refresh_jobs', 'token', private.cfg('ats_cron_token')),
    timeout_milliseconds := 140000)
$$);

-- First run by hand (same call), then check:
--   select id, status_code, left(content, 600) from net._http_response order by id desc limit 1;
--   select state, count(*) from private.ats_link_state group by 1;
--   select link_source, count(*) from public.ats_job_links group by 1;
