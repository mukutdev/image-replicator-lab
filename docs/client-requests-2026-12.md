# Client requests — Dec 2026 (direct code changes, no Lovable credits)

## HANDOFF — read this first if you are a new Claude session / new account
- Lovable project: "Pixel Perfect Display" = JobsAnytime (lovable.dev/projects/392c7ab6-ab46-4ac5-a680-10c6d26c2683)
- GitHub repo: mukutdev/image-replicator-lab, branch `main` (two-way synced with Lovable; pushes show up in Lovable in ~1 min)
- Work method: clone repo → edit → commit → `git push origin main`. No Lovable chat (saves credits).
- Rules: read AGENTS.md; never force-push/rebase pushed commits; existing design system only; one small item per commit;
  DB changes = apply_migration + copy SQL to docs/sql/; edge functions = deploy + copy to docs/edge/<name>/; update THIS file + docs/CHANGELOG.md in every commit.
- Mukut wants: checklist first, one small change at a time, show it, then continue. No big-bang changes.
- Build check: `bun install` was blocked by the network proxy in the first session, so tsc/tests were not run.
  Changes so far are small text/className edits. Run `bun install && bunx tsc --noEmit && bun test` if possible.
- Copy of this file also lives in the claude.ai Project "JobsAnytime" docs (claude/client-requests-2026-12.md).

**NEXT STEP:** ALL Batch B items built (Dec 3). Left: Mukut tests in preview (see TEST lines), switch on Google sign-in + chat assistant when ready, B7 gap (b) below. Old plan line was: B3, B10, B7 phase 3. Mukut said (Dec 3, 21:17) "do everything" → continue without stopping between items, still one item per commit.

**B5/B6 UI (all DONE):** (1) DONE 2026-12-03 — pack_5 $350 + pack_10 $650 rows inserted (migration "pack_sizes", docs/sql/2026-12-03_pack_sizes.sql); pack_3 is still first/default. (2) DONE 2026-12-03 — pack card on Post a job (PostingCheckout) and Billing (PlanBilling PackSection) has a "3 posts · 5 posts · 10 posts" switch (new PackSizePicker.tsx, existing ToggleGroup); price, per-post, savings and benefit lines follow the chosen pack; Buy sends the `pack` key. Needed DB fix first: employer_plan() picked the first pack by sort_order only (all packs = 3, so random) → migration "employer_plan_packs" (docs/sql/2026-12-03_employer_plan_packs.sql): offers.packs (all, company price applied) + offers.pack = first by sort_order, quantity. NOTE for (3): employer_plan offers.plans still show LIST plan prices (no company price) — fix when doing the per-company editor. (3) EDITOR DONE 2026-12-03 — Admin → Employers → open an employer → "Special offer for this employer" box → Custom prices → Set prices: dialog with Job posts / Packs / Monthly plans, list price shown, box per row (empty = list), Save / Reset per row (toast; server audit price.override_set/cleared). Files: src/lib/admin-company-prices.ts, src/components/admin/AdminCompanyPrices.tsx, AdminUsers.tsx. (3b) DONE 2026-12-03 — migration employer_plan_company_prices (docs/sql/2026-12-03_employer_plan_company_prices.sql): offers.plans price = private.price_for; PlanBilling plan cards now use the server price (was overwritten by the public list price). (4) DONE 2026-12-03 — admin.pricing.tsx: every pack_* row under "Packs" (sorted 3, 5, 10) with its "N Blast posts · never expires" line. Then B1, B2, B3, B10 with the defaults below, then B7 phase 3 (who-did-it names).

