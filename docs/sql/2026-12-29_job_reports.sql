-- Report a listing (Admin → Reports). Applied as migration "job_reports" on 2026-12-29.
-- New private table + 3 RPCs + one new item in admin_attention. Nothing existing is removed.

create table if not exists private.job_reports (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  reporter_email text,
  reason text not null check (reason in ('scam', 'wrong_info', 'filled', 'offensive', 'duplicate', 'other')),
  details text check (char_length(details) <= 1000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution text check (resolution in ('dismissed', 'job_closed'))
);
create index if not exists job_reports_open_idx on private.job_reports (job_id) where resolved_at is null;
create index if not exists job_reports_created_idx on private.job_reports (created_at desc);

-- Anyone (signed in or not) can report a live job. Same person + same job while open = one report.
create or replace function public.report_job(_job_id uuid, _reason text, _details text default null, _email text default null)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare uid uuid := auth.uid(); em text; d text; recent int;
begin
  if _reason is null or _reason not in ('scam', 'wrong_info', 'filled', 'offensive', 'duplicate', 'other') then
    raise exception 'Please choose a reason.';
  end if;
  if not exists (select 1 from public.jobs j where j.id = _job_id and j.status = 'active') then
    raise exception 'This job is no longer live.';
  end if;
  d := nullif(btrim(left(coalesce(_details, ''), 1000)), '');
  if uid is not null then
    select lower(p.email) into em from public.profiles p where p.id = uid;
  else
    em := nullif(lower(btrim(coalesce(_email, ''))), '');
    if em is not null and em !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please check the email address.'; end if;
  end if;
  -- Already reported by this person and still open: say thanks, don't add a second row.
  if exists (select 1 from private.job_reports r where r.job_id = _job_id and r.resolved_at is null
              and ((uid is not null and r.reporter_id = uid) or (uid is null and em is not null and r.reporter_email = em))) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  -- Spam guard: at most 10 reports a day from one account, and 30 a day on one job.
  if uid is not null then
    select count(*) into recent from private.job_reports r where r.reporter_id = uid and r.created_at > now() - interval '1 day';
    if recent >= 10 then raise exception 'You''ve sent a lot of reports today. Please try again tomorrow.'; end if;
  end if;
  select count(*) into recent from private.job_reports r where r.job_id = _job_id and r.created_at > now() - interval '1 day';
  if recent >= 30 then return jsonb_build_object('ok', true, 'duplicate', true); end if;
  insert into private.job_reports (job_id, reporter_id, reporter_email, reason, details) values (_job_id, uid, em, _reason, d);
  return jsonb_build_object('ok', true, 'duplicate', false);
end $$;

create or replace function public.admin_job_reports(_status text default 'open')
returns table (id uuid, job_id uuid, job_title text, job_slug text, job_status text, company_name text,
               reason text, details text, reporter_email text, created_at timestamptz,
               resolved_at timestamptz, resolution text, open_on_job bigint)
language plpgsql stable security definer set search_path to ''
as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return query
  select r.id, r.job_id, j.title, j.slug, j.status::text, co.name, r.reason, r.details, r.reporter_email, r.created_at,
         r.resolved_at, r.resolution,
         (select count(*) from private.job_reports x where x.job_id = r.job_id and x.resolved_at is null)
    from private.job_reports r
    join public.jobs j on j.id = r.job_id
    left join public.companies co on co.id = j.company_id
   where coalesce(_status, 'open') = 'all'
      or (coalesce(_status, 'open') = 'open' and r.resolved_at is null)
      or (_status = 'resolved' and r.resolved_at is not null)
   order by r.created_at desc
   limit 500;
end $$;

-- dismiss = keep the job live; close_job = close the job. Either way every open report on that job is resolved.
create or replace function public.admin_resolve_job_report(_report_id uuid, _action text, _note text default null)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare jid uuid; n int;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if _action not in ('dismiss', 'close_job') then raise exception 'Unknown action'; end if;
  select r.job_id into jid from private.job_reports r where r.id = _report_id;
  if jid is null then raise exception 'Report not found'; end if;
  if _action = 'close_job' then
    update public.jobs set status = 'closed' where id = jid and status <> 'closed';
    insert into public.audit_log (actor_id, action, target_type, target_id, details)
    values (auth.uid(), 'job.closed_by_admin', 'job', jid, jsonb_build_object('reason', coalesce(nullif(btrim(_note), ''), 'Reported listing')));
  end if;
  update private.job_reports set resolved_at = now(), resolved_by = auth.uid(),
         resolution = case when _action = 'close_job' then 'job_closed' else 'dismissed' end
   where job_id = jid and resolved_at is null;
  get diagnostics n = row_count;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), case when _action = 'close_job' then 'job_report.closed_job' else 'job_report.dismissed' end, 'job', jid, jsonb_build_object('reports', n));
  return jsonb_build_object('ok', true, 'resolved', n);
