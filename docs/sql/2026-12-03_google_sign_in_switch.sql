-- B3: feature switch for the "Continue with Google" button on Sign in / Sign up. OFF until Google is enabled in the auth settings.
-- Undo: delete from public.feature_switches where key = 'google_sign_in';
insert into public.feature_switches (key, label, description, enabled, sort_order) values
  ('google_sign_in', 'Sign in with Google', 'Show "Continue with Google" on Sign in and Sign up. Turn on only after Google is enabled in the backend auth settings (Users → Auth → Google).', false, 30)
on conflict (key) do nothing;
