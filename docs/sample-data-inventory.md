# Sample-data inventory — 2026-11-02

No database records, schema, policies, functions, triggers or storage buckets were changed.

## Visible sources and replacements

| Source | Previously visible | Now |
| --- | --- | --- |
| candidate.index.tsx inline dashMatches/recentApps | Mukut greeting, six matches, invented applications and counts, 70% profile, saved offset | seeker_dashboard: account name, exact counts, profile completeness and recent applications; no-name fallback Welcome back |
| candidate.index.tsx interview and WhatsApp panels | Lakewood Home Furnishings invitation; verified masked phone; On | Interview banner removed; WhatsApp alerts coming soon |
| candidate.matches.tsx / mocks/matches.ts | Strong/Good/Potential scores and reasons | Jobs for you from seeker_dashboard recommended_jobs; live non-sample detail reads; AI match scores are coming soon |
| candidate.saved.tsx / mocks/candidate-portal.ts | Mock saved jobs and closed jobs | Own saved_jobs rows and live details; save/unsave hearts insert/delete with current session user_id; signed-out sign-in prompt |
| employer.index.tsx | Separate real counts/application queries | Existing employer_dashboard RPC; actual name, status counts, applicants, interviews and paid total |
| employer.jobs.index.tsx | Separate real job and applicant totals | employer_dashboard totals and applicant summaries; database-filtered pagination retained because RPC returns only newest 50 jobs |
| employer.jobs.new.tsx inline sample | Furniture showroom title, Lakewood, salary and canned description/lists | Empty text fields; legitimate employment/work-arrangement defaults retained; real writer and autosave retained |
| candidate.resume.tsx inline initialExtracted/draftInit/improved | Mukut resume, fake work history, education, skills, contact info and canned AI rewrites | Real upload and existing resume presence; builder and AI reading labeled Coming soon; no simulated success |
| candidate.profile.tsx / candidate-prefs.ts | Shared Retail/Office defaults; verified phone; fake channel state, work-mode defaults and 85% hint | Own preferred_categories state from saved profile; fake channels/verification and unsupported preferences removed |
| candidate.whatsapp.tsx / whatsapp.ts / alert-prefs.ts | Fake candidate ID, timed reply, JOIN activation, Active state, local alert preferences | WhatsApp alerts coming soon; no placeholder number or verification workflow rendered |
| candidate.alerts.tsx | Old fixtures already disconnected | Only my_job_alerts / update_my_job_alert and real create_job_alert; account email only |
| candidate.messages.tsx / mocks/candidate-portal.ts | Sample employer conversations | Soon page |
| candidate.interview.$jobId.tsx / prescreen.ts | Canned transcripts, fallback sample job and fake submitted answers | Soon page; no recorder or fake completion |
| employer.prescreening.$jobId.tsx / prescreen.ts | Sample job, used allowance, interview scores, recordings and comparisons | Soon page |
| employer matches/candidates/messages/recruit/clients | Legacy candidate pools, fabricated rankings and outreach | Already Soon pages; preserved without fixture reads |
| employer-account.ts | Two credits, two sample clients, 12 interviews used | Empty defaults; account settings cannot imply credits or interview usage |
| admin.prescreening.tsx | Sample interview table and usage metrics | No interviews yet; settings/central pricing controls retained (settings remain local previews) |
| admin subscriptions/featured/alerts/analytics/ai-content/reports/messages/sensitive | Synthetic plans, clicks, opt-ins, charts, users and moderation records | Soon reporting/moderation pages; real Overview, Jobs, users, Applications and Audit log remain |
| admin.markets.tsx | Synthetic candidate counts, unmapped jobs and WhatsApp groups | Read-only configured markets and real active non-sample job counts |
| admin.categories.tsx / category-admin.ts | Fixture job counts and fake Other employer descriptions | Live non-sample facets; fake Other report list removed; category configuration retained |
| candidate.contacts / employer.team / admin.candidate-access | Hidden sample contact, member and access arrays | Removed arrays; Soon pages retain URLs |
| index.tsx / home-config.ts | 12,000+ claim, fixture category/market counts, sample people/shortlists/matches and WhatsApp phone | Claim and examples removed; active non-sample counts and honest email/AI Soon wording |
| hero-home-teal.png | Baked-in 12,000+, 3X faster hiring and Bookkeeper example | Displayed artwork replaced with clean transparent man/laptop; no numeric/sample cards |
| PublicLayout / AuthLayout | Fake match cards, users, counts; Join WhatsApp and All systems operational | No sample records; email alerts and Soon wording; status claim removed |
| signup/login/forgot-password/setup-company | you@example.com and Lakewood Home Furnishings placeholders | Neutral Your email address / Your company name |
| db/jobs.ts / companies.ts | Sample database listings available on public pages | Public job lists, details, home, companies and facets exclude is_demo; employer lists exclude samples; no deletion |
| query-cache.ts | Public persisted cache could restore old sample data | Public cache version bumped; private dashboards/saves remain non-persisted |
| markets.ts autocomplete | Fabricated ZIPs, street numbers and fallback Lakewood address | Known ZIPs or empty; configured community suggestions only; no invented streets |

