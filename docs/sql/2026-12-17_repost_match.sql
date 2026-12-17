-- Dec 17 (Aron: "why some jobs aren't posting correctly"): a new WhatsApp job was taken as a "repost" of an older job
-- when only the title and recruiter email matched (Elevate Career "Store Manager" #1168 Brooklyn fish store was merged into
-- "Store Manager" #655 Monsey retail, Dec 16 and Dec 17). A repost now also needs the same job number, or (no numbers)
-- the same town or the same text. When unsure, a new job is created (better a near-duplicate than a lost job).
create or replace function private.posting_no(_html text) returns text
language sql immutable set search_path = '' as $$
  select (regexp_match(regexp_replace(coalesce(_html, ''), '<[^>]+>|&[a-z#0-9]+;|\*', ' ', 'gi'), 'job\s*(?:#|no\.?|number)\s*:?\s*(\d{2,7})', 'i'))[1]
$$;
create or replace function private.posting_text(_html text) returns text
language sql immutable set search_path = '' as $$
  select left(lower(regexp_replace(regexp_replace(coalesce(_html, ''), '<[^>]+>|&[a-z#0-9]+;', ' ', 'gi'), '\W', '', 'g')), 400)
$$;
create or replace function private.same_posting(_old_html text, _old_city text, _new_html text, _new_city text) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when private.posting_no(_old_html) is not null and private.posting_no(_new_html) is not null
      then private.posting_no(_old_html) = private.posting_no(_new_html)
    when private.posting_no(_old_html) is not null or private.posting_no(_new_html) is not null
      then private.posting_text(_old_html) = private.posting_text(_new_html)
    else lower(trim(coalesce(_old_city, ''))) = lower(trim(coalesce(_new_city, '')))
         or private.posting_text(_old_html) = private.posting_text(_new_html)
  end
$$;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.job_ingest_apply'::regproc);
  if position('same_posting' in d) = 0 then
    d := replace(d, $r$     and coalesce(lower(kc.applications_email), '') = coalesce(email, '')
   order by j.published_at desc limit 1;$r$, $r$     and coalesce(lower(kc.applications_email), '') = coalesce(email, '')
     and private.same_posting(j.description, j.city, _src->>'content_html', coalesce(nullif(_map->>'city', ''), split_part(coalesce(_src->>'location', ''), ',', 1)))
   order by j.published_at desc limit 1;$r$);
    if position('same_posting' in d) = 0 then raise exception 'job_ingest_apply repost query not found'; end if;
    execute d;
  end if;
end $$;
