# Intro video announcement and notify reference
- [x] Add public-only announcement, seven-day dismissal, and keyboard-accessible video dialog.
- [x] Verify phone/desktop size, fallback, keyboard controls, playback and all close/reset methods; 15 targeted tests pass. Full suite: 760 pass, 3 pre-existing unrelated failures.
- [x] Apply exactly the requested notify reference edits; no deployment.
- [ ] Owner to supply public/videos/jobsanytime-intro.mp4 and jobsanytime-intro-poster.jpg; real intro content unverified.

# UX-58 Main site address
- [x] Set staging.jobsanytime.net fallback; retain VITE_SITE_URL support and unchanged noindex/robots/domain routing.
- [x] Confirm live sitemap already uses staging.jobsanytime.net for all 284 URLs.
- [x] 29 tests pass; live Jobs canonical/og:url and WebSite JSON-LD use staging; noindex retained; no VITE_SITE_URL override configured.

# UX-57a Employer help tours
- [x] Lightweight tour engine with per-user/version first-visit memory and safe dismissal.
- [x] Shared header help menu and employer guides linked to real page elements.
- [x] 717 tests pass; isolated 375/1440px readiness/delay, hidden-step skips, replay, role guides, identity/version and cleanup checks; no backend changes.
- [ ] Real signed-in employer page readback: user-managed Supabase session unavailable.

# UX-56 Search suggestions
- [x] Shared public suggestion RPC, debounced query and keyboard-accessible dropdown on Home and Jobs.
- [x] Category/title navigation preserves location and existing listing readers.
- [x] 702 tests pass; live signed-out title/category selection and empty/dismissal states verified; 375/1440px dropdown checks pass without overflow or browser errors.

# UX-55 Profile presentation
- [x] Shared blue header, cards, timeline, skills, shaped skeletons and reduced-motion entrances.
- [x] Own profile, employer applicant/profile panels and admin seeker details; preserved existing data/actions.
- [x] 693 tests pass; isolated 375/768/1440px own editing/save, employer actions/resume, admin resume and loading checks; preview build clean.
- [ ] Real signed-in saves and employer/admin readback: user-managed Supabase session unavailable.

# UX-54 Optional job seeker photos
- [x] Shared permission-filtered photo batches and initials fallback.
- [x] Browser crop/upload/replace/remove and optional strength item.
- [x] Requested employer/admin lists and job seeker header menus.
- [x] 689 regression tests pass; isolated 375px/1440px upload/crop/replace/remove and broken-image fallback checked; preview build clean.
- [ ] Real signed-in upload and employer/admin readback: user-managed Supabase session unavailable.

# UX-53 Admin resume access
- [x] Applications batches resume paths and filenames; Job seeker details reads filename.
- [x] Shared outline resume action and phone full-screen right sheet reuse existing viewer.
- [x] Six regression tests pass; isolated 375px/1440px sheet opens/closes/reopens without overflow or browser errors; preview build clean.
- [ ] Real signed-in admin resume readback: user-managed Supabase session unavailable.

# Homepage images and logos
- [x] Replace cropped logo icons with complete supplied wordmarks; contain every logo.
- [x] Keep hero photo unobscured with badges below it on all screen sizes.
- [x] All 17 logos loaded at 375/393/768/1024/1440px; no overflow or browser errors; pause/play and reduced-motion scrolling checked; 8 existing tests pass.

# Posting page redesign
- [x] Blast 3-pack matches the clean bordered package cards with a prominent price and buy button.
- [x] Clear option groups; integrated package comparison; focused job/order summary; preserved posting rules.
- [x] 375px/1337px isolated choice/terms/pack/trial interactions; phone summary shortcut; 70 regression tests; actual guest form and employer sign-in guard checked.
- [ ] Real signed-in posting/payment readback: user-managed Supabase session unavailable.

# UX-52 Package structure
- [x] Live package labels, includes and interview counts everywhere.
- [x] Monthly trial/verification flows and admin verification/access controls.
- [x] Free contact allowance across search, matches, profiles and AI Recruit.
- [x] 672 regression tests; isolated 375px/1414px posting/verification and real Home/admin guard checks; tracking.
- [ ] Real signed-in checkout/contact/admin readback: user-managed Supabase session unavailable.

