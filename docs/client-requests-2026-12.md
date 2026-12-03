# Client requests — Dec 2026 (direct code changes, no Lovable credits)

Every change below is committed straight to `main` from Claude. Each item = its own small commit,
so any one can be reverted with `git revert <hash>` without touching the rest.
Status: [ ] todo · [~] in progress · [x] done (commit hash noted)

## Batch A — Feedback fixes (small, from Aharon's WhatsApp review)
- [x] A1. Tour typo: "recognisable/recognise" → "recognizable/recognize" (src/lib/help-tours.ts)
- [x] A2. Apply dialogs privacy tip: "reach you only through JobsAnytime" (ApplyDialog, QuickApplyDialog)
- [x] A3. Company logo upload preview gets cropped — show whole logo (object-contain), no crop
- [ ] A4. Free post salary: drop the long red helper lines, show "*" on Salary min/max labels as required
- [ ] A5. Agency/Premium plan cards: button "Try now — Free" instead of "Request verification" up front (verification asked later in the flow)
- [ ] A6. Pricing cards: short list + "View all benefits" toggle (client mockup); remove promo code line under cards
- [ ] A7. Applicant list green/blue dots — explain or remove (confirm meaning with client first)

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

## Rules followed
- Use the existing design system/components only; no restyling.
- Follow AGENTS.md: never force-push or rewrite pushed history.
- Database changes go in new supabase/migrations files, never edits to old ones.

## Log
| Date | Item | Commit | Notes |
|---|---|---|---|
| 2026-12-03 | A1, A2 | 7ed6054 | Text-only, 3 files |
| 2026-12-03 | A3 | (see git log) | employer.company.tsx: logo object-contain on white tile, both previews; initials tile unchanged |
