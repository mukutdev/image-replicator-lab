-- Dec 21, 2026 (Aron, paid $55): WhatsApp approval bot for Ariella.
-- New job waiting for approval -> WhatsApp to Ariella with the details + preview link: reply 1 approve / 2 reject.
-- After 1: "1 = website only, 2 = website + all WhatsApp groups" -> job goes live; paid posts that she keeps on the website
-- have their group posts cancelled, free posts she sends to the groups get one group post.
-- After 2: she sends a short reason (or 0 for the standard one) -> job rejected, employer gets the usual email.
-- Only her number is accepted (checked in the whatsapp-alerts edge function). The admin page keeps working; whichever is first wins.
-- Prompts follow the WhatsApp sending hours (private.whatsapp_send_open: no Shabbat / Yom Tov, daytime only).
-- Settings: private.app_settings 'approval_bot' {enabled, phone, groups_for_free}.

insert into private.app_settings (key, value)
values ('approval_bot', '{"enabled": true, "phone": "18456249335", "groups_for_free": true}'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();

create table if not exists private.approval_bot (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  step text not null default 'decide' check (step in ('decide', 'groups', 'reason', 'done')),
  msg_ids text[] not null default '{}',
  sent_at timestamptz,
  answered_at timestamptz,
  outcome text,
  created_at timestamptz not null default now()
);
alter table private.approval_bot enable row level security;

-- Jobs to announce now (claims them, so each job is announced once). Service role only.
create or replace function public.approval_bot_todo(_limit int default 5)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare cfg jsonb := (select value from private.app_settings where key = 'approval_bot'); out jsonb := '[]'::jsonb; r record;
begin
  if cfg is null or not coalesce((cfg->>'enabled')::boolean, false) then return out; end if;
  if not private.whatsapp_send_open() then return out; end if;
  -- A job that was handled and later sent back for approval (edited, resubmitted) is announced again.
  delete from private.approval_bot b using public.jobs j
   where j.id = b.job_id and j.status = 'pending_approval' and b.step = 'done'
     and j.updated_at > coalesce(b.answered_at, b.sent_at, b.created_at) + interval '1 minute';
  for r in
    select j.id, j.title, j.slug, j.city, j.state, j.post_type::text post_type, j.paid_at, j.salary_min, j.salary_max,
           j.salary_period::text salary_period, j.commission_only, j.employment_type::text employment_type,
           coalesce(nullif(j.employer_label, ''), c.name) company
      from public.jobs j join public.companies c on c.id = j.company_id
     where j.status = 'pending_approval' and not coalesce(j.is_demo, false)
       and j.updated_at > now() - interval '7 days'
       and not exists (select 1 from private.approval_bot b where b.job_id = j.id)
     order by j.updated_at
     limit greatest(least(_limit, 10), 0)
  loop
    insert into private.approval_bot (job_id, sent_at) values (r.id, now()) on conflict do nothing;
    if found then out := out || jsonb_build_array(to_jsonb(r)); end if;
  end loop;
  return out;
end $$;

create or replace function public.approval_bot_save_msg(_job uuid, _msg text)
returns void language sql security definer set search_path to '' as $$
  update private.approval_bot set msg_ids = array_append(msg_ids, left(_msg, 200)) where job_id = _job and _msg is not null and _msg <> '';
$$;

-- Ariella's answer. _quoted = id of the message she swiped-replied to (or null). Returns {reply, job_id?}.
create or replace function public.approval_bot_answer(_quoted text, _text text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  cfg jsonb := (select value from private.app_settings where key = 'approval_bot');
  b private.approval_bot; j record; t text := trim(coalesce(_text, '')); n int; groups boolean; posted_before boolean := false;
  d text := substring(trim(coalesce(_text, '')) from '^([0-9])(?:[^0-9]|$)');  -- "1", "1.", "1 ✅" all count as 1
  std text := 'This post could not be approved as written. Please check the details and submit it again, or contact JobsAnytime.';
begin
  -- Jobs handled on the admin page meanwhile are closed here first.
  update private.approval_bot x set step = 'done', outcome = coalesce(x.outcome, 'handled on admin page')
   where x.step <> 'done' and not exists (select 1 from public.jobs jb where jb.id = x.job_id and jb.status = 'pending_approval');
  if _quoted is not null and _quoted <> '' then
    select * into b from private.approval_bot x
     where exists (select 1 from unnest(x.msg_ids) m where m = _quoted or m like '%' || _quoted or _quoted like '%' || m)
     order by x.created_at desc limit 1;
  end if;
  if b.job_id is null then
    select count(*) into n from private.approval_bot where step <> 'done';
    if n = 0 then return jsonb_build_object('reply', 'No jobs are waiting for approval right now.'); end if;
    if n > 1 then return jsonb_build_object('reply', 'Several jobs are waiting. Please swipe-reply on the message of the job you are answering.'); end if;
    select * into b from private.approval_bot where step <> 'done' limit 1;
  end if;
  select jb.id, jb.title, jb.status, jb.post_type::text post_type into j from public.jobs jb where jb.id = b.job_id;
  if j.id is null then
    update private.approval_bot set step = 'done', outcome = 'job deleted' where job_id = b.job_id;
    return jsonb_build_object('reply', 'That job no longer exists.');
  end if;
  if b.step = 'done' or j.status <> 'pending_approval' then
    update private.approval_bot set step = 'done', outcome = coalesce(outcome, 'handled elsewhere: ' || j.status::text) where job_id = b.job_id;
    return jsonb_build_object('reply', '"' || j.title || '" was already handled (now ' || replace(j.status::text, '_', ' ') || ').');
  end if;

  if b.step = 'decide' then
    if d = '1' then
      if j.post_type = 'free' and not coalesce((cfg->>'groups_for_free')::boolean, true) then
        d := '1'; b.step := 'groups';  -- free posts stay website-only when the setting is off
      else
        update private.approval_bot set step = 'groups' where job_id = b.job_id;
        return jsonb_build_object('job_id', b.job_id, 'reply', 'Where should "' || j.title || '" go?' || E'\n' || '1 = Website only' || E'\n' || '2 = Website + all WhatsApp groups'
          || case when j.post_type <> 'free' then E'\n' || '(This is a paid post: it normally goes to the groups.)' else '' end);
      end if;
    elsif d = '2' then
      update private.approval_bot set step = 'reason' where job_id = b.job_id;
      return jsonb_build_object('job_id', b.job_id, 'reply', 'Why is "' || j.title || '" rejected? Send a short reason for the employer, or reply 0 for the standard reason.');
    else
      return jsonb_build_object('job_id', b.job_id, 'reply', 'Please reply 1 to approve or 2 to reject "' || j.title || '".');
    end if;
  end if;

  if b.step = 'groups' then
    if d is null or d not in ('1', '2') then
      return jsonb_build_object('job_id', b.job_id, 'reply', 'Please reply 1 = Website only or 2 = Website + all WhatsApp groups.');
    end if;
    groups := d = '2';
    update public.jobs
       set status = 'active', rejection_reason = null, approved_at = now(), published_at = coalesce(published_at, now()),
           expires_at = case when expires_at is null or expires_at < now() then now() + interval '30 days' else expires_at end
     where id = b.job_id and status = 'pending_approval';
    if not found then return jsonb_build_object('reply', '"' || j.title || '" was already handled.'); end if;
    if groups then
      if exists (select 1 from private.whatsapp_broadcasts wb where wb.job_id = b.job_id and wb.sent_at is not null) then
        posted_before := true;  -- never post the same job to the groups twice
      elsif not exists (select 1 from private.whatsapp_broadcasts wb where wb.job_id = b.job_id) then
        insert into private.whatsapp_broadcasts (job_id, round, due_at) values (b.job_id, 1, now()) on conflict do nothing;
      end if;
    else
      update private.whatsapp_broadcasts set skipped = 'website only (WhatsApp approval)' where job_id = b.job_id and sent_at is null and skipped is null;
    end if;
    insert into public.audit_log (actor_id, action, target_type, target_id, details)
    values (null, 'job.approved', 'job', b.job_id, jsonb_build_object('via', 'whatsapp', 'groups', groups));
    update private.approval_bot set step = 'done', answered_at = now(), outcome = case when groups then 'approved: website + groups' else 'approved: website only' end where job_id = b.job_id;
    return jsonb_build_object('job_id', b.job_id, 'reply', 'Done: "' || j.title || '" is live' || case when groups and posted_before then ' (it was already posted to the WhatsApp groups earlier, so it is not posted again).' when groups then ' and will be posted to the WhatsApp groups.' else ' on the website only.' end);
  end if;

  if b.step = 'reason' then
    if t = '' then return jsonb_build_object('job_id', b.job_id, 'reply', 'Please send a short reason, or 0 for the standard reason.'); end if;
    update public.jobs set status = 'rejected', rejection_reason = left(case when t = '0' then std else t end, 500)
     where id = b.job_id and status = 'pending_approval';
    if not found then return jsonb_build_object('reply', '"' || j.title || '" was already handled.'); end if;
    insert into public.audit_log (actor_id, action, target_type, target_id, details)
    values (null, 'job.rejected', 'job', b.job_id, jsonb_build_object('via', 'whatsapp', 'reason', left(case when t = '0' then std else t end, 500)));
    update private.approval_bot set step = 'done', answered_at = now(), outcome = 'rejected' where job_id = b.job_id;
    return jsonb_build_object('job_id', b.job_id, 'reply', 'Rejected: "' || j.title || '". The employer gets an email with the reason.');
  end if;
  return jsonb_build_object('reply', 'Please reply 1 or 2.');
end $$;

revoke all on function public.approval_bot_todo(int) from public, anon, authenticated;
revoke all on function public.approval_bot_save_msg(uuid, text) from public, anon, authenticated;
revoke all on function public.approval_bot_answer(text, text) from public, anon, authenticated;
grant execute on function public.approval_bot_todo(int) to service_role;
grant execute on function public.approval_bot_save_msg(uuid, text) to service_role;
grant execute on function public.approval_bot_answer(text, text) to service_role;