# UX-50c Trial display
- [x] Trial progress uses Free trial, never Paid.
- [x] Recruiter main action and summary follow existing employer trial status without reopening positions.
- [x] 641 tests pass; visitor recruiter path checked at 375px/1337px; tracking updated.
- [ ] Real active/ended employer trial navigation and job progress readback: unmanaged Supabase account session unavailable.

# UX-50b Bulk paste messages
- [x] Friendly per-card checks and field highlights; skip invalid cards while saving others.
- [x] Preserve AI defaults with a missing-type/arrangement reminder; readable save errors.
- [x] 636 tests pass; 375px/1337px reminder and recovery checks pass; tracking updated.
- [ ] Real signed-in Save all/readback: unmanaged Supabase account session unavailable; validation/save continuation covered by unit tests.

# UX-48 Weekly jobs email
- [x] Public unsubscribe page with UUID validation and one-call guard.
- [x] Shared weekly email switch for seeker and employer Settings using existing RPCs.
- [x] 624 regression tests pass; invalid-token checks at 375px/1337px and simulated success/navigation pass; tracking updated.
- [ ] Real unsubscribe token and signed-in preference save/readback: no valid token supplied; unmanaged Supabase account session unavailable.

# UX-50 Recruiter trial
- [x] Public recruiter page and audience links; sign-up/company return flow.
- [x] Trial question/status and single-job trial posting.
- [x] Bulk paste, editable jobs, recoverable drafts and per-job trial submission.
- [x] Employer/admin trial labels and company trial details.
- [x] Tests, 375px checks, tracking and commit.

- [ ] Signed-in trial activation, company return, draft saves/submissions and admin readback: unmanaged Supabase session unavailable.
- [ ] /recruiters sitemap entry: backend function changes prohibited; public route and navigation links are complete.

# UX-47 Round-2 audit fixes
- [x] Billing: completed-payment history, Finish payment, plan-first final step, Terms link and test-only card hint.
- [x] Statuses: shared employer labels/counts, no-live-jobs wording and seeker paused/closed wording.
- [x] Seeker: All default/closed notice, role-aware Home actions, saved resume filename, screening note and job match detail.
- [x] Employer: status-change confirmation, applicant location, labelled company fields and agency-only Clients.
- [x] Phones: hide floating Post action on posting forms, safe list padding and no 375px overlap/overflow.
- [x] Public: startHiring footer, populated areas, consistent market names, one Home location input, Remote filters and no fades.
- [x] Tests, 375px/desktop checks and tracking docs.

# UX-46 Audit fixes part 2 (P2)
- [x] 1 Area groups (Brooklyn, Monsey area, Lakewood area…), group links to /jobs with heading; live-count popular areas/categories on Home and footer.
- [x] 2 Help: admin questions only for signed-in admins.
- [x] 3 Featured badge on featured cards (honest Home heading); one breadcrumb separator.
- [x] 4 Page-shaped skeletons for /employers and /categories; scroll reveals move only, never grey.
- [x] 5 Job Alerts dialog Category/Location pickers; envelope icon in footer.
- [x] 6 Similar jobs hides invalid cards.
- [x] 7 /terms and /privacy from src/content files, linked in footer, sign-up and Apply.

# UX-45 Audit fixes part 1 (P0 + P1)
- [x] 1 employer_label shown instead of company name (cards, job page, similar, saved, JSON-LD); no company link for it.
- [x] 2 /jobs?q= relevance order: title matches, description matches, newest; no featured pinning with q.
- [x] 3 /jobs URL state merge, no empty values, no blank chip, Remote = arrangement filter, counts hidden when filtered, footer links navigate.
- [x] 4 Lightweight logo (light/dark, header + footer).
- [x] 5 WhatsApp button placement/hiding + mobile menu and footer link.
- [x] 6 Mobile /jobs compact search line, skeleton count, 2-line titles, Save in card footer.
- [x] 7 /employers heading visible on phones.
- [x] 8 Solid sticky header and dialog backgrounds.
- [x] 9 Mobile menu safe area, hero eyebrow, featured pill spacing, banner gaps.
- [x] 10 Accessibility: skip link, focus rings, contrast, homepage search labels + line.
- [x] 11 Forms: login/signup state reset; Job Alerts inline errors.
- [x] Tests, Lighthouse before/after for / and /jobs, tracking docs.