## Decisions taken by Claude (Mukut said "do what you think best, we can update") — 2026-12-03
- B6 packs: add 5-pack $350 ($70/post) and 10-pack $650 ($65/post), next to the 3-pack $225. Prices editable in Admin → Pricing.
- B5 custom prices: admin sets a per-company price for posts (Blast/Advanced), packs and monthly plans; empty = list price. Interview credit/add-ons not overridable.
- B7: team members can still pay for a single job post; credit, packs, plans, cancel/resume and card portal are owner-only (server-enforced since payments v15).
- B2: (changed while building, literal reading of the request) the first 5 NEW resumes each day (New York day) are held: for 24h only Premium employers (+ admins) can find, match, invite or message them; then everyone. Easy to change: count 5 lives in private.tg_resume_hold.
- B1: Bomb package = one-time $249: Advanced (Featured) post + 2 extra WhatsApp blast rounds. Premium gets 4 Featured posts/month (resets each billing period).
- B3: Google sign-in button behind a feature switch (off until Google is enabled in Lovable Cloud auth).
- B10: assistant answers site/help questions and can suggest live jobs; capped (e.g. 20 messages/visitor/day); behind a feature switch.
- Mukut still to test in preview: B4, B7, B8, B9 (build not verifiable here: no package install, Chrome extension offline).

## Database access (found 2026-12-03)
- Supabase project "jobsanytime web app", id `gipkdgvikgcgrvajruoj` (Lovable Cloud). Reachable via the Supabase connector (execute_sql / apply_migration).
- NO supabase/migrations folder in the repo — DB changes go through apply_migration; save each SQL also as docs/sql/<date>_<name>.sql in the repo so it is tracked.
- Pricing tables: public.price_settings (post_standard Blast $89, post_featured Advanced $149, pack_3 $225, plans employer_monthly $199 / recruiter_pro "Agency" $450 / recruiter_agency "Premium" $799, addons, credits); public.plans (limits/features per plan).
- employer_posting_options() now returns pack.offers (all packs) + company prices (since migration prices_packs_overrides).
- Plan posts are never Featured today; there is no monthly Featured quota anywhere → B1 "Premium 4 Featured/month" is new backend work.
- No resume-hold logic exists → B2 is new backend work.
- Backend code (Supabase edge functions) is NOT in the repo: 21 deployed functions incl. payments, stripe-webhook, admin-users, candidate-search, notify, apply-auth-config. Read with get_edge_function; any change = deploy_edge_function (save a copy under docs/edge/<name>/ in the repo first).
- payments fn: Stripe Checkout; prices from price_settings; promo codes are made in the Stripe dashboard (allow_promotion_codes) and recorded on payments.promo_code/discount_cents → B4 admin page = list/create/disable Stripe promotion codes via a new payments action.
- create_pack_checkout always uses the first pack row → B6 needs a `pack` key param + all packs in employer_posting_options + UI cards.
- company_members table already exists (company_id, user_id) and every payment/job check uses it → B7 Team builds on it (add role + invites).
- admin-users fn exists → B8 likely extends it.
- Build check blocked: bun/npm installs denied in this sandbox. Verify each push in the Lovable preview instead.

## Questions sent to Mukut (2026-12-03) — answered with "do what you think best" → see Decisions above
1. Bomb package: price, what's inside, one-time or monthly?
2. B2 "max 5/day": per Premium employer, or 5 held resumes site-wide per day?
3. B6 packs: which sizes + prices (e.g. 5-pack $X, 10-pack $Y)?
4. B5 custom prices: per employer override of which prices (posts, packs, plans)? Set by admin on the employer page?
5. B3 Google sign-in: Lovable Cloud → Users → Auth → enable Google (managed) — Mukut to switch on, or provide Google OAuth client ID/secret.
6. B10 chat assistant: answers from site help/FAQ only, or can it search jobs too? Any monthly AI cost cap?

Status: [ ] todo · [~] in progress · [x] done · [?] waiting on client

