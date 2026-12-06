-- Aron Dec 6 (pain point #4, ghosting after interviews): applicants left at "Interview" for 7+ days with no
-- decision now count as "waiting for an answer" too: in the weekly employer reminder email
-- (private.send_applicant_reminders) and the Your jobs "waiting" count (public.employer_jobs_page).
-- Done as a text replace of the one status list in each function, so nothing else in them changes.
-- Rollback: run the same block with the two strings swapped.
do $$
declare f regprocedure; def text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname, p.proname) in (('private','send_applicant_reminders'), ('public','employer_jobs_page'))
  loop
    def := pg_get_functiondef(f);
    if position('in (''applied'',''reviewed'')' in def) = 0 then raise exception 'status list not found in %', f; end if;
    execute replace(def, 'in (''applied'',''reviewed'')', 'in (''applied'',''reviewed'',''interview'')');
  end loop;
end $$;
