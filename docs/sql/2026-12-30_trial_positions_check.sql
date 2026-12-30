-- Applied live 2026-12-30 (migration trial_positions_allow_current_choices). QA found every recruiter-trial start failed:
-- the question offers 1-5/6-10/11-25/26-50/50+ but the column check only allowed the old 1-30..200+ ranges.
alter table public.companies drop constraint companies_trial_positions_check;
alter table public.companies add constraint companies_trial_positions_check check (trial_positions is null or trial_positions = any (array['1-5','6-10','11-25','26-50','50+','1-30','31-60','61-100','101-200','200+']));
-- Verified: all five current answers start a trial (tested inside a rolled-back transaction).
