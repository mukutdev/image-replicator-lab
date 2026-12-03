# Client requests — Dec 2026 (direct code changes, no Lovable credits)

## HANDOFF — read this first if you are a new Claude session / new account
- Lovable project: "Pixel Perfect Display" = JobsAnytime (lovable.dev/projects/392c7ab6-ab46-4ac5-a680-10c6d26c2683)
- GitHub repo: mukutdev/image-replicator-lab, branch `main` (two-way synced with Lovable; pushes show up in Lovable in ~1 min)
- Work method: clone repo → edit → commit → `git push origin main`. No Lovable chat (saves credits).
- Rules: read AGENTS.md; never force-push/rebase pushed commits; existing design system only; one small item per commit;
  DB changes = new file in supabase/migrations (never edit old ones); update THIS file + docs/CHANGELOG.md in every commit.
- Mukut wants: checklist first, one small change at a time, show it, then continue. No big-bang changes.
- Build check: `bun install` was blocked by the network proxy in the first session, so tsc/tests were not run.
  Changes so far are small text/className edits. Run `bun install && bunx tsc --noEmit && bun test` if possible.
- Copy of this file also lives in the claude.ai Project "JobsAnytime" docs (claude/client-requests-2026-12.md).

**NEXT STEP:** B1/B2 plans below are waiting for Mukut's OK + "Bomb package" details. No DB changes made yet.

## Database access (found 2026-12-03)
- Supabase project "jobsanytime web app", id `gipkdgvikgcgrvajruoj` (Lovable Cloud). Reachable via the Supabase connector (execute_sql / apply_migration).
- NO supabase/migrations folder in the repo — DB changes go through apply_migration; save each SQL also as docs/sql/<date>_<name>.sql in the repo so it is tracked.
- Pricing tables: public.price_settings (post_standard Blast $89, post_featured Advanced $149, pack_3 $225, plans employer_monthly $199 / recruiter_pro "Agency" $450 / recruiter_agency "Premium" $799, addons, credits); public.plans (limits/features per plan).
- employer_posting_options() offers only the FIRST pack (order by sort_order limit 1) — matters for B6.
- Plan posts are never Featured today; there is no monthly Featured quota anywhere → B1 "Premium 4 Featured/month" is new backend work.
- No resume-hold logic exists → B2 is new backend work.

Status: [ ] todo · [~] in progress · [x] done · [?] waiting on client

## Batch A — Feedback fixes (Aharon's WhatsApp review)
- [x] A1. Tour typo "recognisable/recognise" → "recognizable/recognize" — src/lib/help-tours.ts — 7ed6054
- [x] A2. Apply dialogs: "reach you only through JobsAnytime" — ApplyDialog.tsx, QuickApplyDialog.tsx — 7ed6054
- [x] A3. Company logo no longer cropped (object-contain on white tile) — src/routes/employer.company.tsx — a7ac3b2
- [x] A4. Free post salary: red "*" on Salary min/max labels; removed "Free posts need a salary range" + "Enter the min/max salary for a free post" lines in the form (empty field just gets red border). Invalid-number / max<min errors still show. Validation logic unchanged. — src/components/employer/PostJobForm.tsx — b607dd9
- [x] A5. Monthly plan cards: button "Try now — Free" (trial plans) / "Start plan"; line under it "Free for 7 days, then $X/month. Cancel anytime." Verified-only plans STILL open the verification dialog on click (only the label changed). Checkout confirm dialog keeps "Card needed…" terms. — PlanBilling.tsx, src/lib/package-access.ts (planCardLabel, planCardTerms) — ee7578f
- [x] A6. Monthly plan cards: show first 2 benefits + "View all benefits / Hide benefits" toggle; removed promo-code line under plan cards and under the pack Buy button. Promo line kept on the post-checkout summary (PostingCheckout.tsx:257) since that's the only hint codes exist. — PlanBilling.tsx — ee7578f
- [x] A6b. Pay-per-post cards (Free / Blast / Advanced / Blast 3-pack) to match client mockup (short list, "10% of proceeds go to TorahAnytime" strip, View all benefits, "One-time payment. Post stays live 30 days.") — PostingCheckout.tsx — e979ced. Blast/Advanced/pack cards show first 2 benefits; toggle + TorahAnytime strip sit under each card (outside the radio button); "AI interviews included" line kept visible; Free card unchanged. Benefit wording itself comes from admin pricing config (pr.posts / pr.pack .includes) — reorder lines in admin Pricing to choose which 2 show first.
- [x] A7. Applicant list dots (6b40ef0: key line "● New, not opened yet  ● Active in the last 14 days" above the Applicants list): blue = new applicant not opened yet; green = job seeker active in last 14 days (src/routes/employer.applicants.tsx:275, PrescreenResults.tsx:163). Tooltip only on hover, so invisible on phones. Proposal: small legend line above list. Waiting on client.

## Batch B — Paid features (client approved, $200 paid)
- [ ] B1. Bomb package + Premium's 4 Featured listings a month
- [ ] B2. Premium: new resumes held 24 hours before going public (max 5/day)
- [ ] B3. Sign in with Google
- [ ] B4. Promo codes page in admin
- [ ] B5. Custom prices for a single employer
- [ ] B6. More pack sizes
- [ ] B7. Team members (spec below)
- [ ] B8. Create users and change roles from admin
- [ ] B9. Turn features on/off from admin
- [ ] B10. Chat assistant for visitors and job seekers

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

Undo any item: `git revert <commit>` then push.
