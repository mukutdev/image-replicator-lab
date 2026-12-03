-- C31: recruiter trial question "How many positions do you currently have open?" with Aron's choices 1–5 / 6–10 / 11–25 / 26–50 / Over 50.
-- Old answers stay valid for trials already started. Only the allowed list changes.
create or replace function public.start_recruiter_trial(_positions text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare cid uuid; c public.companies;
begin
  if auth.uid() is null or not private.is_active_user() then raise exception 'Please sign in'; end if;
  if _positions is null or _positions not in ('1-5','6-10','11-25','26-50','50+','1-30','31-60','61-100','101-200','200+') then raise exception 'Please choose how many positions you currently have open'; end if;
  select m.company_id into cid from public.company_members m where m.user_id = auth.uid() order by m.created_at limit 1;
  if cid is null then raise exception 'Please set up your company first'; end if;
  select * into c from public.companies where id = cid for update;
  if c.trial_started_at is not null then
    return jsonb_build_object('ok', true, 'already', true, 'ends_at', c.trial_ends_at, 'active', c.trial_ends_at > now());
  end if;
  update public.companies set trial_started_at = now(), trial_ends_at = now() + interval '14 days', trial_positions = _positions,
         account_type = 'agency' where id = cid;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'trial.started', 'company', cid, jsonb_build_object('positions', _positions));
  return jsonb_build_object('ok', true, 'ends_at', now() + interval '14 days', 'active', true);
end $function$;
