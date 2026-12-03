-- B7 Team members, phase 1: invites, team list, remove member. Builds on existing company_members (member_role owner|member).
-- Existing access checks (is_company_member, can_manage_job, …) already let every member share jobs, applicants, messages.

create table if not exists public.company_invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz
);
create unique index if not exists company_invites_open_uq on public.company_invites (company_id, email) where accepted_at is null and revoked_at is null;
create index if not exists company_invites_email_idx on public.company_invites (email) where accepted_at is null and revoked_at is null;
alter table public.company_invites enable row level security;
drop policy if exists "invites: company members or admin read" on public.company_invites;
create policy "invites: company members or admin read" on public.company_invites for select to authenticated using (private.is_company_member(company_id) or private.is_admin());

alter table public.notification_queue drop constraint if exists notification_queue_kind_check;
alter table public.notification_queue add constraint notification_queue_kind_check check (kind = any (array[
  'application_created','application_status','job_submitted','job_approved','job_rejected','payment_receipt','alert_confirm','job_alert',
  'job_alert_digest','job_invite','new_message','test','applicants_waiting','job_closed_update','prescreen_invite','prescreen_completed',
  'credits_low','plan_payment_failed','team_invite']::text[]));

create or replace function private.is_company_owner(_company_id uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.company_members where company_id = _company_id and user_id = auth.uid() and member_role = 'owner')
$$;

-- Team for the signed-in member's company: members + open invites. my_role tells the UI what to show.
create or replace function public.team_overview(_company_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare c uuid := private.my_company(_company_id);
begin
  return jsonb_build_object(
    'company_id', c,
    'my_role', (select member_role from public.company_members where company_id = c and user_id = auth.uid()),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'role', m.member_role, 'joined_at', m.created_at,
        'full_name', p.full_name, 'email', p.email) order by (m.member_role = 'owner') desc, m.created_at)
      from public.company_members m join public.profiles p on p.id = m.user_id where m.company_id = c), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'created_at', i.created_at) order by i.created_at desc)
      from public.company_invites i where i.company_id = c and i.accepted_at is null and i.revoked_at is null and i.created_at > now() - interval '14 days'), '[]'::jsonb));
end $$;

create or replace function public.team_invite(_email text, _company_id uuid default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c uuid := private.my_company(_company_id); e text := lower(trim(_email)); inv uuid;
begin
  if not (private.is_company_owner(c) or private.is_admin()) then raise exception 'Only the account owner can invite team members.'; end if;
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'Enter a valid email.'; end if;
  if exists (select 1 from public.company_members m join public.profiles p on p.id = m.user_id where m.company_id = c and lower(p.email) = e) then
    raise exception 'This person is already on your team.'; end if;
  if (select count(*) from public.company_invites where company_id = c and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many invites today. Please try again tomorrow.'; end if;
  update public.company_invites set revoked_at = now() where company_id = c and email = e and accepted_at is null and revoked_at is null;
  insert into public.company_invites (company_id, email, invited_by) values (c, e, auth.uid()) returning id into inv;
  insert into public.audit_log (actor_id, action, target_type, target_id, details) values (auth.uid(), 'team.invited', 'company', c, jsonb_build_object('email', e));
  perform private.enqueue_notification('team_invite', inv, jsonb_build_object('email', e));
  return jsonb_build_object('ok', true, 'id', inv);
end $$;

create or replace function public.team_revoke_invite(_invite_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c uuid;
begin
  select company_id into c from public.company_invites where id = _invite_id and accepted_at is null and revoked_at is null;
  if c is null then raise exception 'Invite not found.'; end if;
  if not (private.is_company_owner(c) or private.is_admin()) then raise exception 'Only the account owner can cancel invites.'; end if;
  update public.company_invites set revoked_at = now() where id = _invite_id;
  insert into public.audit_log (actor_id, action, target_type, target_id, details) values (auth.uid(), 'team.invite_canceled', 'company', c, jsonb_build_object('invite', _invite_id));
  return jsonb_build_object('ok', true);
end $$;

-- Owner removes a member: access ends at once (company_members row gone). Their jobs and work stay with the company.
create or replace function public.team_remove_member(_user_id uuid, _company_id uuid default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare c uuid := private.my_company(_company_id); r public.member_role;
begin
  if not (private.is_company_owner(c) or private.is_admin()) then raise exception 'Only the account owner can remove team members.'; end if;
  select member_role into r from public.company_members where company_id = c and user_id = _user_id;
  if r is null then raise exception 'This person is not on your team.'; end if;
  if r = 'owner' then raise exception 'The account owner can''t be removed.'; end if;
  delete from public.company_members where company_id = c and user_id = _user_id;
  insert into public.audit_log (actor_id, action, target_type, target_id, details) values (auth.uid(), 'team.member_removed', 'company', c, jsonb_build_object('user_id', _user_id));
  return jsonb_build_object('ok', true);
end $$;

-- Called after sign-in: joins the company for any open invite to the signed-in email (14 days).
-- A person already on another company's account is not moved; the invite stays open and the reason is returned.
create or replace function public.team_accept_invites() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare e text; inv record; joined int := 0; blocked text := null;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select lower(email) into e from auth.users where id = auth.uid();
  if e is null then return jsonb_build_object('joined', 0); end if;
  for inv in select i.id, i.company_id, co.name from public.company_invites i join public.companies co on co.id = i.company_id
      where i.email = e and i.accepted_at is null and i.revoked_at is null and i.created_at > now() - interval '14 days' order by i.created_at loop
    if exists (select 1 from public.company_members where user_id = auth.uid() and company_id <> inv.company_id) then
      blocked := 'You''re already on another company''s account, so you couldn''t join ' || inv.name || '. Ask them to invite a different email.';
      continue;
    end if;
    insert into public.company_members (company_id, user_id, member_role) values (inv.company_id, auth.uid(), 'member') on conflict do nothing;
    insert into public.user_roles (user_id, role) values (auth.uid(), 'employer') on conflict do nothing;
    update public.company_invites set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
    insert into public.audit_log (actor_id, action, target_type, target_id, details) values (auth.uid(), 'team.joined', 'company', inv.company_id, jsonb_build_object('invite', inv.id));
    joined := joined + 1;
  end loop;
  return jsonb_build_object('joined', joined, 'message', blocked);
end $$;

revoke all on function public.team_overview(uuid), public.team_invite(text, uuid), public.team_revoke_invite(uuid), public.team_remove_member(uuid, uuid), public.team_accept_invites() from public, anon;
grant execute on function public.team_overview(uuid), public.team_invite(text, uuid), public.team_revoke_invite(uuid), public.team_remove_member(uuid, uuid), public.team_accept_invites() to authenticated;
revoke all on function private.is_company_owner(uuid) from public, anon;