# UX-43 Employer path (headcount popup + guest Post a Job)
- [ ] startHiring(): headcount popup (1-10 + Skip) -> localStorage ja_hiring_headcount -> /employer/jobs/new or /post-a-job.
- [ ] /post-a-job public page sharing the employer job form; same draft key; Submit -> employer sign-in/up with saved-job note.
- [ ] Return to /employer/jobs/new?from=guest with the draft restored and final (prices) step; company setup in between.
- [ ] Send set_hiring_headcount once after sign-in; admin Employers shows "Hiring need: N" with date.
- [ ] AI writer 429 message + "Sign in to keep using AI" link for visitors; tests; 360/390 checks.

# UX-42 Homepage + Resume Hub + Job seeker page + Recruiter sign-up
- [x] Navy-to-teal hero + header, rotating headline, two big buttons, startHiring helper.
- [x] Resume Hub /resume with ?start= handling; Upload resume links point to /resume.
- [x] "Who are you?" popup (lazy) + permanent cards; /job-seekers page; Recruiter sign-up option.
- [x] Employer list + TorahAnytime note on homepage and /employers; tests added.
- [ ] Visual checks, Lighthouse after, tracking docs.
- [ ] Sitemap entry for /job-seekers: the sitemap is the backend sitemap function (no edge function changes allowed).

## UX-39 Free employer contact
- [x] Remove contact upgrade prompts while keeping server permissions and masked names.
- [x] Clarify admin paid-post match switch; 499 tests passed; tracking updated.
- [ ] Live employer Message/Invite readback: external unmanaged Supabase session unavailable.

# Featured flag above job cards
- [x] Amber "Featured" flag sits above the card's top edge (public cards + seeker cards); pill removed from the badge row.
- [x] Cards reserve room for it; checks at 1280px and 375px show no crowding of the logo, title or the card above.
- [x] 453 tests passed; no database changes.

# UX-31 app shell + navigation
- [x] White sticky sidebar (248px) with grouped nav, workspace badge, employer Post a job, bottom user card; icon rail 1024-1279 with remembered toggle.
- [x] Top bar 64px: page title + breadcrumb, Ctrl/Cmd-K command palette, bell, avatar menu; no separate sign-out icon.
- [x] Nav groups per role (employer / job seeker / admin); hidden features stay hidden.
- [x] Mobile bottom tabs (4 + More sheet) with safe-area padding; employer floating post button above tabs.
- [x] Every workspace page inside PageContainer starting with PageHeader; no duplicated workspace text.
- [x] Skip link, aria-current, lazy palette/sheet; checks at 375, 768, 1280, 1440.
- [ ] Signed-in workspace readback (real data, chat and resume screens): external unmanaged Supabase session unavailable.

# UX-30 design foundation
- [x] Token scale: brand 50-800, slate neutrals, soft semantic pairs, radius 8/12/16, shadows, type scale.
- [x] Core components restyled: button, badge, input/textarea/select, card, tabs, dialog/sheet, toasts.
- [x] Shared src/components/app set: PageHeader, PageContainer, StatCard, EmptyState, DataList/DataTable, SectionCard, skeletons.
- [x] Global patches removed (pill rule, workspace min-height rules) with shared coarse-pointer touch rule.
- [x] Native selects replaced with the shared select (filter panel, jobs search, alerts, recruit brief).
- [x] /dev/ui gallery: admin-only, noindex, unlinked; every variant plus phone checks at 375px.
- [x] 453 tests passed; phone job-card titles no longer collapse to one letter; category labels wrap.
- [ ] Signed-in employer dashboard readback at 1440px: external unmanaged Supabase session unavailable.