## Batch A — Feedback fixes (Aharon's WhatsApp review)
- [x] A1. Tour typo "recognisable/recognise" → "recognizable/recognize" — src/lib/help-tours.ts — 7ed6054
- [x] A2. Apply dialogs: "reach you only through JobsAnytime" — ApplyDialog.tsx, QuickApplyDialog.tsx — 7ed6054
- [x] A3. Company logo no longer cropped (object-contain on white tile) — src/routes/employer.company.tsx — a7ac3b2
- [x] A4. Free post salary: red "*" on Salary min/max labels; removed "Free posts need a salary range" + "Enter the min/max salary for a free post" lines in the form (empty field just gets red border). Invalid-number / max<min errors still show. Validation logic unchanged. — src/components/employer/PostJobForm.tsx — b607dd9
- [x] A5. Monthly plan cards: button "Try now — Free" (trial plans) / "Start plan"; line under it "Free for 7 days, then $X/month. Cancel anytime." Verified-only plans STILL open the verification dialog on click (only the label changed). Checkout confirm dialog keeps "Card needed…" terms. — PlanBilling.tsx, src/lib/package-access.ts (planCardLabel, planCardTerms) — ee7578f
- [x] A6. Monthly plan cards: show first 2 benefits + "View all benefits / Hide benefits" toggle; removed promo-code line under plan cards and under the pack Buy button. Promo line kept on the post-checkout summary (PostingCheckout.tsx:257) since that's the only hint codes exist. — PlanBilling.tsx — ee7578f
- [x] A6b. Pay-per-post cards (Free / Blast / Advanced / Blast 3-pack) to match client mockup (short list, "10% of proceeds go to TorahAnytime" strip, View all benefits, "One-time payment. Post stays live 30 days.") — PostingCheckout.tsx — e979ced. Blast/Advanced/pack cards show first 2 benefits; toggle + TorahAnytime strip sit under each card (outside the radio button); "AI interviews included" line kept visible; Free card unchanged. Benefit wording itself comes from admin pricing config (pr.posts / pr.pack .includes) — reorder lines in admin Pricing to choose which 2 show first.
- [x] A7. Applicant list dots (6b40ef0: key line "● New, not opened yet  ● Active in the last 14 days" above the Applicants list): blue = new applicant not opened yet; green = job seeker active in last 14 days (src/routes/employer.applicants.tsx:275, PrescreenResults.tsx:163).

## Batch B — Paid features (client approved, $200 paid)
- [x] B1. Bomb package + Premium's 4 Featured listings a month
  - [x] B1a Premium 4 Featured/month — migration "plan_featured_posts" (docs/sql/2026-12-03_plan_featured_posts.sql): plans.featured_per_period (Premium = 4, feature line "4 Featured listings a month" added), table plan_featured_posts (RLS on, no policies), private.plan_featured_left (per subscription since current_period_start), plan_active_posts also counts these, new RPC employer_submit_with_plan_featured, employer_posting_options plan.featured_left/featured_per_period. UI: Post a job → "Featured from your plan · N of 4 left this month" option (method planFeatured; draft saved as plan, server makes it Featured). Files: employer-launch.ts, lib/plans.ts, PostingCheckout.tsx. Not shown on Billing yet (only in Post a job). TEST: Premium test employer → post with "Featured from your plan" → job is Featured after approval; counter goes 4→3.
  - [x] B1b Bomb package — price row post_bomb "Bomb" $249 (Admin → Pricing → Job posts; per-employer custom price works). Migration "bomb_package" (docs/sql/2026-12-03_bomb_package.sql): price row, fulfill_job_payment handles product 'bomb' (job → Featured), employer_posting_options.bomb_cents. payments fn v16 (docs/edge/payments/index.ts): PRODUCTS.bomb. UI: Post a job → third paid card "Bomb · $249 · Most reach" (benefits from the price row). Files: employer-launch.ts, payments.ts, plans.ts, PostingCheckout.tsx, PaymentReceipt.tsx.
    WhatsApp: the new platform has no WhatsApp broadcast yet (old WordPress/n8n does it). The 2 extra rounds are recorded as payments.product = 'bomb' (Admin → Payments) — when the broadcast is moved over, send 3 rounds for those jobs.
    KNOWN LIMIT: if a Bomb checkout is canceled, the "pay again" buttons (payment canceled page / Your jobs) restart as Advanced ($149) — employer must go back through Post a job to pick Bomb again.
    TEST: Post a job → Bomb → Stripe shows $249 → after payment job is Featured; receipt says Bomb.
