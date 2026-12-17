-- Dec 17 (Aron: "they don't have the beginner option"): WhatsApp-imported jobs get the experience level the AI reads
-- from the post (job-ingest v12 sends _map.experience_level: any|entry|mid|senior). New jobs only; default 'any'.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.job_ingest_apply'::regproc);
  if position('experience_level' in d) = 0 then
    d := replace(d, 'approved_at, published_at, expires_at, is_demo, employer_label)', 'approved_at, published_at, expires_at, is_demo, employer_label, experience_level)');
    d := replace(d, 'coalesce(private.employer_label_for_email(email), ''Private employer''))
  returning id, slug into jid, new_slug;', 'coalesce(private.employer_label_for_email(email), ''Private employer''),
          coalesce(nullif(_map->>''experience_level'', ''''), ''any''))
  returning id, slug into jid, new_slug;');
    if position('experience_level)' in d) = 0 or position('_map->>''experience_level''' in d) = 0 then raise exception 'job_ingest_apply: insert not patched'; end if;
    execute d;
  end if;
end $$;