## Full fixture catalogue retained offline

`src/mocks/` contains: types.ts, format.ts, index.ts, jobs.ts, companies.ts, candidates.ts, applications.ts, matches.ts, messages.ts, notifications.ts, candidate-portal.ts, employer-portal.ts, admin-portal.ts, admin-moderation.ts, markets.ts and market-coords.ts.

- jobs/companies: old synthetic marketplace listings and companies.
- candidates/applications/matches: sample identities, applications, candidate pools, rankings and reasons.
- candidate-portal: Mukut/mukut@example.com, saved rows, alerts and conversations.
- employer-portal: sample employer/jobs, matched applicants and example emails.
- admin-portal: generated users, jobs, applications, subscriptions, featured metrics, opt-ins, AI excerpts, reports and location metrics.
- admin-moderation: sample reports, sensitive excerpts, conversations and audit history.
- messages/notifications: old scripted messages and notification events.
- markets/market-coords: required 80-community taxonomy and approximate coordinates; legacy fixture-only count helpers remain unused by live pages. Synthetic ZIP/address suggestions removed.
- seed/demo-data.json: offline seed fixture; not applied or modified.

Legacy fixture-backed cards (JobCard, CandidateCard, CandidateProfileSheet, MatchBadge, MessagesInbox, Testimonials, OnboardingModal) and helpers (prescreen, recruit, employer-contact, candidate-privacy, alert-prefs) remain disconnected from content screens. The in-memory audit helper no longer seeds sample history. Static categories, pricing, market names and prescreening policy values are configuration, not user records.

## Verification and limits

- 151 tests passed before the final copy/config refinements; final test total recorded in the changelog/tracker.
- Public home/jobs/locations/categories/login checked at 375px: no sideways scroll; no browser errors.
- Signed-out Save heart opens a sign-in prompt; no write occurs without a user (tested).
- Read-only inspection confirmed actual seeker_dashboard/employer_dashboard definitions and the employer 50-summary cap.
- Authenticated dashboard, upload and save readback checks are unavailable for this external unmanaged Supabase project. No test credentials were requested or simulated sessions used.
- Existing database admin sample-management controls remain available; database demo rows were not deleted. Operational admin views may explicitly inspect those marked rows.
- Existing non-demo audit/test jobs in the database are real stored rows; their titles were not guessed at or filtered by name.

## Resume calls

The removed “AI reads your uploaded resume” simulation called no API, RPC, or AI service. It used preset arrays and timed text replacement. Real uploads still use the existing ResumeUploadBox/storage helper and persist resume_path through upsertMyCandidateProfile.