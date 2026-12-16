-- Aron Dec 16: "it should skip yom tov days" and "not post from 10pm till 8am".
-- One rule for every WhatsApp sender (paid-job broadcasts, plan digests, job alerts):
--   Sun–Thu 8:00–21:00, Fri 8:00–13:00 (New York); never on Shabbat or Yom Tov; Erev Yom Tov like Friday (8:00–13:00).
create table if not exists private.yom_tov (day date primary key, kind text not null check (kind in ('yomtov','erev')), name text not null);
insert into private.yom_tov (day, kind, name) values
('2027-04-21','erev','Erev Pesach'),
('2027-04-22','yomtov','Pesach I'),
('2027-04-23','yomtov','Pesach II'),
('2027-04-27','erev','Erev Pesach VII'),
('2027-04-28','yomtov','Pesach VII'),
('2027-04-29','yomtov','Pesach VIII'),
('2027-06-10','erev','Erev Shavuot'),
('2027-06-11','yomtov','Shavuot I'),
('2027-06-12','yomtov','Shavuot II'),
('2027-10-01','erev','Erev Rosh Hashana'),
('2027-10-02','yomtov','Rosh Hashana I'),
('2027-10-03','yomtov','Rosh Hashana II'),
('2027-10-10','erev','Erev Yom Kippur'),
('2027-10-11','yomtov','Yom Kippur'),
('2027-10-15','erev','Erev Sukkot'),
('2027-10-16','yomtov','Sukkot I'),
('2027-10-17','yomtov','Sukkot II'),
('2027-10-22','erev','Erev Shemini Atzeret'),
('2027-10-23','yomtov','Shemini Atzeret'),
('2027-10-24','yomtov','Simchat Torah'),
('2028-04-10','erev','Erev Pesach'),
('2028-04-11','yomtov','Pesach I'),
('2028-04-12','yomtov','Pesach II'),
('2028-04-16','erev','Erev Pesach VII'),
('2028-04-17','yomtov','Pesach VII'),
('2028-04-18','yomtov','Pesach VIII'),
('2028-05-30','erev','Erev Shavuot'),
('2028-05-31','yomtov','Shavuot I'),
('2028-06-01','yomtov','Shavuot II'),
('2028-09-20','erev','Erev Rosh Hashana'),
('2028-09-21','yomtov','Rosh Hashana I'),
('2028-09-22','yomtov','Rosh Hashana II'),
('2028-09-29','erev','Erev Yom Kippur'),
('2028-09-30','yomtov','Yom Kippur'),
('2028-10-04','erev','Erev Sukkot'),
('2028-10-05','yomtov','Sukkot I'),
('2028-10-06','yomtov','Sukkot II'),
('2028-10-11','erev','Erev Shemini Atzeret'),
('2028-10-12','yomtov','Shemini Atzeret'),
('2028-10-13','yomtov','Simchat Torah'),
('2029-03-30','erev','Erev Pesach'),
('2029-03-31','yomtov','Pesach I'),
('2029-04-01','yomtov','Pesach II'),
('2029-04-05','erev','Erev Pesach VII'),
('2029-04-06','yomtov','Pesach VII'),
('2029-04-07','yomtov','Pesach VIII'),
('2029-05-19','erev','Erev Shavuot'),
('2029-05-20','yomtov','Shavuot I'),
('2029-05-21','yomtov','Shavuot II'),
('2029-09-09','erev','Erev Rosh Hashana'),
('2029-09-10','yomtov','Rosh Hashana I'),
('2029-09-11','yomtov','Rosh Hashana II'),
('2029-09-18','erev','Erev Yom Kippur'),
('2029-09-19','yomtov','Yom Kippur'),
('2029-09-23','erev','Erev Sukkot'),
('2029-09-24','yomtov','Sukkot I'),
('2029-09-25','yomtov','Sukkot II'),
('2029-09-30','erev','Erev Shemini Atzeret'),
('2029-10-01','yomtov','Shemini Atzeret'),
('2029-10-02','yomtov','Simchat Torah'),
('2030-04-17','erev','Erev Pesach'),
('2030-04-18','yomtov','Pesach I'),
('2030-04-19','yomtov','Pesach II'),
('2030-04-23','erev','Erev Pesach VII'),
('2030-04-24','yomtov','Pesach VII'),
('2030-04-25','yomtov','Pesach VIII'),
('2030-06-06','erev','Erev Shavuot'),
('2030-06-07','yomtov','Shavuot I'),
('2030-06-08','yomtov','Shavuot II'),
('2030-09-27','erev','Erev Rosh Hashana'),
('2030-09-28','yomtov','Rosh Hashana I'),
('2030-09-29','yomtov','Rosh Hashana II'),
('2030-10-06','erev','Erev Yom Kippur'),
('2030-10-07','yomtov','Yom Kippur'),
('2030-10-11','erev','Erev Sukkot'),
('2030-10-12','yomtov','Sukkot I'),
('2030-10-13','yomtov','Sukkot II'),
('2030-10-18','erev','Erev Shemini Atzeret'),
('2030-10-19','yomtov','Shemini Atzeret'),
('2030-10-20','yomtov','Simchat Torah')
on conflict (day) do update set kind = excluded.kind, name = excluded.name;

create or replace function private.whatsapp_send_open(_at timestamptz default now()) returns boolean
language sql stable set search_path = '' as $$
  with t as (select (_at at time zone 'America/New_York') as ny)
  select case
    when y.kind = 'yomtov' then false
    when extract(dow from t.ny) = 6 then false
    when y.kind = 'erev' or extract(dow from t.ny) = 5 then t.ny::time >= '08:00' and t.ny::time < '13:00'
    else t.ny::time >= '08:00' and t.ny::time < '21:00'
  end
  from t left join private.yom_tov y on y.day = t.ny::date
$$;

create or replace function public.whatsapp_send_open() returns boolean
language sql stable security definer set search_path = '' as $$ select private.whatsapp_send_open(now()) $$;
revoke all on function public.whatsapp_send_open() from public, anon, authenticated;
grant execute on function public.whatsapp_send_open() to service_role;

-- Paid-job broadcasts and plan digests use the shared rule.
do $$
declare d text;
begin
  d := pg_get_functiondef('private.run_job_broadcasts'::regproc);
  if position('whatsapp_send_open' in d) = 0 then
    d := replace(d, 'if not ((dow between 0 and 4 and hr >= 8 and hr < 21) or (dow = 5 and hr >= 8 and hr < 13)) then return 0; end if;',
                    'if not private.whatsapp_send_open() then return 0; end if;');
    if position('whatsapp_send_open' in d) = 0 then raise exception 'run_job_broadcasts window line not found'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('private.plan_whatsapp_digest'::regproc);
  if position('whatsapp_send_open' in d) = 0 then
    d := replace(d, 'if cfg is null or not coalesce((cfg->>''enabled'')::boolean, false) then return; end if;',
                    'if cfg is null or not coalesce((cfg->>''enabled'')::boolean, false) then return; end if;
  if _send and not private.whatsapp_send_open() then return; end if;');
    if position('whatsapp_send_open' in d) = 0 then raise exception 'plan_whatsapp_digest enabled line not found'; end if;
    execute d;
  end if;
end $$;

-- Dec 16: plan digests switched on (Aron: included in the Agency/Premium plans, no extra charge).
update private.app_settings set value = jsonb_set(value, '{enabled}', 'true'), updated_at = now() where key = 'whatsapp_plan_digest';
