-- Aron Dec 29: daily plan post only for jobs approved by text (website + groups).
CREATE OR REPLACE FUNCTION private.plan_whatsapp_digest(_send boolean DEFAULT true)
 RETURNS TABLE(company_id uuid, company text, jobs integer, digest_text text, digest_text_no_links text, request_id bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg jsonb := (select value from private.app_settings where key = 'whatsapp_plan_digest');
  c record; j record; n int; t text; tn text; ids uuid[]; batch uuid; rid bigint; loc text; pay text;
begin
  if cfg is null or not coalesce((cfg->>'enabled')::boolean, false) then return; end if;
  if _send and not private.whatsapp_send_open() then return; end if;
  for c in
    select co.id, co.name, pl.whatsapp_jobs_per_day as per_day
      from public.companies co
      join lateral (select * from private.live_subscription(co.id)) s on s.id is not null
      join public.plans pl on pl.key = s.plan_key
     where coalesce(pl.whatsapp_jobs_per_day, 0) > 0 and not co.is_demo
     order by co.name
  loop
    n := 0; ids := '{}';
    t := '*New jobs on JobsAnytime*';  -- Dec 26 (Aron): never name the company
    tn := t;
    for j in
      select jb.id, jb.title, jb.slug, jb.city, jb.state, jb.salary_min, jb.salary_max, jb.salary_period, jb.hide_salary, jb.post_type, jb.commission_only
        from public.jobs jb
       where jb.company_id = c.id and jb.status = 'active' and not coalesce(jb.is_demo, false)
         and not exists (select 1 from private.whatsapp_plan_posts p where p.job_id = jb.id)
         -- Aron Dec 29: a job goes to the groups only after he approves it by text ("website + groups"),
         -- and never twice (the approval bot already posts it; skip jobs it already broadcast).
         and exists (select 1 from private.approval_bot ab where ab.job_id = jb.id and ab.outcome = 'approved: website + groups')
         and not exists (select 1 from private.whatsapp_broadcasts b where b.job_id = jb.id)
       order by coalesce(jb.published_at, jb.created_at), jb.id
       limit c.per_day
    loop
      n := n + 1; ids := ids || j.id;
      loc := case when coalesce(j.city, '') ~ '[,&]' or coalesce(j.state, '') = '' then coalesce(j.city, '') else j.city || ', ' || j.state end;
      pay := case
        when j.commission_only then 'Commission only'
        when j.hide_salary and j.post_type <> 'free' then null
        when coalesce(j.salary_min, 0) > 0 or coalesce(j.salary_max, 0) > 0 then
          '$' || trim(to_char(coalesce(j.salary_min, j.salary_max), 'FM999,999,990.##'), '.')
          || case when j.salary_max is not null and j.salary_min is not null and j.salary_max <> j.salary_min
                  then ' – $' || trim(to_char(j.salary_max, 'FM999,999,990.##'), '.') else '' end
          || case when j.salary_period is not null then ' / ' || j.salary_period::text else '' end
        else null end;
      t := t || E'\n\n*' || n || '. ' || j.title || '*'
             || case when loc <> '' then E'\n📍 ' || loc else '' end
             || case when pay is not null then E'\n💵 ' || pay else '' end
             || E'\n📩 Apply here: ' || (cfg->>'site') || '/jobs/' || j.slug;
      tn := tn || E'\n\n*' || n || '. ' || j.title || '*'
              || case when loc <> '' then E'\n📍 ' || loc else '' end
              || case when pay is not null then E'\n💵 ' || pay else '' end;
    end loop;
    continue when n = 0;
    rid := null;
    if _send then
      batch := gen_random_uuid();
      rid := net.http_post(url := cfg->>'webhook', headers := '{"Content-Type":"application/json"}'::jsonb,
               body := jsonb_build_object('digest_text', t, 'digest_text_no_links', tn, 'company', c.name, 'batch_id', batch),
               timeout_milliseconds := 30000);
      insert into private.whatsapp_plan_posts (job_id, company_id, batch_id, request_id)
        select unnest(ids), c.id, batch, rid;
    end if;
    company_id := c.id; company := c.name; jobs := n; digest_text := t; digest_text_no_links := tn; request_id := rid;
    return next;
  end loop;
end $function$
;
