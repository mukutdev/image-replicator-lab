-- Dec 18 one-off (applied as migration email_restored_recipients): people who asked for a sign-in/sign-up code
-- during the Brevo outage (Dec 17 14:30 UTC – Dec 18 02:15 UTC) and had not signed in since. Service role only.
-- Used by brevo-check v10 {"email_restored":"send"} → 34 "You can sign in to JobsAnytime now" emails, all via Zoho.
create or replace function public.email_restored_recipients()
returns table (email text, full_name text)
language sql stable security definer set search_path = public, auth as $$
  select u.email::text, nullif(trim(p.full_name), '')
  from auth.users u left join public.profiles p on p.id = u.id
  where u.email is not null and u.deleted_at is null and coalesce(u.is_anonymous, false) = false
    and (greatest(u.confirmation_sent_at, u.recovery_sent_at, u.email_change_sent_at, u.reauthentication_sent_at)
           between timestamptz '2026-12-17 14:30+00' and timestamptz '2026-12-18 02:15+00'
         or u.created_at between timestamptz '2026-12-17 14:30+00' and timestamptz '2026-12-18 02:15+00')
    and (u.last_sign_in_at is null or u.last_sign_in_at < timestamptz '2026-12-18 02:15+00')
  order by u.created_at;
$$;
revoke all on function public.email_restored_recipients() from public, anon, authenticated;
grant execute on function public.email_restored_recipients() to service_role;
