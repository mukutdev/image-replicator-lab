-- Dec 24: recruiter accounts by email domain (Aron). A domain can be linked to a company account; WhatsApp jobs whose
-- apply email is on that domain are created in that account (not the JobsAnytime account), with no "employer label".
alter table private.employer_domains add column if not exists company_id uuid references public.companies(id) on delete set null;

create or replace function private.company_for_email(_email text)
returns uuid language sql stable security definer set search_path = '' as $$
  select d.company_id from private.employer_domains d
    join public.companies c on c.id = d.company_id and not coalesce(c.is_demo, false)
   where _email is not null and d.domain = lower(split_part(btrim(_email), '@', 2))
$$;
revoke all on function private.company_for_email(text) from public;

insert into private.employer_domains (domain, label, company_id) values
  ('bhirednyc.com', 'Bhired NYC', 'ace49ee8-b3f5-45d5-b0e9-003f2a9bef55'),
  ('bhphoto.com', 'B&H Photo', '35c031be-1e47-4ebb-acae-8f1083d758f6'),
  ('maiplacement.com', 'Mai Placement', '8ba3880e-7bba-4e5a-9fa7-6929326cfef1')
on conflict (domain) do update set company_id = excluded.company_id, updated_at = now();

CREATE OR REPLACE FUNCTION public.job_ingest_apply(_src jsonb, _map jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  admin_id uuid := (select ur.user_id from public.user_roles ur join auth.users u on u.id = ur.user_id where ur.role = 'admin' order by u.created_at limit 1);
  comp uuid; target uuid; jid uuid; k text; src_wp int; ttl text; descr text; email text; norm text; new_slug text; now_ts timestamptz := now(); loc text;
begin
  src_wp := nullif(_src->>'wp_id', '')::int;
  k := case when src_wp is not null then 'wp:' || src_wp
            when nullif(_src->>'message_id', '') is not null then 'wa:' || (_src->>'message_id') || ':' || coalesce(_src->>'index', '0') || ':' || md5(coalesce(_src->>'title', ''))
            else null end;
  if k is null then raise exception 'missing source id'; end if;

  -- Already handled (same WhatsApp job sent twice, or already copied from WordPress)
  select l.job_id into jid from private.job_ingest_log l where l.key = k;
  if found then return jsonb_build_object('outcome', 'duplicate', 'job_id', jid); end if;
  if src_wp is not null then
    select d.job_id into jid from private.wp_import_done d where d.wp_id = src_wp;
    if jid is not null then
      insert into private.job_ingest_log (key, job_id, outcome, source) values (k, jid, 'duplicate', _src);
      return jsonb_build_object('outcome', 'duplicate', 'job_id', jid);
    end if;
  end if;

  ttl := left(btrim(private.wp_decode(coalesce(_src->>'title', ''))), 200);
  if ttl = '' then raise exception 'missing title'; end if;
  email := lower(nullif(btrim(_src->>'recruiter_email'), ''));
  if email is not null and email !~* '^[a-z0-9._%+''-]+@[a-z0-9.-]+\.[a-z]{2,}$' then email := null; end if;
  norm := lower(regexp_replace(ttl, '\W', '', 'g'));
  -- Dec 24: recruiters with their own account (domain linked in private.employer_domains.company_id) get their WhatsApp jobs in that account.
  target := private.company_for_email(email);

  -- Repost of a job already live here (same title + same recruiter email): refresh its date, no duplicate.
  select j.id into jid
    from public.jobs j join public.companies c on c.id = j.company_id and (c.owner_id = admin_id or c.id = target)
    left join private.job_contacts kc on kc.job_id = j.id
   where j.status = 'active' and j.expires_at > now()
     and lower(regexp_replace(j.title, '\W', '', 'g')) = norm
     and coalesce(lower(kc.applications_email), '') = coalesce(email, '')
     and private.same_posting(j.description, j.city, _src->>'content_html', coalesce(nullif(_map->>'city', ''), split_part(coalesce(_src->>'location', ''), ',', 1)))
   order by j.published_at desc limit 1;
  if jid is not null then
    update public.jobs set published_at = now_ts, expires_at = now_ts + interval '60 days' where id = jid;
    insert into private.job_ingest_log (key, job_id, outcome, source) values (k, jid, 'repost', _src);
    if src_wp is not null then insert into private.wp_import_done (wp_id, job_id, wp_link) values (src_wp, jid, _src->>'link') on conflict do nothing; end if;
    return jsonb_build_object('outcome', 'repost', 'job_id', jid);
  end if;

  select c.id into comp from public.companies c where c.owner_id = admin_id;
  if comp is null then raise exception 'admin has no company'; end if;
  comp := coalesce(target, comp);

  descr := private.job_desc_tidy(private.wp_clean_html(coalesce(_src->>'content_html', ''), ttl));
  if length(descr) < 20 then descr := private.job_desc_tidy(private.wp_clean_html(coalesce(_src->>'content_html', ''), '')); end if;

  new_slug := nullif(_src->>'slug', '');
  if new_slug is not null and exists (select 1 from public.jobs j2 where j2.slug = new_slug) then new_slug := null; end if;

  loc := nullif(btrim(split_part(regexp_replace(coalesce(_src->>'location', ''), '\s*[(|].*$', ''), ',', 1)), '');

  perform set_config('ja.trusted_op', 'on', true);
  insert into public.jobs (company_id, created_by, title, slug, description, category_slug, subcategory_slug, employment_type, work_arrangement,
                           city, state, market_slug, salary_min, salary_max, salary_period, hide_salary, post_type, status,
                           approved_at, published_at, expires_at, is_demo, employer_label, experience_level)
  values (comp, admin_id, ttl, new_slug, descr, coalesce(_map->>'category_slug', 'other'), _map->>'subcategory_slug',
          coalesce(_map->>'employment_type', 'full_time')::public.employment_type, coalesce(_map->>'work_arrangement', 'on_site')::public.work_arrangement,
          left(coalesce(nullif(_map->>'city', ''), initcap(loc), 'New York'), 80), coalesce(nullif(_map->>'state', ''), 'NY'), _map->>'market_slug',
          (_map->>'salary_min')::numeric, (_map->>'salary_max')::numeric, (_map->>'salary_period')::public.salary_period,
          false, 'standard', 'active', now_ts, now_ts, now_ts + interval '60 days', false,
          case when target is null then coalesce(private.employer_label_for_email(email), 'Private employer') end,
          coalesce(nullif(_map->>'experience_level', ''), 'any'))
  returning id, slug into jid, new_slug;

  if email is not null then insert into private.job_contacts (job_id, applications_email) values (jid, email); end if;
  if target is not null then
    -- It already went out in the WhatsApp groups: never re-post it from the recruiter's account (broadcast or plan digest).
    update private.whatsapp_broadcasts set skipped = 'imported from WhatsApp' where job_id = jid and sent_at is null and skipped is null;
    insert into private.whatsapp_plan_posts (job_id, company_id, batch_id) values (jid, target, gen_random_uuid()) on conflict do nothing;
  end if;
  insert into private.job_ingest_log (key, job_id, outcome, source) values (k, jid, 'created', _src);
  if src_wp is not null then
    insert into private.wp_import_raw (wp_id, data) values (src_wp, jsonb_build_object('id', src_wp, 'slug', _src->>'slug', 'link', _src->>'link', 'title', _src->>'title',
      'content', _src->>'content_html', 'date_gmt', to_char(now_ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS'),
      'meta', jsonb_build_object('company_name', _src->>'company', 'location', _src->>'location', 'salary', _src->>'salary', 'job_type', _src->>'job_type', 'recruiter_email', _src->>'recruiter_email'),
      'via', 'job-ingest'))
    on conflict (wp_id) do nothing;
    insert into private.wp_import_done (wp_id, job_id, wp_link) values (src_wp, jid, _src->>'link') on conflict do nothing;
  end if;
  return jsonb_build_object('outcome', 'created', 'job_id', jid, 'slug', new_slug);
end $function$
;
