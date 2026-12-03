-- B9: admin feature switches. Public read (UI only hides/shows); admin-only write through RPC with audit.
create table if not exists public.feature_switches (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  label text not null,
  description text not null default '',
  enabled boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.feature_switches enable row level security;
drop policy if exists "feature switches are public" on public.feature_switches;
create policy "feature switches are public" on public.feature_switches for select to anon, authenticated using (true);
grant select on public.feature_switches to anon, authenticated;

insert into public.feature_switches (key, label, description, enabled, sort_order) values
  ('whatsapp_chat_button', 'WhatsApp chat button', 'Green WhatsApp button in the corner of public pages and the job seeker area.', true, 10),
  ('help_tours_autostart', 'First-visit help tours', 'Start the step-by-step tour automatically the first time someone opens a page. Guides stay available from the "?" help menu.', true, 20)
on conflict (key) do nothing;

create or replace function public.admin_set_feature_switch(_key text, _enabled boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r public.feature_switches;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  update public.feature_switches set enabled = _enabled, updated_at = now(), updated_by = auth.uid() where key = _key returning * into r;
  if not found then raise exception 'Unknown switch'; end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
    values (auth.uid(), 'feature.' || case when _enabled then 'on' else 'off' end, 'feature_switch', null, jsonb_build_object('key', _key));
  return to_jsonb(r);
end $$;
revoke all on function public.admin_set_feature_switch(text, boolean) from public, anon;
grant execute on function public.admin_set_feature_switch(text, boolean) to authenticated;
