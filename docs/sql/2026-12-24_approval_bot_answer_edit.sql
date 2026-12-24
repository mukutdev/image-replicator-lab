-- Dec 24: approval_bot_answer with AI editing (see 2026-12-24_whatsapp_optin_and_bot_edit.sql part B).
CREATE OR REPLACE FUNCTION public.approval_bot_answer(_quoted text, _text text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg jsonb := (select value from private.app_settings where key = 'approval_bot');
  b private.approval_bot; j record; t text := trim(coalesce(_text, '')); n int; groups boolean; posted_before boolean := false;
  d text := substring(trim(coalesce(_text, '')) from '^([0-9])(?:[^0-9]|$)');
  std text := 'This post could not be approved as written. Please check the details and submit it again, or contact JobsAnytime.';
  -- Dec 24: a bare number (or "1 approve") is a command; any other text on a held job is a change for the AI.
  cmd boolean := t ~ '^[0-9][^0-9a-zA-Z]*$' or t ~* '^[0-9]\s*[-=.):]?\s*(approve|reject|hold|ok|okay|yes|no|save|cancel)\M';
  pe jsonb; quoted_hit boolean := false;
begin
  update private.approval_bot x set step = 'done', outcome = coalesce(x.outcome, 'handled on admin page')
   where x.step <> 'done' and not exists (select 1 from public.jobs jb where jb.id = x.job_id and jb.status = 'pending_approval');
  if _quoted is not null and _quoted <> '' then
    select * into b from private.approval_bot x
     where exists (select 1 from unnest(x.msg_ids) m where m = _quoted or m like '%' || _quoted or _quoted like '%' || m)
     order by x.created_at desc limit 1;
    quoted_hit := b.job_id is not null;
  end if;
  if b.job_id is null then
    select count(*) into n from private.approval_bot where step not in ('done', 'hold');
    if n > 1 then return jsonb_build_object('reply', 'Several jobs are waiting. Please swipe-reply on the message of the job you are answering.'); end if;
    if n = 1 then
      select * into b from private.approval_bot where step not in ('done', 'hold') limit 1;
    else
      select count(*) into n from private.approval_bot where step = 'hold';
      if n = 0 then return jsonb_build_object('reply', 'No jobs are waiting for approval right now.'); end if;
      if n > 1 then return jsonb_build_object('reply', 'Several jobs are on hold. Please swipe-reply on the message of the job you are answering.'); end if;
      select * into b from private.approval_bot where step = 'hold' limit 1;
    end if;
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

  -- Dec 24: AI editing. Non-command text on a held (or waiting) job = a change; the edge function asks the AI.
  if b.step in ('hold', 'decide') and not cmd and char_length(t) >= 3 and t !~* '^(ok|okay|yes|no|thanks|thank you|thx|great|good|done)[\s!.]*$' then
    if not quoted_hit and (select count(*) from private.approval_bot where step <> 'done') > 1 then
      return jsonb_build_object('reply', 'Several jobs are open. Please swipe-reply on the message of the job you want to change.');
    end if;
    if b.step = 'decide' then update private.approval_bot set step = 'hold', answered_at = now() where job_id = b.job_id; end if;
    return jsonb_build_object('job_id', b.job_id, 'edit', left(t, 1000), 'job',
      (select jsonb_build_object('title', jb.title, 'description', jb.description, 'city', jb.city, 'state', jb.state,
              'salary_min', jb.salary_min, 'salary_max', jb.salary_max, 'salary_period', jb.salary_period, 'hide_salary', jb.hide_salary,
              'employment_type', jb.employment_type, 'work_arrangement', jb.work_arrangement)
         from public.jobs jb where jb.id = b.job_id));
  end if;
  if b.step = 'hold' and b.pending_edit is not null and cmd and d in ('0', '1') then
    pe := b.pending_edit;
    update private.approval_bot set pending_edit = null where job_id = b.job_id;
    if d = '0' then
      return jsonb_build_object('job_id', b.job_id, 'reply', 'Change dropped. "' || j.title || '" is still on hold. Send another change, or reply 1 to approve or 2 to reject.');
    end if;
    perform set_config('ja.trusted_op', 'on', true);
    update public.jobs set
      title = coalesce(left(nullif(btrim(pe->>'title'), ''), 200), title),
      description = case when char_length(coalesce(pe->>'description', '')) between 30 and 10000 then pe->>'description' else description end,
      city = coalesce(left(nullif(btrim(pe->>'city'), ''), 80), city),
      state = coalesce(upper(left(nullif(btrim(pe->>'state'), ''), 2)), state),
      salary_min = case when pe ? 'salary_min' then nullif(pe->>'salary_min', '')::numeric else salary_min end,
      salary_max = case when pe ? 'salary_max' then nullif(pe->>'salary_max', '')::numeric else salary_max end,
      salary_period = case when pe->>'salary_period' in ('hour', 'day', 'week', 'month', 'year') then (pe->>'salary_period')::public.salary_period else salary_period end,
      hide_salary = case when pe ? 'hide_salary' then coalesce((pe->>'hide_salary')::boolean, hide_salary) else hide_salary end,
      employment_type = case when pe->>'employment_type' in ('full_time', 'part_time', 'temporary', 'contract', 'internship') then (pe->>'employment_type')::public.employment_type else employment_type end,
      work_arrangement = case when pe->>'work_arrangement' in ('on_site', 'hybrid', 'remote') then (pe->>'work_arrangement')::public.work_arrangement else work_arrangement end
     where id = b.job_id and status = 'pending_approval';
    if not found then return jsonb_build_object('reply', '"' || j.title || '" was already handled.'); end if;
    insert into public.audit_log (actor_id, action, target_type, target_id, details)
    values (null, 'job.edited', 'job', b.job_id, jsonb_build_object('via', 'whatsapp', 'fields', (select jsonb_agg(k) from jsonb_object_keys(pe) k)));
    select jb.id, jb.title, jb.status, jb.post_type::text post_type into j from public.jobs jb where jb.id = b.job_id;
    return jsonb_build_object('job_id', b.job_id, 'reply', '✅ Saved. "' || j.title || '" is still on hold. Reply 1 to approve, 2 to reject, or send another change.');
  end if;

  if b.step = 'hold' then
    if d in ('1', '2') then
      b.step := 'decide';
    elsif d = '3' then
      return jsonb_build_object('job_id', b.job_id, 'reply', '"' || j.title || '" is still on hold. Reply 1 to approve or 2 to reject when you are ready.');
    else
      return jsonb_build_object('job_id', b.job_id, 'reply', '"' || j.title || '" is on hold. Reply 1 to approve or 2 to reject, or text what to change.');
    end if;
  end if;

  if b.step = 'decide' then
    if d = '1' then
      if j.post_type = 'free' and not coalesce((cfg->>'groups_for_free')::boolean, true) then
        d := '1'; b.step := 'groups';
      else
        update private.approval_bot set step = 'groups' where job_id = b.job_id;
        return jsonb_build_object('job_id', b.job_id, 'reply', 'Where should "' || j.title || '" go?' || E'\n' || '1 = Website only' || E'\n' || '2 = Website + all WhatsApp groups'
          || case when j.post_type <> 'free' then E'\n' || '(This is a paid post: it normally goes to the groups.)' else '' end);
      end if;
    elsif d = '2' then
      update private.approval_bot set step = 'reason' where job_id = b.job_id;
      return jsonb_build_object('job_id', b.job_id, 'reply', 'Why is "' || j.title || '" rejected? Send a short reason for the employer, or reply 0 for the standard reason.');
    elsif d = '3' then
      update private.approval_bot set step = 'hold', answered_at = now() where job_id = b.job_id;
      insert into public.audit_log (actor_id, action, target_type, target_id, details)
      values (null, 'job.held', 'job', b.job_id, jsonb_build_object('via', 'whatsapp'));
      return jsonb_build_object('job_id', b.job_id, 'reply', '⏸️ "' || j.title || '" is on hold. It is not live and the employer is not told. To fix something, just text the change (e.g. "pay is $25–30 an hour"). When you are ready, swipe-reply on the job message with 1 to approve or 2 to reject.');
    else
      return jsonb_build_object('job_id', b.job_id, 'reply', 'Please reply 1 to approve, 2 to reject or 3 to hold "' || j.title || '".');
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
    if b.job_id = nullif(cfg->>'test_job', '')::uuid then update public.jobs set status = 'paused' where id = b.job_id; end if;
    if groups then
      if exists (select 1 from private.whatsapp_broadcasts wb where wb.job_id = b.job_id and wb.sent_at is not null) then
        posted_before := true;
      elsif j.post_type <> 'plan' and not exists (select 1 from private.whatsapp_broadcasts wb where wb.job_id = b.job_id) then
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
end $function$
;

-- Dec 24 evening fix (Aron: replied 1 on "Executive Assistant", then an unswiped "2" got "Several jobs are waiting"):
-- before counting waiting jobs, an unquoted reply goes to the ONE job that is mid-question
-- (step groups / reason, or hold with a pending AI change). Applied by in-place replace:
--   if b.job_id is null then
--     select count(*) into n from private.approval_bot where step in ('groups','reason') or (step='hold' and pending_edit is not null);
--     if n = 1 then select * into b from private.approval_bot where <same> limit 1; end if;
--   end if;
-- Tested (rolled back): unquoted "2" -> Executive Assistant live + groups.
