-- Applied live 2026-12-30 (migration employer_match_summary_cache).
-- Health check found 5 timeouts (8-18 s) in 24 h on employer_match_summary: it ran matching for up to 50 jobs
-- on every dashboard load. Result is now cached per user for 10 minutes in private.match_summary_cache.
-- Verified: first call ~1.3-1.7 s, repeat call ~1 ms, identical result. Function is no longer STABLE (it writes the cache).
create table if not exists private.match_summary_cache (
  user_id uuid primary key references auth.users(id) on delete cascade,
  result jsonb not null,
  computed_at timestamptz not null default now()
);
-- Function body: see live definition of public.employer_match_summary (same loop as before, plus cache read/write).