# UX-17b short receipt reference
- [x] Shared JA- plus last-eight uppercase formatter; copy-full-ID controls in receipts and billing history; emails unchanged.
- [x] 34 payment tests passed; shared copy/display control verified at 375/1280px with Copied toast and exact full-ID clipboard; admin health references included.
- [ ] Signed-in receipt/history readback: external unmanaged Supabase session unavailable.

# UX-22b company filters
- [x] Scope recruit live jobs and agency client lists/keys to the employer company; update every list caller.
- [x] Ignore foreign job URL selection; Clients page uses the existing overview RPC rather than the list reader and needs no caller change.
- [x] 23 regression tests passed; every list caller passes company ID; preview compilation clean; tracking updated.
- [ ] Signed-in list readback: external unmanaged Supabase session unavailable.

# UX-28 subtle animations and social links
- [x] One-shot home reveals; instant hero; desktop-only shared card lift and tiny button press; instant reduced-motion states.
- [x] Empty social configuration and validated HTTPS-only footer links without empty space.
- [x] Seven contact tests; desktop/375px/reduced-motion reveals and instant hero; no overflow or console errors; initial browser CLS 0.

# UX-27 SEO pass
- [x] Central site URL; loader-backed SEO overrides and canonical tags; admin SEO editor.
- [x] Server-render category/subcategory/location jobs and internal links; image and font speed improvements.
- [x] SEO tests, real first-HTML/public navigation and isolated mobile editor verification; staging noindex and robots unchanged.
- [ ] Real signed-in admin SEO save/readback: external unmanaged Supabase session unavailable.

# UX-26 Admin AI content
- [x] Track generated/rewritten descriptions through posting/editing and copied jobs; add admin-only AI-written chips.
- [x] Live AI content feed and usage tabs using validated existing RPCs; links, retry, empty/error states.
- [x] 39 targeted tests and isolated 375px/desktop feed, tabs, usage and expansion checks; tracking.
- [ ] Real signed-in admin and employer readback: external unmanaged Supabase session unavailable.

# UX-25 Home featured jobs
- [x] Limit nationwide top-ups to Featured posts; preserve nearby order and empty state; guard saved-area storage.
- [x] Update nearby/nationwide job-selection tests and tracking.

# UX-24 posting retries
- [x] Expose the draft hook's read-only checkout ID; update same-company unpaid drafts for paid/plan/pack retries; preserve free posting and applications email.
- [x] Add reuse versus create decision tests and update tracking.
- [ ] Real signed-in posting retry readback: external unmanaged Supabase session unavailable.

# UX-23 agency clients
- [x] /employer/clients live for agencies: overview cards, add/edit/archive/restore/delete, archived section; non-agencies see a note.
- [x] Client select on Post a job (?client= preselect) and Edit job; client chip + Client filter on Your jobs; 407 tests pass.
- [ ] Real signed-in agency readback: external unmanaged Supabase session unavailable.

# UX-22 real AI Recruit
- [x] Live /employer/recruit: Find candidates (recruit-ai chips, editable experience/skills) and Your outreach (funnel + contacts).
- [x] Deleted recruit mock/store; 25-cap selection, {first_name} preview, confirm send, skipped toasts; 400 tests pass.
- [ ] Real signed-in recruit readback: external unmanaged Supabase session unavailable.

# UX-21 referrals
- [x] Referral fields, badges, personal links and 30-day application attribution.
- [x] My referrals, employer payouts and admin settings/actions using existing RPCs only.
- [x] Applicant chips/hire confirmation; 393 tests pass; simulated 375/1280px checks and tracking.
- [ ] Real signed-in referral and payout readback: external unmanaged Supabase session unavailable.

# UX-19d real PDF preview
- [x] Real PDF canvas preview with debounce, retry, page status and continuous AI proposal sheet.
- [x] Design controls for fonts, custom colour and one-page fit; preserve autosave and download.
- [x] 34 targeted tests; isolated 375/1440px PDF rendering and Design checks; public-page lazy PDF loading checked; tracking updated.
- [ ] Real-account server PDF readback: external unmanaged Supabase session unavailable.