- [x] B2. Premium: new resumes held 24 hours before going public (max 5/day) — migration "resume_hold" (docs/sql/2026-12-03_resume_hold.sql): plans.resume_early_access (Premium = true, feature line "See new resumes 24 hours before other employers" added), table resume_holds (RLS, no policies), trigger on candidate_profiles (first resume upload, max 5 holds/day), private.viewer_early_resumes, private.discoverable_candidates now hides held resumes from non-Premium employers (used by search, AI search, job matches, invites, start_conversation, can-contact). No app code change. TEST: new job seeker uploads resume → Premium employer finds them in Candidate search; Employer Monthly employer does not until 24h later.
- [x] B3. Sign in with Google — "Continue with Google" on /login and "Sign up with Google" on /signup (new src/components/auth/GoogleSignInButton.tsx; supabase.auth.signInWithOAuth google → /welcome, where new users pick Job seeker/Employer and returning users go to their dashboard). Behind feature switch google_sign_in (migration "google_sign_in_switch"), OFF by default and hidden while loading. MUKUT TO DO before switching on: enable Google in the backend auth settings (Lovable Cloud → Users → Auth → Google, or Supabase → Authentication → Providers → Google with Google OAuth client ID/secret) and add the site URLs as redirect URLs; then Admin → System → Feature switches → "Sign in with Google" ON. TEST: Google login with a new Gmail → /welcome role choice; with an existing account email → straight to dashboard.
- [x] B4. Promo codes page in admin — Admin → Money → Promo codes (/admin/promo-codes). Create code (percent or $ off, optional max uses, end date, first-purchase-only), list with uses, on/off switch. Codes are Stripe promotion codes (coupon duration "once" → plans: first month only). New edge function `admin-promos` (admin-only, deployed v1, source docs/edge/admin-promos/index.ts); `payments` function NOT changed. Files: src/lib/admin-promos.ts, src/routes/admin.promo-codes.tsx, admin.tsx nav, routeTree.gen.ts. Audit log: promo.created/enabled/disabled. TEST: create a 10% code in test mode, use it on a Blast checkout.
- [x] B5. Custom prices for a single employer — admin editor (employer panel → Custom prices); Post a job, pack card and Billing plan cards all show the employer's custom price; Stripe charges it (payments v15). TEST: set Blast $50 for a test employer → that employer's Post a job shows $50 → Stripe charges $50; other employers still $89.
- [x] B6. More pack sizes — DB rows pack_5 $350 / pack_10 $650 added; employers can pick 3/5/10 on Post a job + Billing (pack switch). Admin → Pricing shows all 3 packs under "Packs". Only left for B6: nothing (B5 editor is step 3). TEST: Billing → pick 5 posts → Buy → Stripe shows $350 → posts left +5.
- [x] B7. Team members (gap (b) open) — PHASE 1 DONE: Employer → Account → Team (/employer/team). Owner invites by email (email sent by new edge fn `team-invite-email`, link /signup?as=employer, valid 14 days), resend/cancel invites, remove members (confirm; access ends at once, their work stays). Members see read-only team list; Billing hidden from members (nav + page note). Invitees join automatically when they reach /welcome or /setup-company after sign-up/sign-in (acceptTeamInvites in src/lib/team.ts); someone already on another company is not moved. DB migration "team_members_phase1" APPLIED with Mukut's approval (docs/sql/2026-12-03_team_members.sql): company_invites + team_overview/team_invite/team_revoke_invite/team_remove_member/team_accept_invites + private.is_company_owner. Existing tables unchanged. Removed /employer/team from UPCOMING_PATHS. KNOWN GAPS (phase 2/3): (a) DONE payments v15: owner-only for credit/pack/plan/cancel/resume/portal; (b) an invitee who already has a job-seeker-only account lands in /candidate and isn't auto-joined — they should sign up/choose Employer; (c) DONE phase 3: status changes already showed "· by <name>" in the applicant Activity list (application_timeline uses application_status_log.changed_by); added who wrote the Not a fit note ("Not a fit note · by Sarah" when a teammate wrote it) via new RPC application_feedback_authors (migration "feedback_authors", docs/sql/2026-12-03_feedback_authors.sql). Files: lib/feedback.ts, ApplicantPanel.tsx. Gap (b) still open.
- [x] B8. Create users and change roles from admin — Admin → People → Accounts & roles (/admin/accounts). Create account (email, name, role; confirmed email, they sign in with the normal email code; employers set up company on first sign-in). Search by email/name, switches per role (Job seeker / Employer / Admin); granting Admin asks for confirmation. Guards: can't remove your own admin, can't remove the last admin, removed accounts locked. New edge fn `admin-accounts` (docs/edge/admin-accounts/index.ts); `admin-users` (remove) unchanged. Audit: user.created_by_admin / user.role_added / user.role_removed.
- [x] B9. Turn features on/off from admin — Admin → System → Feature switches (/admin/feature-switches). DB: new table public.feature_switches (public read, RLS) + RPC admin_set_feature_switch (admin-only, audit feature.on/off) — applied via migration "feature_switches", SQL in docs/sql/2026-12-03_feature_switches.sql. Switches v1: whatsapp_chat_button (WhatsAppChatButton.tsx), help_tours_autostart (TourProvider.tsx auto-start; manual guides unaffected). Read fails open (= on). Hook: useFeatureOn(key) in src/lib/feature-switches.ts. To add a switch: insert a row + gate with useFeatureOn. Referral on/off already lives on Admin → Referrals.
- [x] B10. Chat assistant for visitors and job seekers — "Ask JobsAnytime" round button bottom-LEFT on public pages (WhatsApp stays bottom-right; hidden on form pages like the WhatsApp button), opens a side panel chat (src/components/jobsanytime/SiteAssistant.tsx, mounted in PublicLayout). New edge fn `site-assistant` v1 (source docs/edge/site-assistant/index.ts): answers only about JobsAnytime from a short copy of the Help FAQ + live prices; can show up to 3 matching live jobs (DB fn assistant_job_search). Limits: 20 messages per visitor (user id or hashed IP) per 24h, 1,500 a day site-wide (table assistant_usage). Same AI keys/models as the other AI functions. Migration "chat_assistant" (docs/sql/2026-12-03_chat_assistant.sql). Behind feature switch chat_assistant, OFF by default → Admin → System → Feature switches → "Chat assistant" ON to show it. If the FAQ text in src/lib/help-faqs.ts changes, update SITE_FACTS in the edge fn too. TEST: switch on → ask "how much is a job post?" (should quote $89/$149/$249) and "bookkeeper jobs in Brooklyn" (shows job links).

