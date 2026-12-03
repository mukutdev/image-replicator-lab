-- Audit Round 3 p.4 (Dec 4): "Who are you?" homepage popup behind a feature switch, OFF by default (replaced by the small job-alerts bar).
-- Aron can turn it back on: Admin → System → Feature switches → "Who are you? popup". Rollback: delete the row (the app then treats it as off).
insert into public.feature_switches (key, label, description, enabled, sort_order)
values ('who_popup', 'Who are you? popup', 'Ask "Who are you?" in a popup halfway down the homepage (signed-out visitors who haven''t shown their role yet). When off, a small bar offers job alerts for the kind of job the visitor opened.', false, 50)
on conflict (key) do nothing;
