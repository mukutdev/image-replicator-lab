-- Aron Dec 16: "their contact info slipped through the ai". Candidates apply through JobsAnytime,
-- so emails, phone numbers and links are removed from every job description on save (the whole sentence that holds them).
create or replace function private.strip_contacts(_html text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  c constant text := '([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}|\+?1?[ .-]?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}|https?://[^\s<"]+|www\.[^\s<"]+)';
  s text := _html;
begin
  if s is null or s !~* c then return s; end if;
  -- whole sentence (inside one tag) that contains a contact
  s := regexp_replace(s, '[^.!?<>]*' || c || '[^.!?<>]*[.!?]?', '', 'gi');
  -- anything left over, then tidy empty lines/items
  s := regexp_replace(s, c, '', 'gi');
  s := regexp_replace(s, '(<br\s*/?>\s*){2,}', '<br>', 'gi');
  s := regexp_replace(s, '<(p|li)>(\s|&nbsp;|<br\s*/?>)*</\1>', '', 'gi');
  s := regexp_replace(s, '(<br\s*/?>\s*)+</p>', '</p>', 'gi');
  s := regexp_replace(s, '<p>\s*(<br\s*/?>\s*)*', '<p>', 'gi');
  s := regexp_replace(s, '<(ul|ol)>\s*</\1>', '', 'gi');
  return btrim(s);
end $$;

create or replace function private.jobs_strip_contacts() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.description := private.strip_contacts(new.description);
  return new;
end $$;

drop trigger if exists jobs_a_strip_contacts on public.jobs;
create trigger jobs_a_strip_contacts before insert or update of description on public.jobs
for each row execute function private.jobs_strip_contacts();

-- one-time clean of live jobs (Dec 16: only the Jackson Holdings Executive Assistant post had contact details)
update public.jobs set description = private.strip_contacts(description) where id = '4c2dc3a3-4bae-4ece-a874-f8a282b81a4d';
