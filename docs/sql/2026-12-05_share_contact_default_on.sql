-- Aron Dec 5: "Share my phone and email" ON by default for NEW job seeker profiles.
-- Existing profiles keep what they have (some chose OFF; we can't tell who never chose).
-- Rollback: alter table public.candidate_profiles alter column share_contact set default false;
alter table public.candidate_profiles alter column share_contact set default true;
