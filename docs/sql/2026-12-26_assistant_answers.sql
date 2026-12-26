-- Dec 26 (Aron 64-74): chat answers from Aron's approved knowledge base (100 questions), editable in admin.
-- The chat matches a question to one entry and replies with that entry's exact text + its one link (+ job cards for job questions).
-- Unmatched questions get a short careful answer + human help, and are logged for Aron's weekly review.
create table if not exists public.assistant_answers (
  n integer primary key,
  question text not null check (char_length(question) between 3 and 300),
  answer text not null check (char_length(answer) between 2 and 1200),
  link_label text check (link_label is null or char_length(link_label) <= 60),
  link_to text check (link_to is null or link_to ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  cards jsonb,
  needs_confirm boolean not null default false,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.assistant_answers enable row level security;
revoke all on public.assistant_answers from anon, authenticated;

create table if not exists public.assistant_unanswered (
  id bigint generated always as identity primary key,
  question text not null,
  page text,
  reason text not null default 'no_match',
  created_at timestamptz not null default now()
);
alter table public.assistant_unanswered enable row level security;
revoke all on public.assistant_unanswered from anon, authenticated;

insert into public.assistant_answers (n, question, answer, link_label, link_to, cards, needs_confirm) values
(1, 'How do I apply for a job?', 'Open the job, tap Apply, add your name, contact details, and resume if you have one, then submit.', 'Browse jobs', '/jobs', null, false),
(2, 'Do I need an account to apply?', 'You can start applying from the job page; creating a free account lets you track applications, save jobs, and get matches.', 'Create account', '/signup', null, true),
(3, 'How do I create an account?', 'Tap Create account, enter your name and email, and confirm with the code we email you. It''s free.', 'Sign up', '/signup', null, false),
(4, 'How do I sign in?', 'Enter your email and we''ll send you a sign-in code. You can also use Continue with Google, or a password if you set one.', 'Sign in', '/login', null, false),
(5, 'I forgot my password.', 'You don''t need it — sign in with the code we email you, then set a new password in Settings if you want one.', 'Sign in', '/login', null, false),
(6, 'Can I sign in with Google?', 'Yes — use Continue with Google on the sign-in or sign-up page.', 'Sign in', '/login', null, false),
(7, 'How do I upload my resume?', 'Go to Resume, choose Upload, and add a PDF or Word file. Employers can then see it when you apply.', 'Upload resume', '/candidate/resume', null, false),
(8, 'Can I build a resume for free?', 'Yes — the resume builder is free. Answer a few questions and we''ll format it for you.', 'Resume builder', '/resume-builder', null, false),
(9, 'Do I need an account to build a resume?', 'You can start without an account; you''ll create a free account to save and use it.', 'Resume builder', '/resume-builder', null, false),
(10, 'How do I get job alerts by email?', 'Open Job Alerts, pick a category and location, enter your email, and choose Daily or Instant.', 'Job alerts', '/candidate/alerts', null, false),
(11, 'Can I get job alerts on WhatsApp?', 'Yes, WhatsApp alerts are opt-in — turn them on in your account/alert settings and we''ll send matching jobs, at most a few a day.', 'Job alerts', '/candidate/alerts', null, false),
(12, 'Show me bookkeeping jobs.', 'Here are current bookkeeping jobs.', 'All bookkeeping jobs', '/jobs?category=accounting-bookkeeping-payroll', '{"q": "bookkeeping", "category": "accounting-bookkeeping-payroll"}'::jsonb, false),
(13, 'Jobs in Williamsburg?', 'Here are current jobs in Williamsburg, Brooklyn.', 'Williamsburg jobs', '/jobs/location/williamsburg-brooklyn', '{"location": "williamsburg"}'::jsonb, false),
(14, 'Jobs in Lakewood?', 'Here are Lakewood jobs — check the state on each card (NJ/NY) before applying.', 'Lakewood jobs', '/jobs/location/lakewood-nj', '{"location": "lakewood"}'::jsonb, false),
(15, 'Entry-level jobs?', 'Here are jobs marked entry-level or no experience required.', 'Browse jobs', '/jobs', '{"exp": "entry"}'::jsonb, false),
(16, 'What are the highest-paying jobs?', 'Here are current jobs sorted by highest pay where salary is shown.', 'Jobs by pay', '/jobs', '{"sort": "pay"}'::jsonb, false),
(17, 'Remote jobs?', 'Here are jobs marked remote — check each post for location requirements.', 'Remote jobs', '/jobs?mode=remote', '{"mode": "remote"}'::jsonb, false),
(18, 'Part-time jobs?', 'Here are current part-time jobs.', 'Part-time jobs', '/jobs?type=part_time', '{"type": "part_time"}'::jsonb, false),
(19, 'Jobs for women?', 'JobsAnytime lists jobs for everyone; here are current openings you can filter by category and location. Employers describe their workplace in each post.', 'Browse jobs', '/jobs', '{}'::jsonb, false),
(20, 'Shomer Shabbos jobs?', 'Employers state schedule requirements in their own posts — check the description for Shabbos and hours before applying. Here are current jobs to browse.', 'Browse jobs', '/jobs', '{}'::jsonb, false),
(21, 'Jobs that fit a yeshiva schedule?', 'Look for part-time, evening, or flexible-hours posts, and check the hours in each description.', 'Part-time jobs', '/jobs?type=part_time', '{"type": "part_time"}'::jsonb, false),
(22, 'Why is salary hidden on some jobs?', 'Free posts must show pay; paid posts may hide it. If pay matters most, filter for jobs with salary shown.', 'Browse jobs', '/jobs', null, false),
(23, 'How do I save a job?', 'Tap the heart/save icon on the job. Saved jobs are in your account under Saved.', 'Saved jobs', '/candidate/saved', null, false),
(24, 'How do I track my applications?', 'Sign in and open Applications to see where each application stands.', 'My applications', '/candidate/applications', null, false),
(25, 'Can I see if the employer viewed my application?', 'Where view tracking is available, it shows on your Applications page. Employers may also contact you directly.', 'My applications', '/candidate/applications', null, false),
(26, 'How do I edit my profile?', 'Sign in, open Profile, tap Edit, make your changes, and tap Done/Save. A fuller profile gets better matches.', 'My profile', '/candidate/profile', null, false),
(27, 'Should I add a photo?', 'A photo helps employers put a face to your application, but it''s optional and never required to apply.', 'My profile', '/candidate/profile', null, false),
(28, 'How do I delete my account?', 'Sign in, open Settings, and use Delete account — or email support@jobsanytime.net and we''ll help.', 'Settings', '/candidate/settings', null, false),
(29, 'Who sees my contact details?', 'Employers you apply to can see the details you share on that application. Your contact details are not shown publicly in candidate search.', 'Privacy', '/privacy', null, false),
(30, 'What does “share my phone and email” mean?', 'If it''s on, the employer you apply to receives your phone and email so they can contact you directly. You can turn it off on the application.', 'Privacy', '/privacy', null, false),
(31, 'How do referral bonuses work for me?', 'On jobs with a referral bonus, share your personal referral link. If your referral is hired and stays through the hold period, you receive 85% of the bonus.', 'Referrals', '/referrals', null, false),
(32, 'How do I refer a friend?', 'Open a job with a referral bonus, tap Refer someone, and share your personal link.', 'Browse jobs', '/jobs', null, false),
(33, 'The employer never replied. What can I do?', 'Employers reply at their own pace and some don''t reply to every applicant. Keep applying — new jobs are added every week, and job alerts help you apply early.', 'Job alerts', '/candidate/alerts', null, false),
(34, 'A job looks like a scam / is closed. What do I do?', 'Don''t send money or bank details to any employer. Report it to support@jobsanytime.net with the job link and we''ll review it.', 'Help', '/help', null, false),
(35, 'How do I contact support?', 'Email support@jobsanytime.net or message us on WhatsApp and a person will help.', 'Help', '/help', null, false),
(36, 'How much does it cost to post a job?', 'You can post your first job free on the website. Paid Blast posting puts your job in front of 30,000+ job seekers on WhatsApp, in our weekly email, and in job alerts, with ATS sync available — and 10% of paid posting fees goes to TorahAnytime. See plans and prices on the posting page.', 'Post a job', '/post-a-job', null, false),
(37, 'What does the free post include?', 'A free post is a website listing only for 30 days — no WhatsApp blast and no email blast. Salary must be shown.', 'Post a job', '/post-a-job', null, false),
(38, 'How often can I post free?', 'One free post per employer every six months. Paid options are available any time.', 'Post a job', '/post-a-job', null, false),
(39, 'What is Blast?', 'Blast sends your job to our WhatsApp network, includes it in the weekly email and job alerts, and includes AI interview credits.', 'Post a job', '/post-a-job', null, false),
(40, 'What is Advanced?', 'Advanced includes everything in Blast, plus Featured placement on the site and a Facebook/Instagram jobs post.', 'Post a job', '/post-a-job', null, false),
(41, 'What is Bombard?', 'Bombard is our strongest single post: WhatsApp blast twice, weekly email for two weeks, Featured placement, and a social post.', 'Post a job', '/post-a-job', null, false),
(42, 'What is Employer Monthly?', 'A monthly plan for employers who post regularly, with multiple active posts and Blast distribution. See current terms on the posting page.', 'Post a job', '/post-a-job', null, false),
(43, 'What is Agency?', 'Agency is for verified staffing agencies and recruiters: unlimited job posts, daily WhatsApp posting, personalized email blasts, and monthly interview credits.', 'For recruiters', '/recruiters', null, false),
(44, 'What is Premium?', 'Premium includes everything in Agency, plus more Featured listings, more daily WhatsApp posts, more interview credits, and early access to fresh resumes.', 'Post a job', '/post-a-job', null, false),
(45, 'Which plan should I choose?', 'One urgent role: Blast or Advanced. Hard-to-fill role: Bombard. Hiring every month: Employer Monthly. Staffing agency: Agency or Premium.', 'Post a job', '/post-a-job', null, false),
(46, 'How does the WhatsApp blast work?', 'Paid posts are sent to our WhatsApp job groups reaching 30,000+ job seekers, with an apply link back to your job page.', 'Post a job', '/post-a-job', null, false),
(47, 'What is the weekly email?', 'Paid jobs are included in our weekly email to job seekers, in addition to WhatsApp and job alerts.', 'Post a job', '/post-a-job', null, false),
(48, 'What is Featured placement?', 'Featured jobs are highlighted and shown more prominently in search results. It''s included from Advanced up.', 'Post a job', '/post-a-job', null, false),
(49, 'Will my job go on Facebook and Instagram?', 'Yes — a Facebook/Instagram jobs post is included from Advanced up. Blast is WhatsApp, email, and alerts.', 'Post a job', '/post-a-job', null, false),
(50, 'Do you sell packs?', 'Yes — Blast and Bombard 3-packs are available on the posting page for employers who post several roles.', 'Post a job', '/post-a-job', null, false),
(51, 'Can I pay by Zelle or send the job on WhatsApp?', 'Yes — message us on WhatsApp with the job, pay the same website price directly, and we''ll post it under your account and email you a sign-in link to see applicants.', 'WhatsApp', '/whatsapp', null, false),
(52, 'How do I pay on the website?', 'Checkout is by card through our secure payment page. If you need another way to pay, message us on WhatsApp.', 'Post a job', '/post-a-job', null, false),
(53, 'What is your refund policy?', 'Contact support@jobsanytime.net with your job and payment details and we''ll review your case.', 'Help', '/help', null, false),
(54, 'Do you guarantee applicants?', 'No one can guarantee applicants, but paid posts reach 30,000+ WhatsApp job seekers plus email and alerts, which is where our employers get their response.', 'Post a job', '/post-a-job', null, false),
(55, 'How do I edit my job post?', 'Sign in, open Employer → Jobs, choose the job, and edit. Changes apply to the live listing.', 'My jobs', '/employer/jobs', null, false),
(56, 'How do I close a job?', 'Sign in, open Employer → Jobs, and close the listing. Closed jobs stop taking applications.', 'My jobs', '/employer/jobs', null, false),
(57, 'Can I repost or refresh a job?', 'Yes — from Employer → Jobs you can repost a closed job or post again under any plan.', 'My jobs', '/employer/jobs', null, false),
(58, 'Can I hide the salary?', 'Paid posts may hide salary; free posts must show pay. Showing pay usually gets more applicants.', 'Post a job', '/post-a-job', null, false),
(59, 'Can I post confidentially / privately?', 'Message us on WhatsApp and we''ll confirm the private posting option for your role.', 'WhatsApp', '/whatsapp', null, true),
(60, 'Can AI write my job post?', 'Yes — paste your notes or bullet points and AI drafts the post; you review and edit before it goes live.', 'Post a job', '/post-a-job', null, false),
(61, 'Where do applicants go?', 'Applicants appear in your employer dashboard and are emailed to the address on the job/account.', 'Applicants', '/employer/applicants', null, false),
(62, 'Can I search candidates?', 'Yes — employers with a live job can search opted-in candidate profiles and message candidates in the platform. Contact details stay hidden in search.', 'Find candidates', '/employer/candidates', null, false),
(63, 'How many candidates can I contact free?', 'Free accounts can view/contact up to 25 candidates. Employers with a live post have broader access.', 'Find candidates', '/employer/candidates', null, true),
(64, 'What are AI interview credits / prescreening?', 'Credits let you send AI voice/video prescreening questions to applicants and see their answers before you interview. Paid plans include credits.', 'Post a job', '/post-a-job', null, false),
(65, 'Do you connect to my ATS?', 'Yes — we support RecruiterFlow and Crelate so applicants can flow into your system. Message support to connect.', 'Help', '/help', null, false),
(66, 'Can my team use one account?', 'Yes — invite team members from Employer → Team so they share jobs and applicants under your company.', 'Team', '/employer/team', null, false),
(67, 'Can I post for multiple locations?', 'Yes — post each role with its own location so it reaches the right local job seekers. Monthly/Agency plans suit multi-location hiring.', 'Post a job', '/post-a-job', null, false),
(68, 'How long does a post stay live?', 'Free posts run 30 days. Paid post duration and distribution are shown on the posting page for each plan.', 'Post a job', '/post-a-job', null, false),
(69, 'When does my job go live?', 'After you submit and any required approval/payment completes. If you need it urgently, message us on WhatsApp.', 'WhatsApp', '/whatsapp', null, false),
(70, 'What is the TorahAnytime 10%?', '10% of paid posting fees goes to TorahAnytime.', 'For employers', '/employers', null, true),
(71, 'How do I get a recruiter account?', 'Create an account, then message us with the email you used and we''ll activate your recruiter posting access.', 'For recruiters', '/recruiters', null, false),
(72, 'I already pay monthly. Do I pay again on the website?', 'No — if you have a current monthly deal with us, it covers posting on JobsAnytime.net. Create your account, send us the email, and we''ll activate it; don''t pay again at checkout.', 'For recruiters', '/recruiters', null, false),
(73, 'Is there a free trial for agencies?', 'Agency and Premium include a one-week free trial for verified agencies.', 'For recruiters', '/recruiters', null, true),
(74, 'How many jobs can an agency post?', 'Agency and Premium allow unlimited job posts, with daily WhatsApp posting limits by plan.', 'For recruiters', '/recruiters', null, false),
(75, 'Can I post for my clients?', 'Agency accounts can manage client postings; message us to set up your agency account correctly.', 'For recruiters', '/recruiters', null, false),
(76, 'Can you import my existing jobs?', 'Message us on WhatsApp — we''ll confirm the fastest way to get your current roles live under your account.', 'WhatsApp', '/whatsapp', null, false),
(77, 'Can I just send jobs on WhatsApp?', 'Yes — send the job on WhatsApp, pay the same website price, and we''ll post it under your account so applicants come to your dashboard and email.', 'WhatsApp', '/whatsapp', null, false),
(78, 'How do I add a referral bonus to my job?', 'When posting, set a referral bonus amount. Anyone can refer a candidate through their personal link.', 'Post a job', '/post-a-job', null, false),
(79, 'When am I charged for a referral bonus?', 'Only after the hire is verified. The referrer receives 85% and JobsAnytime 15%, paid out after a 30-day hold from the candidate''s start date. No automatic refunds — disputes are reviewed by our team.', 'Referrals', '/referrals', null, false),
(80, 'What is the minimum referral bonus?', 'The current minimum is shown when you post the job.', 'Post a job', '/post-a-job', null, true),
(81, 'How many job seekers do you reach?', 'Our WhatsApp network reaches 30,000+ job seekers, plus website, email, and alert subscribers.', 'For employers', '/employers', null, false),
(82, 'What is early access to fresh resumes?', 'Premium employers see fresh resumes first during a 24-hour hold before wider release.', 'Post a job', '/post-a-job', null, false),
(83, 'Can I get a personalized email blast?', 'Personalized email blasts are included for Agency and Premium accounts.', 'For recruiters', '/recruiters', null, false),
(84, 'I''m a staffing agency. Where do I start?', 'Create an account and message us — we''ll verify your agency and activate Agency or Premium posting.', 'For recruiters', '/recruiters', null, false),
(85, 'How do I change or cancel my plan?', 'Sign in and open Employer → Billing to manage your plan, or email support@jobsanytime.net.', 'Billing', '/employer/billing', null, false),
(86, 'Can I talk to a person?', 'Yes — email support@jobsanytime.net or message us on WhatsApp.', 'Help', '/help', null, false),
(87, 'What is your support email?', 'support@jobsanytime.net', 'Help', '/help', null, false),
(88, 'What is your WhatsApp number?', 'Tap Chat with us on WhatsApp and you''ll reach our team.', 'WhatsApp', '/whatsapp', null, true),
(89, 'What are your hours?', 'Message us any time on WhatsApp or email and we''ll reply as soon as we can.', 'Help', '/help', null, true),
(90, 'Which areas do you cover?', 'We''re active across Jewish communities in NY and NJ and expanding nationwide.', 'Browse jobs', '/jobs', null, false),
(91, 'What is JobsAnytime?', 'JobsAnytime connects employers and job seekers in Jewish communities through WhatsApp, email alerts, and JobsAnytime.net. Hiring just got easier.', 'Home', '/', null, false),
(92, 'Is JobsAnytime legitimate?', 'Yes — employers post real roles, job seekers apply free, and you can reach our team at support@jobsanytime.net or on WhatsApp. Never send money to an employer to get a job.', 'Help', '/help', null, false),
(93, 'How do I delete my data?', 'Delete your account in Settings, or email support@jobsanytime.net and we''ll process your request.', 'Privacy', '/privacy', null, false),
(94, 'How do I unsubscribe from alerts?', 'Use the unsubscribe link in any alert email, or manage alerts in your account.', 'Job alerts', '/candidate/alerts', null, false),
(95, 'My sign-in code didn''t arrive.', 'Check spam/promotions, confirm the email address, and request a new code. If it still doesn''t arrive, email support@jobsanytime.net.', 'Sign in', '/login', null, false),
(96, 'How do I change my job alerts?', 'Open Job Alerts in your account to change category, location, or frequency, or pause/delete an alert.', 'Job alerts', '/candidate/alerts', null, false),
(97, 'How do I report a job or message?', 'Email support@jobsanytime.net with the job link or a screenshot and we''ll review it.', 'Help', '/help', null, false),
(98, 'Do you have a mobile app?', 'JobsAnytime.net works on your phone browser — add it to your home screen for app-like access.', 'Home', '/', null, true),
(99, 'Can I post / apply from my phone?', 'Yes — the full site, including applying and posting, works on mobile.', 'Browse jobs', '/jobs', null, false),
(100, 'Anything else / I don''t understand.', 'I can help with finding a job, applying, resumes, alerts, posting a job, and plans. For anything else, email support@jobsanytime.net or message us on WhatsApp.', 'Help', '/help', null, false)
on conflict (n) do nothing;

-- Job cards for the chat: role words must ALL match (prefix), town matches city or area, plus type / remote / entry / pay sort.
create or replace function public.assistant_job_cards(_q text default null, _category text default null, _location text default null,
  _type text default null, _mode text default null, _exp text default null, _sort text default null, _limit integer default 3)
 returns table(title text, slug text, company text, city text, state text, salary_min numeric, salary_max numeric, salary_period text,
               hide_salary boolean, published_at timestamptz, featured boolean)
 language plpgsql stable security definer set search_path to 'public'
as $$
declare tq tsquery; words text; loc text := lower(btrim(coalesce(_location, '')));
begin
  words := btrim(regexp_replace(lower(left(coalesce(_q, ''), 120)), '[^a-z0-9 ]+', ' ', 'g'));
  if words <> '' then
    select to_tsquery('english', string_agg(w || ':*', ' & ')) into tq
      from unnest(regexp_split_to_array(words, '\s+')) w where w <> '' and w !~ '^(job|jobs|work|position|positions|near|in|for|the|a|an|me|show)$';
  end if;
  return query
  select j.title, j.slug, coalesce(nullif(btrim(j.employer_label), ''), co.name), j.city, j.state, j.salary_min, j.salary_max,
         j.salary_period::text, j.hide_salary, j.published_at, j.post_type = 'featured'
    from public.jobs j join public.companies co on co.id = j.company_id
   where j.status = 'active' and not j.is_demo and (j.expires_at is null or j.expires_at > now())
     and (tq is null or j.search @@ tq)
     and (_category is null or j.category_slug = _category)
     and (loc = '' or lower(j.city) like '%' || loc || '%' or coalesce(j.market_slug, '') like replace(loc, ' ', '-') || '%')
     and (_type is null or j.employment_type::text = _type)
     and (_mode is null or j.work_arrangement::text = _mode)
     and (_exp is null or j.experience_level::text = _exp)
     and (_sort is distinct from 'pay' or (not j.hide_salary and j.salary_max is not null))
   order by case when _sort = 'pay' then (case j.salary_period::text when 'hour' then j.salary_max * 2080 when 'week' then j.salary_max * 52 when 'month' then j.salary_max * 12 else j.salary_max end) end desc nulls last,
            (j.post_type = 'featured') desc, j.published_at desc nulls last
   limit least(greatest(coalesce(_limit, 3), 1), 5);
end $$;
revoke all on function public.assistant_job_cards(text, text, text, text, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.assistant_job_cards(text, text, text, text, text, text, text, integer) to service_role;

-- Admin: edit answers, see unanswered questions.
create or replace function public.admin_assistant_answers()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'answers', coalesce((select jsonb_agg(to_jsonb(a) - 'updated_by' order by a.n) from public.assistant_answers a), '[]'::jsonb),
    'unanswered', coalesce((select jsonb_agg(jsonb_build_object('question', u.question, 'page', u.page, 'reason', u.reason, 'created_at', u.created_at) order by u.created_at desc)
                              from (select * from public.assistant_unanswered order by created_at desc limit 200) u), '[]'::jsonb));
end $$;
create or replace function public.admin_save_assistant_answer(_n integer, _question text, _answer text, _link_label text, _link_to text, _enabled boolean, _needs_confirm boolean)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if char_length(btrim(coalesce(_answer, ''))) < 2 then raise exception 'Please write an answer.'; end if;
  if nullif(btrim(coalesce(_link_to, '')), '') is not null and btrim(_link_to) !~ '^/[A-Za-z0-9/_?=&.-]*$' then raise exception 'Links must be a page on this site, starting with /'; end if;
  update public.assistant_answers set question = btrim(_question), answer = btrim(_answer),
    link_label = nullif(btrim(coalesce(_link_label, '')), ''), link_to = nullif(btrim(coalesce(_link_to, '')), ''),
    enabled = coalesce(_enabled, true), needs_confirm = coalesce(_needs_confirm, false), updated_at = now(), updated_by = auth.uid()
   where n = _n;
  if not found then raise exception 'Answer not found.'; end if;
  insert into public.audit_log (actor_id, action, target_type, details) values (auth.uid(), 'assistant.answer_saved', 'assistant_answer', jsonb_build_object('n', _n));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_assistant_answers() from public, anon;
revoke all on function public.admin_save_assistant_answer(integer, text, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.admin_assistant_answers() to authenticated;
grant execute on function public.admin_save_assistant_answer(integer, text, text, text, text, boolean, boolean) to authenticated;