### B7 Team members — agreed spec
1. Owner opens "Team" in the employer dashboard and invites people by email.
2. Invitee gets an email, sets up their own login, joins the company account.
3. Whole team shares jobs, applicants, messages, candidate search, credits and plan.
4. Roles: Owner (everything + billing, plans, add/remove members); Team member (jobs, applicants, messages, interviews; no billing, no team changes).
5. Owner can remove anyone anytime; access ends immediately; their jobs/work stay with the company.
6. Applicant notes and status changes show who did them ("Moved to Interview by Sarah").

## Log
| Date | Item | Commit | Files |
|---|---|---|---|
| 2026-12-03 | A1, A2 + checklist | 7ed6054 | help-tours.ts, ApplyDialog.tsx, QuickApplyDialog.tsx |
| 2026-12-03 | A3 | a7ac3b2 | employer.company.tsx |
| 2026-12-03 | A4 | b607dd9 | PostJobForm.tsx |
| 2026-12-03 | A5, A6 | ee7578f | PlanBilling.tsx, package-access.ts |
| 2026-12-03 | A6b | e979ced | PostingCheckout.tsx |
| 2026-12-03 | A7 | 6b40ef0 | employer.applicants.tsx |
| 2026-12-03 | B4 | 2705bd6 | admin.promo-codes.tsx, lib/admin-promos.ts, admin.tsx, routeTree.gen.ts + edge fn admin-promos v1 |
| 2026-12-03 | B9 | 98641bd + fix 63e7fcf (first push missed one line in TourProvider; broken ~1 min) | admin.feature-switches.tsx, lib/feature-switches.ts, WhatsAppChatButton.tsx, TourProvider.tsx, admin.tsx, routeTree.gen.ts + migration feature_switches |
| 2026-12-03 | B7 phase 1 | (see git log) | employer.team.tsx, lib/team.ts, employer.tsx, employer.billing.tsx, welcome.tsx, setup-company.tsx, nav-types.ts, features.ts + migration team_members_phase1 + edge fn team-invite-email v1 |
| 2026-12-03 | B5/B6/B7 backend | (see git log) | migration prices_packs_overrides (company_price_overrides, private.price_for, admin_company_prices, admin_set_company_price, employer_posting_options now returns pack.offers + company prices) + payments fn v15 (source docs/edge/payments/) |
| 2026-12-03 | B6 step 1 (pack rows) | (see git log) | docs/sql/2026-12-03_pack_sizes.sql + migration pack_sizes (DB only, no app code) |
| 2026-12-03 | B6 step 2 (pack switch UI) | (see git log) | PackSizePicker.tsx (new), PostingCheckout.tsx, PlanBilling.tsx, lib/plans.ts (packs in schemas, packChoices, packIncludes, startPackCheckout pack key) + migration employer_plan_packs |
| 2026-12-03 | B6 step 4 (admin Packs group) | (see git log) | admin.pricing.tsx |
| 2026-12-03 | B5 admin editor | (see git log) | lib/admin-company-prices.ts, admin/AdminCompanyPrices.tsx (new), admin/AdminUsers.tsx |
| 2026-12-03 | B5 step 3b (plan cards custom price) | (see git log) | PlanBilling.tsx + migration employer_plan_company_prices |
| 2026-12-03 | B1a Premium 4 Featured/month | (see git log) | employer-launch.ts, lib/plans.ts, PostingCheckout.tsx + migration plan_featured_posts |
| 2026-12-03 | B1b Bomb package | (see git log) | employer-launch.ts, payments.ts, plans.ts, PostingCheckout.tsx, PaymentReceipt.tsx + migration bomb_package + payments fn v16 |
| 2026-12-03 | B2 resume hold | (see git log) | DB only: migration resume_hold |
| 2026-12-03 | B3 Google sign-in | (see git log) | auth/GoogleSignInButton.tsx (new), login.tsx, signup.tsx, lib/feature-switches.ts + migration google_sign_in_switch |
| 2026-12-03 | B10 chat assistant | (see git log) | jobsanytime/SiteAssistant.tsx (new), PublicLayout.tsx, lib/feature-switches.ts + migration chat_assistant + edge fn site-assistant v1 |
| 2026-12-03 | B7 phase 3 (who wrote Not a fit note) | (see git log) | lib/feedback.ts, ApplicantPanel.tsx + migration feedback_authors |
| 2026-12-03 | B8 | 10a1558 | admin.accounts.tsx, lib/admin-accounts.ts, admin.tsx, routeTree.gen.ts + edge fn admin-accounts v1 |

Undo any item: `git revert <commit>` then push. PAYMENTS ROLLBACK: v16 → v15 = remove the `bomb` line in PRODUCTS. v14 (before Dec 3) = docs/edge/payments/index.ts with the B5/B6/B7 changes removed (priceFor, ownerOnly, pack key) — see the header comment in that file. New edge functions (admin-promos, admin-accounts, site-assistant) can be deleted in Supabase without affecting anything else.
