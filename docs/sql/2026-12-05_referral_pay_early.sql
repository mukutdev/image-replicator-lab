-- Admin can mark a referral paid before the 30-day hold ends (the admin page warns first).
-- The audit row records early = true when paid before the hold ended.
-- Rollback: restore mark_referral_paid from docs/sql/2026-12-04_referral_payments.sql.
create or replace function public.mark_referral_paid(_application_id uuid, _paid_on date default null::date)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare _a record; _d date := coalesce(_paid_on, current_date);
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if not private.is_admin() then raise exception 'JobsAnytime pays the referrer. Pay the bonus to JobsAnytime from Referral bonuses.'; end if;
  select a.id, a.referral_state, a.referral_bonus, a.referral_hold_until into _a
    from public.applications a where a.id = _application_id for update;
  if not found then raise exception 'Referral not found'; end if;
  if _a.referral_state is distinct from 'held' then raise exception 'Only a bonus the employer has paid can be marked paid to the referrer'; end if;
  if _d > current_date + 1 then raise exception 'The paid date can''t be in the future'; end if;
  update public.applications set referral_state = 'paid', referral_paid_on = _d where id = _application_id;
  insert into public.audit_log(actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'referral_paid', 'application', _application_id,
          jsonb_build_object('paid_on', _d, 'amount', _a.referral_bonus, 'by_admin', true,
                             'early', coalesce(_a.referral_hold_until > now(), false),
                             'fee_pct', public.referral_settings()->>'fee_pct'));
  return jsonb_build_object('ok', true, 'paid_on', _d);
end $function$;