# Sitewide pill visibility
- [x] Stronger shared text-pill borders and fills; distinct selected resume shortcuts.
- [x] Isolated resume navigation at 375/1440px and live public jobs at 375/1280px: no horizontal overflow; preview clean.

# UX-19c resume editor leftovers
- [x] Sticky section navigation with completion checks and active-section tracking.
- [x] Compact auto-growing bullets with keyboard insertion/deletion and threshold counters.
- [x] 27 targeted tests and isolated 375/1440px interaction checks; tracking updated.
- [ ] Real-account save readback: external unmanaged Supabase session unavailable.

# UX-19a and pinned dashboard sidebar
- [x] Complete UX-19a toolbar, template/accent picker, Download menu, paper preview/zoom, collapsible sections and strength card using the supplied brief.
- [x] 361 tests; isolated 375px, 768px and 1440px layouts; template autosave, sticky preview and proposal-only AI review checked.
- [ ] Real-account save/download and PDF visual parity: external unmanaged Supabase session unavailable.
- [x] Pin the shared dashboard sidebar including logo and menu, with viewport-height internal scrolling.
- [x] Verify sidebar scroll behavior and update tracking; isolated shared layout remains pinned after 1200px scroll.

# Notification read / unread (UX-17)
- [x] Shared row controls, optimistic lists/count with rollback, mark-all and cross-tab refresh.
- [x] 336 tests and 375px touch / 1280px simulated browser checks; tracking.
- [ ] Real-account RPC readback: external unmanaged Supabase session unavailable.

# Credit spending + low-credit alert (UX-16d)
- [x] Overview/Spending/History tabs, stats, per-job spending, balance-after, Show more, CSV download.
- [x] Low-credit alert setting and amber banner on Billing + dashboard; tests and tracking.
- [ ] Signed-in credit data readback: external unmanaged Supabase session unavailable.

# Credit receipt + Billing wording (UX-16c)
- [x] Credit receipts parse and render (no job rows, balance box, billing/jobs buttons); friendly receipt error state.
- [x] Billing subtitle, Details column, "Added to interview credit"; Used for history labels and mobile cards; tests and tracking.
- [ ] Signed-in credit/job receipt readback: external unmanaged Supabase session unavailable.

# Custom credit amount (UX-16b)
- [x] "Other amount" with whole-dollar input, server min/max hint, live interview estimate, amount_cents checkout.
- [x] Desktop row / mobile 2×2 grid layout; 322 tests and tracking.
- [ ] Signed-in billing visual check at 375/1280px: external unmanaged Supabase session unavailable.

# Admin polish (UX-15b)
- [x] Pricing history fallback; singular/plural counts; screening mode and duration.
- [x] Row-scoped sensitive message masking/reveal; compact email errors and test label.
- [x] 317 tests and 375/1280px simulated checks; tracking.
- [ ] Real-account verification: external unmanaged Supabase session unavailable.

# Admin real data (UX-15)
- [x] Live public categories and prices; reactive config and checkout amount; real public reads verified.
- [x] Real category/pricing editors and history; attention card/sidebar badge.
- [x] Health and reviewed messages; activate Featured/Alerts/Screening; read-only markets.
- [x] Tests, 375/768/1280px simulated admin checks and tracking.
- [ ] Real signed-in admin save/retry/readback: external unmanaged Supabase session unavailable.

# Job seeker workspace polish
- [x] Group navigation and merge Profile & resume; changed-only save and alert list-first form.
- [x] Dashboard profile progress and truthful next steps; shared actionable job cards.
- [x] Application cards, filters and safe actions; applied invites and decline confirmation.
- [x] Tests, 375px/768px fixture checks and tracking.
- [ ] Alert Pause: existing update_my_job_alert supports frequency/unsubscribe only; backend changes prohibited.
- [ ] Real signed-in readback: external unmanaged Supabase session unavailable.

