-- Aron Dec 29: weekly jobs email only to people who opted in (active job alert, or profiles.weekly_email_opt_in).
-- Applied Dec 29 as migration weekly_email_opt_in_only. Recipients went from 620 to 56.
alter table public.profiles add column if not exists weekly_email_opt_in boolean not null default false;
alter table public.profiles add column if not exists weekly_email_opt_in_at timestamptz;
-- public.weekly_email_recipients(): profiles count only when weekly_email_opt_in = true (see migration for full body).
