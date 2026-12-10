-- E45 Knowledge base (paid extra, Dec 10). Help articles: public read of published rows, admin edit via RPC,
-- search-as-you-type RPC (prefix match on title/keywords/summary/body, ranked).
-- array_to_string is only STABLE, so the generated column uses this immutable wrapper.
create or replace function private.help_kw_text(text[]) returns text language sql immutable parallel safe as $$ select coalesce(array_to_string($1, ' '), '') $$;

create table if not exists public.help_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  audience text not null default 'all' check (audience in ('all', 'candidate', 'employer')),
  title text not null check (length(title) between 3 and 140),
  summary text not null default '' check (length(summary) <= 300),
  body text not null default '' check (length(body) <= 20000),
  keywords text[] not null default '{}',
  published boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  search tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', private.help_kw_text(keywords)), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(body, '')), 'C')
  ) stored
);
create index if not exists help_articles_search_idx on public.help_articles using gin (search);
alter table public.help_articles enable row level security;
drop policy if exists "published help articles are public" on public.help_articles;
create policy "published help articles are public" on public.help_articles for select to anon, authenticated using (published or private.is_admin());
grant select on public.help_articles to anon, authenticated;

-- Search while typing: any word may match as a prefix ("resu" finds resume); more matching words rank higher.
create or replace function public.search_help_articles(_q text, _limit integer default 5)
returns table (slug text, title text, summary text, audience text)
language plpgsql stable security definer set search_path to 'public' as $$
declare words text; tsq tsquery;
begin
  words := (select string_agg(w || ':*', ' | ') from regexp_split_to_table(lower(regexp_replace(coalesce(_q, ''), '[^[:alnum:][:space:]]', ' ', 'g')), '\s+') w
    where length(w) > 1 and w not in ('how','do','i','the','a','an','to','my','is','can','what','where','when','for','of','on','in','and','me','it','does','much','get','are','you','your','with','there','this','that','be','have','im','want','need','am'));
  if words is null then return; end if;
  begin tsq := to_tsquery('english', words); exception when others then tsq := null; end;
  return query
    select h.slug, h.title, h.summary, h.audience from public.help_articles h
    where h.published and ((tsq is not null and h.search @@ tsq) or h.title ilike '%' || left(trim(_q), 60) || '%')
    order by (case when tsq is not null then ts_rank_cd(h.search, tsq) else 0 end) desc, h.sort_order
    limit least(greatest(coalesce(_limit, 5), 1), 10);
end $$;
revoke all on function public.search_help_articles(text, integer) from public;
grant execute on function public.search_help_articles(text, integer) to anon, authenticated;

-- Admin save (create when _id is null). Audit logged.
create or replace function public.admin_save_help_article(_id uuid, _slug text, _audience text, _title text, _summary text, _body text, _keywords text[], _published boolean, _sort_order integer)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r public.help_articles;
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if _id is null then
    insert into public.help_articles (slug, audience, title, summary, body, keywords, published, sort_order, updated_by)
      values (trim(_slug), _audience, trim(_title), trim(coalesce(_summary, '')), coalesce(_body, ''), coalesce(_keywords, '{}'), coalesce(_published, true), coalesce(_sort_order, 0), auth.uid()) returning * into r;
  else
    update public.help_articles set slug = trim(_slug), audience = _audience, title = trim(_title), summary = trim(coalesce(_summary, '')), body = coalesce(_body, ''),
      keywords = coalesce(_keywords, '{}'), published = coalesce(_published, true), sort_order = coalesce(_sort_order, 0), updated_at = now(), updated_by = auth.uid()
      where id = _id returning * into r;
    if not found then raise exception 'Article not found'; end if;
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
    values (auth.uid(), case when _id is null then 'help_article.create' else 'help_article.update' end, 'help_article', r.id, jsonb_build_object('slug', r.slug, 'published', r.published));
  return to_jsonb(r) - 'search';
exception when unique_violation then raise exception 'Another article already uses that web address (slug).';
end $$;
revoke all on function public.admin_save_help_article(uuid, text, text, text, text, text, text[], boolean, integer) from public, anon;
grant execute on function public.admin_save_help_article(uuid, text, text, text, text, text, text[], boolean, integer) to authenticated;

