-- B10: chat assistant for visitors and job seekers.
-- Feature switch chat_assistant (OFF by default), usage log for limits (20 messages per visitor per day, 1,500 a day site-wide),
-- and a small live-job search for suggestions. Used only by the site-assistant edge function (service role).
-- Undo: delete from public.feature_switches where key = 'chat_assistant'; drop function public.assistant_job_search(text, int); drop table public.assistant_usage;
insert into public.feature_switches (key, label, description, enabled, sort_order) values
  ('chat_assistant', 'Chat assistant', 'Show the "Ask JobsAnytime" chat on public pages. It answers questions about the site and suggests live jobs (limit 20 messages per visitor a day).', false, 40)
on conflict (key) do nothing;

create table if not exists public.assistant_usage (
  id bigint generated always as identity primary key,
  visitor_hash text not null,
  user_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists assistant_usage_visitor_idx on public.assistant_usage (visitor_hash, created_at);
create index if not exists assistant_usage_created_idx on public.assistant_usage (created_at);
alter table public.assistant_usage enable row level security;
-- no policies: service role only

-- Live, non-sample jobs matching any of the given keywords (OR), best match first, then Featured, then newest.
create or replace function public.assistant_job_search(_q text, _limit int default 5) returns table(title text, slug text, city text, state text, featured boolean)
language sql stable security definer set search_path to 'public' as $$
  select j.title, j.slug, j.city, j.state, j.post_type = 'featured'
    from public.jobs j
   where j.status = 'active' and not j.is_demo and (j.expires_at is null or j.expires_at > now())
     and j.search @@ websearch_to_tsquery('english', regexp_replace(trim(left(coalesce(_q, ''), 120)), '\s+', ' or ', 'g'))
   order by ts_rank(j.search, websearch_to_tsquery('english', regexp_replace(trim(left(coalesce(_q, ''), 120)), '\s+', ' or ', 'g'))) desc,
            (j.post_type = 'featured') desc, j.published_at desc nulls last
   limit least(greatest(coalesce(_limit, 5), 1), 8)
$$;
revoke all on function public.assistant_job_search(text, int) from public, anon, authenticated;
grant execute on function public.assistant_job_search(text, int) to service_role;
