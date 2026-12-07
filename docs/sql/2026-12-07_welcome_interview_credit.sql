-- E23 (Aron Dec 7): every new employer starts with $10 free interview credit.
-- Amount is a setting (private.app_settings 'welcome_credit' {"cents":1000}); set cents to 0 to stop it.
-- One welcome credit per person (owner), never for sample companies; shows in History as "Welcome credit".
insert into private.app_settings(key, value) values ('welcome_credit', '{"cents": 1000}'::jsonb)
on conflict (key) do nothing;

create or replace function private.grant_welcome_credit() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare cents int;
begin
  if new.is_demo then return new; end if;
  select coalesce((value->>'cents')::int, 0) into cents from private.app_settings where key = 'welcome_credit';
  if coalesce(cents, 0) <= 0 then return new; end if;
  -- one per person: skip if any company this owner owns already got it
  if exists (select 1 from public.interview_credit_ledger l join public.companies c on c.id = l.company_id
             where c.owner_id = new.owner_id and l.kind = 'adjustment' and l.note = 'Welcome credit') then return new; end if;
  insert into public.interview_credit_ledger (company_id, amount_cents, kind, note, created_by)
  values (new.id, least(cents, 100000), 'adjustment', 'Welcome credit', null);
  return new;
end $$;
revoke all on function private.grant_welcome_credit() from public, anon, authenticated;

drop trigger if exists companies_welcome_credit on public.companies;
create trigger companies_welcome_credit after insert on public.companies
  for each row execute function private.grant_welcome_credit();
