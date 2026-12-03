-- C35: count clicks on each referral link; "My referrals" shows clicks, applications and hires per link.
-- Clicks are counted once per browser per link per day (the browser remembers it), from any visitor.
-- Undo: drop function public.record_referral_click(text); re-create my_referral_links without clicks/hires; alter table public.referral_links drop column clicks.
alter table public.referral_links add column if not exists clicks integer not null default 0;

create or replace function public.record_referral_click(_code text) returns void
language sql security definer set search_path to 'public' as $$
  update public.referral_links l set clicks = l.clicks + 1
   where l.code = upper(left(coalesce(_code, ''), 20)) and private.job_is_open(l.job_id)
$$;
revoke all on function public.record_referral_click(text) from public;
grant execute on function public.record_referral_click(text) to anon, authenticated;

drop function if exists public.my_referral_links();
create function public.my_referral_links()
 returns table(job_id uuid, job_title text, job_slug text, code text, referral_bonus numeric, job_open boolean, referrals bigint, created_at timestamptz, clicks integer, hires bigint)
 language sql stable security definer set search_path to 'public' as $function$
  select j.id, j.title, j.slug, l.code, j.referral_bonus, private.job_is_open(j.id),
         (select count(*) from public.applications a where a.referral_link_id = l.id), l.created_at, l.clicks,
         (select count(*) from public.applications a where a.referral_link_id = l.id and a.status = 'hired')
    from public.referral_links l join public.jobs j on j.id = l.job_id
   where l.referrer_id = auth.uid()
   order by l.created_at desc
   limit 500
$function$;
revoke all on function public.my_referral_links() from public, anon;
grant execute on function public.my_referral_links() to authenticated;