# Employer presentation polish
- [x] Applicant identity and aligned desktop/mobile rows; sidebar order.
- [x] Screening setup cards and aligned comparison matrix.
- [x] Real-data attention items and recent applicants; 294 tests and tracking; fixture layout checks.
- [ ] Signed-in readback: external unmanaged Supabase session unavailable.

# Interview experience polish
- [x] Candidate preparation, countdown recorder, review and success screens.
- [x] Interview reminders; employer rating bars, playback speeds, quote highlights and detail navigation.
- [x] Tests, fixture desktop/mobile and simulated recorder/results checks, tracking.
- [ ] Real signed-in upload/submit readback: external unmanaged Supabase session unavailable.
- [ ] Automatic interview-link email: no existing backend email-link action; Copy link is available.

# Your jobs redesign
- [x] Paginated employer_jobs_page reader, compact cards, URL search/sort/tabs/pages, loading and empty states.
- [x] Applied closed-job labels and candidate-only detail fallback; 275 tests; isolated desktop/375px search/sort checks; tracking.
- [ ] Real signed-in employer/candidate readback: external unmanaged Supabase session unavailable.

# Interview results, compare and tips (part C)
- [x] Results tab with status order, mini scorecards and 15s polling; detail sheet with signed-URL players; compare 2-3; applicants panel line; seeker debrief tips.
- [x] Tests and tracking documentation.
- [ ] Signed-in results/compare/debrief readback: external unmanaged Supabase session unavailable.

# Candidate interview page (part B)
- [x] Session route, written mode with drafts, AI intro/device check/consent, recorder with retakes/follow-ups/resume, done screen.
- [x] Applications interview links and post-apply Start prompt; tests and tracking docs.
- [ ] Signed-in interview run (record, upload, follow-up, submit): external unmanaged Supabase session unavailable.

# Employer interview setup (part A)
- [x] Real setup RPCs, question editor and explicit AI suggestions; Results placeholder and email redirect.
- [x] Job actions/badges, edit/completion links and public interview information.
- [x] Tests and tracking documentation.
- [ ] Signed-in save/readback and AI suggestion: external unmanaged Supabase session unavailable.

# User-friendliness pass
- [x] Hide unfinished features; consistent names and statuses; grouped admin menu.
- [x] Real-data dashboard checklists; safe display names; contextual help and /help.
- [x] Tests, mobile Help check and tracking documentation.
- [ ] Signed-in checklist completion/readback: external unmanaged Supabase session unavailable.