end $$;

revoke all on function public.report_job(uuid, text, text, text) from public;
grant execute on function public.report_job(uuid, text, text, text) to anon, authenticated;
revoke all on function public.admin_job_reports(text) from public, anon;
grant execute on function public.admin_job_reports(text) to authenticated;
revoke all on function public.admin_resolve_job_report(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_job_report(uuid, text, text) to authenticated;

-- admin_attention: same as before plus 'job_reports' (high).
create or replace function public.admin_attention()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare r jsonb;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  with items as (
    select 'jobs_pending' key, 'Jobs waiting for approval' label, 'high' severity, count(*) n, min(updated_at) oldest
      from public.jobs where status = 'pending_approval' and not is_demo
    union all
    select 'flagged_messages', 'Flagged messages to review', 'high', count(*), min(m.created_at)
      from public.messages m where m.flagged
       and not exists (select 1 from private.admin_dismissals d where d.kind = 'flagged_message' and d.ref_id = m.id)
    union all
    select 'job_reports', 'Reported jobs to review', 'high', count(distinct jr.job_id), min(jr.created_at)
      from private.job_reports jr where jr.resolved_at is null
    union all
    select 'stuck_payments', 'Paid, but the job was not updated', 'high', count(*), min(p.paid_at)
      from public.payments p join public.jobs j on j.id = p.job_id
     where p.status = 'paid' and j.paid_at is null
       and not exists (select 1 from private.admin_dismissals d where d.kind = 'stuck_payment' and d.ref_id = p.id)
    union all
    select 'failed_emails', 'Emails that did not send', 'medium', count(*), min(q.created_at)
      from public.notification_queue q
     where q.sent_at is null and q.created_at > now() - interval '14 days' and q.created_at < now() - interval '10 minutes'
       and not exists (select 1 from private.admin_dismissals d where d.kind = 'failed_email' and d.ref_id = q.id)
    union all
    select 'failed_reviews', 'Interview reviews that failed', 'medium', count(*), min(s.submitted_at)
      from public.prescreen_sessions s
     where s.submitted_at > now() - interval '30 days'
       and (s.status::text = 'failed' or (s.status::text = 'submitted' and s.submitted_at < now() - interval '20 minutes'))
       and not exists (select 1 from private.admin_dismissals d where d.kind = 'failed_review' and d.ref_id = s.id)
    union all
    select 'jobs_expiring', 'Live jobs ending in the next 3 days', 'low', count(*), min(expires_at)
      from public.jobs where status = 'active' and not is_demo and expires_at between now() and now() + interval '3 days'
  )
  select jsonb_build_object('generated_at', now(),
    'total', coalesce(sum(n) filter (where severity <> 'low'), 0),
    'items', jsonb_agg(jsonb_build_object('key', key, 'label', label, 'severity', severity, 'count', n, 'oldest_at', oldest)
              order by case severity when 'high' then 1 when 'medium' then 2 else 3 end, key))
  into r from items;
  return r;
end $function$;
