-- Dec 13, 2026 (Aron): show the employer from the contact email's domain instead of "Private employer",
-- e.g. bhirednyc.com -> "Bhired NYC". Admin edits the list in Admin -> Employer names.
create table if not exists private.employer_domains (
  domain text primary key check (domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'),
  label text not null check (length(btrim(label)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into private.employer_domains (domain, label) values ('bhirednyc.com', 'Bhired NYC') on conflict do nothing;

create or replace function private.email_domain(_email text) returns text language sql immutable set search_path = '' as $$
  select nullif(lower(btrim(split_part(coalesce(_email, ''), '@', 2))), '');
$$;
create or replace function private.employer_label_for_email(_email text) returns text language sql stable security definer set search_path = '' as $$
  select d.label from private.employer_domains d where d.domain = private.email_domain(_email);
$$;

-- Jobs the list applies to: jobs posted by the WhatsApp automation (admin's company, shown with a label, not a real company).
create or replace function private.employer_domain_jobs(_domain text) returns setof uuid language sql stable security definer set search_path = '' as $$
  select j.id from public.jobs j
    join private.job_contacts kc on kc.job_id = j.id
    join public.companies c on c.id = j.company_id
    join public.user_roles ur on ur.user_id = c.owner_id and ur.role = 'admin'
   where j.employer_label is not null and private.email_domain(kc.applications_email) = _domain;
$$;

create or replace function public.admin_employer_domains() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('domain', d.domain, 'label', d.label, 'updated_at', d.updated_at,
           'jobs_live', (select count(*) from public.jobs j where j.id in (select private.employer_domain_jobs(d.domain)) and j.status = 'active' and j.expires_at > now())) order by d.label)
         from private.employer_domains d), '[]'::jsonb);
end $$;

-- Add or rename. _old_domain = the domain being edited (null when adding). Updates the jobs already on the site.
create or replace function public.admin_save_employer_domain(_domain text, _label text, _old_domain text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare dom text; old text; lbl text := btrim(coalesce(_label, '')); n int;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  dom := lower(btrim(coalesce(_domain, '')));
  dom := regexp_replace(dom, '^(https?://)?(www\.)?', '');
  dom := regexp_replace(dom, '^.*@', '');
  dom := regexp_replace(dom, '[/?#].*$', '');
  if dom !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$' then raise exception 'Enter a domain like bhirednyc.com'; end if;
  if dom in ('gmail.com','yahoo.com','hotmail.com','outlook.com','aol.com','icloud.com','live.com','msn.com','me.com','protonmail.com','proton.me','mail.com','ymail.com') then
    raise exception 'That is a personal email provider, not an employer'; end if;
  if lbl = '' or length(lbl) > 120 then raise exception 'Enter the name to show (up to 120 characters)'; end if;
  old := nullif(lower(btrim(coalesce(_old_domain, ''))), '');
  if old is not null and old <> dom then
    if exists (select 1 from private.employer_domains where domain = dom) then raise exception 'That domain is already in the list'; end if;
    perform set_config('ja.trusted_op', 'on', true);
    update public.jobs set employer_label = 'Private employer' where id in (select private.employer_domain_jobs(old));
    delete from private.employer_domains where domain = old;
  end if;
  insert into private.employer_domains (domain, label) values (dom, lbl)
    on conflict (domain) do update set label = excluded.label, updated_at = now();
  perform set_config('ja.trusted_op', 'on', true);
  update public.jobs set employer_label = lbl where id in (select private.employer_domain_jobs(dom)) and employer_label is distinct from lbl;
  get diagnostics n = row_count;
  return jsonb_build_object('domain', dom, 'label', lbl, 'jobs_updated', n);
end $$;

create or replace function public.admin_delete_employer_domain(_domain text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare dom text := lower(btrim(coalesce(_domain, ''))); n int;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  perform set_config('ja.trusted_op', 'on', true);
  update public.jobs set employer_label = 'Private employer' where id in (select private.employer_domain_jobs(dom));
  get diagnostics n = row_count;
  delete from private.employer_domains where domain = dom;
  return jsonb_build_object('domain', dom, 'jobs_updated', n);
end $$;

revoke all on function public.admin_employer_domains() from public, anon;
revoke all on function public.admin_save_employer_domain(text, text, text) from public, anon;
revoke all on function public.admin_delete_employer_domain(text) from public, anon;
grant execute on function public.admin_employer_domains() to authenticated;
grant execute on function public.admin_save_employer_domain(text, text, text) to authenticated;
grant execute on function public.admin_delete_employer_domain(text) to authenticated;
revoke all on function private.employer_label_for_email(text) from public, anon, authenticated;
revoke all on function private.employer_domain_jobs(text) from public, anon, authenticated;

-- New WhatsApp jobs use the list.
CREATE OR REPLACE FUNCTION public.job_ingest_apply(_src jsonb, _map jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  admin_id uuid := (select ur.user_id from public.user_roles ur join auth.users u on u.id = ur.user_id where ur.role = 'admin' order by u.created_at limit 1);
  comp uuid; jid uuid; k text; src_wp int; ttl text; descr text; email text; norm text; new_slug text; now_ts timestamptz := now(); loc text;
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

  -- Repost of a job already live here (same title + same recruiter email): refresh its date, no duplicate.
  select j.id into jid
    from public.jobs j join public.companies c on c.id = j.company_id and c.owner_id = admin_id
    left join private.job_contacts kc on kc.job_id = j.id
   where j.status = 'active' and j.expires_at > now()
     and lower(regexp_replace(j.title, '\W', '', 'g')) = norm
     and coalesce(lower(kc.applications_email), '') = coalesce(email, '')
   order by j.published_at desc limit 1;
  if jid is not null then
    update public.jobs set published_at = now_ts, expires_at = now_ts + interval '60 days' where id = jid;
    insert into private.job_ingest_log (key, job_id, outcome, source) values (k, jid, 'repost', _src);
    if src_wp is not null then insert into private.wp_import_done (wp_id, job_id, wp_link) values (src_wp, jid, _src->>'link') on conflict do nothing; end if;
    return jsonb_build_object('outcome', 'repost', 'job_id', jid);
  end if;

  select c.id into comp from public.companies c where c.owner_id = admin_id;
  if comp is null then raise exception 'admin has no company'; end if;

  descr := private.job_desc_tidy(private.wp_clean_html(coalesce(_src->>'content_html', ''), ttl));
  if length(descr) < 20 then descr := private.job_desc_tidy(private.wp_clean_html(coalesce(_src->>'content_html', ''), '')); end if;

  new_slug := nullif(_src->>'slug', '');
  if new_slug is not null and exists (select 1 from public.jobs j2 where j2.slug = new_slug) then new_slug := null; end if;

  loc := nullif(btrim(split_part(regexp_replace(coalesce(_src->>'location', ''), '\s*[(|].*$', ''), ',', 1)), '');

  perform set_config('ja.trusted_op', 'on', true);
  insert into public.jobs (company_id, created_by, title, slug, description, category_slug, subcategory_slug, employment_type, work_arrangement,
                           city, state, market_slug, salary_min, salary_max, salary_period, hide_salary, post_type, status,
                           approved_at, published_at, expires_at, is_demo, employer_label)
  values (comp, admin_id, ttl, new_slug, descr, coalesce(_map->>'category_slug', 'other'), _map->>'subcategory_slug',
          coalesce(_map->>'employment_type', 'full_time')::public.employment_type, coalesce(_map->>'work_arrangement', 'on_site')::public.work_arrangement,
          left(coalesce(nullif(_map->>'city', ''), initcap(loc), 'New York'), 80), coalesce(nullif(_map->>'state', ''), 'NY'), _map->>'market_slug',
          (_map->>'salary_min')::numeric, (_map->>'salary_max')::numeric, (_map->>'salary_period')::public.salary_period,
          false, 'standard', 'active', now_ts, now_ts, now_ts + interval '60 days', false,
          coalesce(private.employer_label_for_email(email), 'Private employer'))
  returning id, slug into jid, new_slug;

  if email is not null then insert into private.job_contacts (job_id, applications_email) values (jid, email); end if;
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
end $function$;

-- Existing jobs from listed domains get their name now.
do $$ begin
  perform set_config('ja.trusted_op', 'on', true);
  update public.jobs j set employer_label = d.label
    from private.employer_domains d
   where j.id in (select private.employer_domain_jobs(d.domain)) and j.employer_label is distinct from d.label;
end $$;