# Navigation performance
- [x] Real messaging (employer + seeker inboxes, contact buttons, admin flagged list) on existing RPCs; 214 tests pass.
- [ ] Signed-in messaging readback (send/receive live, block, status from chat, flagged note): external unmanaged Supabase session unavailable.
- [x] Employer matching, candidate search and seeker invites on existing RPCs; shared candidate card and invite dialog; 5 tests pass.
- [ ] Signed-in matching/search/invite readback (incl. free-post cap and locked state): external unmanaged Supabase session unavailable.
- [x] Email-code sign-in/signup and optional passwords in all three account settings; preserves role redirects and recovery; 22 tests and mocked public flow checked at desktop/375px.
- [ ] Real email-code delivery, authenticated onboarding and optional-password sign-in readback: external unmanaged Supabase session unavailable.
- [x] Final job-list pass: card-only reads, hourly-stable filters, shared five-minute counts, delayed serial detail prefetch; real signed-out browsing flow measured 8 API requests.
- [x] Hook-order recovery: named job component and root refresh remount; zero hook lint violations; 11 tests and public navigation pass.
- [x] Performance pass: central session/provider; shared RPC reads; scoped query keys/loading; public before/after measurements and 170 tests; report in docs/performance-pass.md.
- [ ] Authenticated performance request traces and repeat timings: external unmanaged Supabase session unavailable; report labels estimates and budget exceptions.
- [x] Audit fixes: applicant/viewed counts; public sorting/alerts; salary checks; billing receipts/resumes; greeting/copy; 164 tests and public browser checks.
- [ ] Signed-in audit readback (applicants/status, salary form and billing/resume): external unmanaged Supabase session unavailable.
- [x] Inventory visible sample sources; replace account fixtures with dashboard RPCs/saves and Soon states; real public counts.
- [x] Cleanup tests/public flows and inventory/tracking; 152 tests passed, public 375px views and signed-out Save verified.
- [ ] Authenticated dashboard/save/upload readback checks: external unmanaged Supabase session unavailable.
- [x] Correct confirmed-payment payload/fallback; shared job tracker, status tabs/counts, paid highlight and private preview.
- [x] Payment/status tests and tracking updates; 46 tests passed; receipt fixture desktop/mobile/print checked.
- [x] AI writer notices, selected location sync and collapsed separate lists; 20 tests passed; isolated location interaction verified.
- [x] Payment result pages, print receipt and legacy redirects; rejection/resubmit and admin reasons.
- [x] Payment/rejection tests and tracking updates; receipt fixture checked on desktop/mobile/print.
- [ ] Authenticated payment response/Stripe and rejection click-through: external Supabase session unavailable; actual receipt payload unverified.
- [x] Autosave post/edit forms and application notes; recover steps and AI history, guard pending saves, clear on confirmed success.
- [x] Autosave tests and tracking documentation; browser storage reload verified.
- [ ] Signed-in autosave form/Apply/Stripe checks: external Supabase session unavailable.
- [x] Demo-safe employer plans, unfinished feature pages and real notification counts; no database changes.
- [x] Immediate progress and route-specific skeletons; 150ms entrance.
- [x] Idle/intent code preloading and public data prefetch.
- [x] Query defaults, public-only persistence and mutation refresh.
- [x] Font/image loading improvements.
- [x] Tests, signed-out slow-network checks and tracking docs.
- [ ] Production bundle comparison: needs before/after production artifacts, unavailable here.
- [ ] Signed-in slow-network checks: external Supabase test session unavailable.
- [x] UX-29 social links + open candidate search with contact gate
- [x] UX-31b darker Post a job green, WhatsApp button placement, security findings marked intended
- [x] UX-32 employer workspace page pass (shell width/breadcrumb/sidebar, dashboard, jobs, applicants, find candidates, recruit, billing, skeletons)

## UX-33 Seeker workspace pass
- [x] Home layout + Next steps
- [x] Applications tabs, tips sheet, … menu
- [x] Shared job card, tabs, invites, profile, alerts, other pages, screenshots

## UX-34 Admin pass
- [x] Seeker fixes (alerts Instant|Daily, category names + test; no employer preview exists)
- [x] Overview, Jobs sheet, People sheet
- [ ] Reports/Messages/Sensitive/AI content sheets, Money tables, Content/System pages, Audit log filters, Analytics cards

## UX-35 Role-based menus + stages
- [x] Menu config with visible rules, new labels, live badges, workspace switch
- [x] Account button in top bar
- [x] Full width; side column on Profile, Company, Settings, Billing
- [x] Post a job side column (done in UX-37)
- [x] Live Needs your attention, mark seen, New dots
- [x] Applicant stages, Activity, seeker timeline
- [x] Seeker fixes (stray icon, strength tip, profile side column)

## UX-37
- [x] Billing layout, pack card, promo hint
- [x] Promo on receipts/history
- [x] Admin Payments page (UX-37b)
- [x] Public header/footer signed-in
- [x] Remove user
- [x] Special offer group
- [x] Jobs ending soon
- [x] Single timeline request
- [x] Post a job right column

## UX-42
- [x] Hero, rotating headline, Who are you popup + cards, Resume hub, /job-seekers, recruiter signup, logos
- [ ] Add /job-seekers to sitemap: sitemap is a backend function; needs owner approval
- [ ] Signed-in resume upload auto-open: external Supabase session unavailable

## UX-43
- [x] How many employees prompt, headcount send after sign-in, public /post-a-job shared form, guest hand-off, admin hiring need, AI limit sign-in link, tests
- [ ] Signed-in hand-off readback (sign-in → final step, headcount saved): external Supabase session unavailable
