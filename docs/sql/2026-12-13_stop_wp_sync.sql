-- Dec 13, 2026: the old WordPress site no longer receives jobs (n8n now posts straight to job-ingest).
-- All 179 published WordPress jobs were already imported, so the 10-minute WordPress import is switched off.
select cron.unschedule('wp-sync-jobs');
-- To turn it back on:
-- select cron.schedule('wp-sync-jobs', '*/10 * * * *', $$select net.http_post(url := private.fn_url('wp-sync'), headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||private.cfg('anon_jwt')), body := '{}'::jsonb, timeout_milliseconds := 120000)$$);