insert into public.help_articles (slug, audience, title, summary, body, keywords, sort_order) values
('how-to-apply', 'candidate', 'How do I apply for a job?', 'Find a job, press Apply, and your application goes straight to the employer.', 'Open any job and press Apply.

- If you''re not signed in, enter your email and the code we send you. Your application is sent and a free account is made for you, so you can follow it later.
- If you''re signed in, check your details, add a short note if you like, and press Send.
- Some jobs ask for a resume. You can upload one (PDF or Word) or build one for free first.

## After you apply
You''ll get an "Application received" email. Some employers use a short AI interview; if so, we email you the link. You can see every application under Applications.', string_to_array('apply,application,send,resume,quick apply', ','), 10),
('create-or-upload-resume', 'candidate', 'How do I create or upload my resume?', 'Upload a PDF or Word file, or build a resume for free in a few minutes.', 'Go to Resume from the menu or the homepage.

- Upload: choose a PDF or Word (.docx) file, up to 5 MB. We read it to fill in your profile and match you with jobs.
- Build: answer a few short questions and we write a resume for you. No experience is needed.
- Edit: open your resume any time to change it.

Your resume file is sent to employers as you uploaded it, so it shows any contact details you put in it.', string_to_array('resume,cv,upload,build,pdf,word', ','), 20),
('resume-builder', 'candidate', 'Using the free resume builder', 'Five short steps: you, your work, school, skills and the job you want. You can skip any step.', 'The resume builder asks five short questions:

- You: your full name and city.
- Your work: jobs you''ve done before, paid or unpaid. Anything counts.
- School: schools, courses or training.
- Skills: what you''re good at, languages and certificates.
- Job you want: the job title you''re looking for, and how the resume should sound.

You can press Skip on any step. Dates are typed as month and year, for example 03/2024. When you finish, we write your resume and you can edit every line.', string_to_array('resume builder,build resume,steps,skip,free', ','), 30),
('job-matches', 'candidate', 'How do job matches work?', 'Strong, Good and Potential matches come from your work history, skills, location and chosen job fields.', 'JobsAnytime compares your profile with each job and shows it as a Strong, Good or Potential match.

Matches use your work history, skills, location and the job fields you chose. To get better matches, upload your resume and keep your profile up to date.', string_to_array('match,matches,strong,good,potential,recommended', ','), 40),
('job-alerts', 'candidate', 'Get new jobs by email or WhatsApp', 'Set up a job alert to hear about new jobs that fit what you''re looking for.', 'Create a job alert from the jobs page or your account. Choose the kind of job, the area, and how often you want to hear: instantly or once a day.

You can also get jobs on WhatsApp. Jobs go out only to people who chose to get them.

To stop alerts, use the unsubscribe link in any email, or tell us on WhatsApp.', string_to_array('alert,alerts,notify,email,whatsapp,daily,instant', ','), 50),
('who-sees-my-profile', 'candidate', 'Who can see my profile and contact details?', 'You choose. Employers see your full details only when you apply, and you control your phone and email.', '- Let employers find me: when this is on, employers can find your first name and last initial, headline, city, skills and work history.
- When you apply: that employer sees your full name, profile, resume and any interview answers.
- Share my phone and email: on by default for employers you apply to. Turn it off and they contact you through JobsAnytime messages instead.

You can change both settings any time in your profile.', string_to_array('privacy,profile,contact,phone,email,let employers find me,hide', ','), 60),
('track-applications', 'candidate', 'Following your applications', 'See every job you applied to, whether the employer viewed it, and its status.', 'Open Applications to see every job you applied to.

Each application shows Viewed by employer with the date, or Not viewed by the employer yet. The status shows where you are: Applied, Reviewed, Interview, Hired or Not a fit. Employers update these statuses.', string_to_array('applications,status,viewed,interview,hired,not a fit', ','), 70),
('ai-interviews', 'candidate', 'What is an AI interview?', 'Some employers ask a few short questions after you apply, in writing, by voice or on video.', 'Some employers use a short AI interview to learn more about you before they call.

- We email you a link after you apply.
- You answer a few questions in writing, by voice or on video, depending on the employer''s choice.
- The employer reviews your answers. Hiring decisions are always made by the employer, not by the AI.', string_to_array('ai interview,prescreen,screening,video,voice,questions', ','), 80),
('whatsapp-jobs', 'candidate', 'Getting jobs on WhatsApp', 'Join the JobsAnytime WhatsApp network to get new jobs on your phone.', 'Over 30,000 job seekers get new jobs from JobsAnytime on WhatsApp.

Use the Join our WhatsApp job group button on the WhatsApp page or in the job alert box. To stop WhatsApp messages, tell us on WhatsApp.', string_to_array('whatsapp,group,join,phone,stop', ','), 90),
('delete-account', 'all', 'How do I delete my account?', 'Email us from your account''s email address and we delete your information within 30 days.', 'Email support@jobsanytime.net from the email address on your account and ask us to delete it.

We delete your profile, resume and account details, and remove you from job alerts and our WhatsApp and email lists, within 30 days. Payment records we must keep by law may be kept.', string_to_array('delete,remove,close account,data,privacy', ','), 100),
('post-a-job', 'employer', 'How do I post a job?', 'Describe the job in your own words, check the preview, then choose how to post.', 'Press Post a Job.

- Describe the job in your own words: what they''ll do, where, the hours and roughly what it pays. Messy notes are fine; we write a clear job post for you. You can also fill it in yourself.
- Check the preview and edit anything.
- Sign up free if you don''t have an account. Your job is kept.
- Choose how to post: free, or a paid option that also sends your job to our candidates.

Our team checks new posts, usually within a few hours, and we email you when it''s live.', string_to_array('post,job,hire,create,publish,write', ','), 110),
('posting-options', 'employer', 'Free post or paid options?', 'Posting starts free. Paid options send your job on WhatsApp, email and alerts, with AI interview credits.', 'Free post: your job is on JobsAnytime.net for 30 days. You can post one free job every 6 months, free posts show a salary range, and a free account can contact one job seeker.

Paid options (Blast, Advanced, Bombard): your job also goes out on WhatsApp to 30,000+ job seekers, in the weekly email blast and in job alerts, with AI interview credits so candidates are prescreened before you call. Advanced and Bombard add featured placement and more reach.

You can also buy a pack of posts that never expires, or choose a monthly plan. The current prices are shown when you post a job, on the Choose how to post step. 10% of every paid post goes to TorahAnytime.', string_to_array('price,prices,cost,free,blast,advanced,bombard,pack,plan,options', ','), 120),
('job-review', 'employer', 'When will my job go live?', 'New posts are checked by our team, usually within a few hours, and stay live for 30 days.', 'After you post, the job shows as Waiting for approval. Our team checks it, usually within a few hours, and we email you when it''s live.

A job stays live for 30 days. If we ask for a change, edit the job and resubmit it; a paid post doesn''t need to be paid again.', string_to_array('review,approval,live,pending,waiting,30 days', ','), 130),
('manage-applicants', 'employer', 'Seeing and managing applicants', 'See everyone who applied, read their resume, message them and update their status.', 'Open Your jobs and choose a job to see its applicants.

- Read each person''s profile, resume and any interview answers.
- Message them on JobsAnytime.
- Update their status: Reviewed, Interview, Hired or Not a fit. Candidates see the status, so keep it up to date. We remind you about people who have been waiting a week.', string_to_array('applicants,candidates,status,shortlist,message,resume', ','), 140),
('find-candidates', 'employer', 'Finding candidates', 'Search job seekers who chose to be found, and see suggested candidates for each job.', 'Use Find candidates to search job seekers who chose to be found, or open a live job and choose Suggested candidates.

A free account can contact one new job seeker. Paid posts and monthly plans let you contact more.', string_to_array('find candidates,search candidates,suggested,invite,contact', ','), 150),
('ai-prescreening', 'employer', 'Setting up AI prescreening interviews', 'Let AI ask candidates a few questions before you call. Paid posts include interview credits.', 'For a job with AI prescreening, candidates answer a few short questions after they apply, in writing, by voice or on video. You read or watch the answers next to their application.

Paid posts and monthly plans include interview credits, used as candidates complete interviews. You can buy more in Billing. AI results can be wrong, so review candidates yourself before deciding.', string_to_array('ai interview,prescreening,screening,credits,questions', ','), 160),
('connect-ats', 'employer', 'Connecting Crelate or Recruiterflow (ATS)', 'Send applicants straight to your own applicant tracking system.', 'Go to Settings and scroll to ATS.

- Choose Crelate or Recruiterflow, paste your API key and press Connect. In Crelate, an admin creates the API key in Settings. For Recruiterflow, ask their support for an API key for your workspace.
- Link each JobsAnytime job to the matching job in your ATS.
- New applicants are sent automatically (you can turn this off). A log shows what was sent, with Send again if one fails.', string_to_array('ats,crelate,recruiterflow,integration,sync,api key', ','), 170),
('billing-receipts', 'employer', 'Payments, receipts and plans', 'Pay securely by card. Receipts, packs, credits and plans are all in Billing.', 'Payments use secure checkout. We never see or store your card number.

- Receipts, post packs, interview credits and your monthly plan are in Billing.
- Monthly plans renew each month until you cancel. You can cancel any time in Billing and keep the plan until the end of the month you paid for.
- For refunds, see our Terms or email support@jobsanytime.net.', string_to_array('billing,receipt,invoice,payment,card,cancel,plan,refund', ','), 180),
('referral-bonus', 'all', 'How referral bonuses work', 'Refer someone for a job with a bonus. You get 85% of the bonus once they''re hired and have worked 30 days.', 'Some jobs offer a referral bonus. Press Refer someone on the job to share your referral link.

- The person you referred confirms the referral when they apply.
- When they''re hired, we confirm the hire with them and the employer.
- After they''ve worked 30 days and the employer has paid, you get 85% of the bonus. JobsAnytime keeps 15%.

Track your referrals on your My referrals page.', string_to_array('referral,refer,bonus,reward,friend', ','), 190),
('stay-safe', 'all', 'Staying safe in messages', 'Keep conversations on JobsAnytime and never send payment details or passwords.', '- Keep conversations on JobsAnytime.
- Never send payment details, passwords or sensitive personal information.
- A real employer will never ask you to pay to apply or to be hired.
- You can block a conversation. If something feels wrong, email support@jobsanytime.net.', string_to_array('safety,scam,safe,message,report,block', ','), 200),
('contact-support', 'all', 'Contact support', 'Email support@jobsanytime.net and we''ll get back to you.', 'Email support@jobsanytime.net. For quick questions, you can also use the Ask JobsAnytime chat on any page.', string_to_array('contact,support,help,email,question', ','), 210)

on conflict (slug) do nothing;
