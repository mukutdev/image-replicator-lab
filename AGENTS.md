<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Create QueryClient per router with shared cache defaults; persist only allow-listed public job/facet keys, never session or dashboard records, to keep accounts isolated.
- Background warming loads route code only; protected navigation reuses session-scoped database role/profile reads, invalidated on identity or role/profile changes; RLS authorizes every private request.
- Navigation feedback observes router and active query loading; route entrances are nonblocking fades and pending views use path-shaped skeletons.
- Unreleased navigation is filtered by src/config/features.ts; shared ComingSoon renders unavailable pages by default and demo teasers only with SHOW_UPCOMING, retaining route metadata and no demo reads.
- Form recovery uses the shared text-only draft store/hook, independent of Query persistence; scope drafts to user/form, and retain checkout-linked drafts until payment confirmation to avoid lost work or cross-account data.
- Paid/plan/pack posting retries read the draft hook's current checkout ID and reuse only a same-company unpaid draft through the existing job updater; a pure eligibility helper keeps retries testable without changing free submission.
- Authenticated payment result routes own confirmation and receipt display; accept nested receipt jobs and already-paid responses, fall back to the session-matched paid row, and never derive receipts from current pricing.
- Employer status tabs filter before pagination and use exact database counts; all progress displays share JobStatusTracker to keep lifecycle wording consistent.
- Admin review lists share PostBadge and use job-row paid_at rather than post type to identify actual payments, avoiding unpaid posts being presented as paid.
- Account dashboards use validated existing dashboard RPCs; employer job lists retain database pagination because RPC job summaries are capped, and saved-job mutations derive user IDs from the current authenticated session.
- Unconnected record screens render shared Soon states; public counts read active non-sample jobs and never fall back to fixtures.
- Public listings split Featured and non-Featured reads in parallel before pagination; pay sort batches disclosed salaries for annual-equivalent comparison, avoiding enum ranking and per-page misordering.
- Public/saved/recommended reads share the exact card-only projection; detail/edit reads use a separate full projection so descriptions never inflate cards. Active status follows server expiry; posted filters round to the hour.
- All public totals/facets share public_job_counts with five-minute freshness; clear older persisted projection caches when the card contract changes.
- Unfiltered first-page browse can initialize from fresh, identically ordered Home cards plus the RPC total; filtered pages always fetch their own parameter-scoped results.
- Job-card details disable Router loader preloading and use the shared 150ms serial pointer-intent scheduler; related cards reuse fresh card caches with one category-scoped ID membership read, excluding the current job locally.
- Applicant viewing stays in page-local state, separate from explicit status mutations; resume actions request fresh signed URLs without a URL query cache.
- Billing receipt routes resolve a recorded Stripe session through the existing RLS-protected payment reader, never current plan pricing.
- A root AuthProvider owns the browser session subscription; identity helpers share one getSession initialization, while user-keyed database roles/profile remain unpersisted and RLS authoritative.
- Root Fast Refresh remounts the tree after auth hook changes to avoid retaining obsolete hook sequences; route hooks live in named React components.
- Query placeholders are opt-in and list-scope checked; unknown/placeholder totals render skeletons, not previous-query numbers.
- Dashboard summaries drive recommendation cards and employer badges; Your Jobs uses the validated employer_jobs_page RPC with URL-scoped filters and 20-row pagination; full job details load only when an action needs them to avoid capped summaries and per-row requests.
- Email-code login/signup share verification and input components; signup assigns a requested role only after a database role read and awaits assignment before navigating, so returning users retain their actual role.
- Account settings reuse one optional-password form for all roles; existing-password changes collect current_password while email reauthentication supplies nonce, keeping recovery pages separate.
- Employer matching/search/invites live in src/lib/matching.ts over the matching RPCs; cards share MatchCandidateCard and invites share InviteDialog; server error messages are shown as-is and candidate display_name is never enriched client-side.

- Dashboard checklists derive completion from existing RPC payloads; only user-scoped dismissal and suggested-list visits are stored locally, never account data or query caches.
- Shared displayName rejects email fallbacks; Help and account settings share the public support contact configuration.
- Interview setup uses validated prescreen RPCs in src/lib/prescreen.ts, with user/job-scoped private caches and a separate public summary; AI suggestions run only on explicit request to avoid mock data or background AI costs.

- Previously applied closed-job details use a user-keyed, unpersisted candidate read verified against their application and RLS; public job reads stay active-only to avoid leaking private listings.

- Interview presentation shares step/reminder/review helpers and pure countdown/quote rules; media review reads existing RLS-protected answers and creates signed playback links only on click, preserving submission and recording APIs.

- Employer identity uses applicantName and ApplicantAvatar without altering candidate/admin labels; screening compare lives in a shared matrix component to align requirement rows.
- Candidate job lists share CandidateJobCard and session-scoped batch application membership; dashboard progress derives from the same checklist and next steps use existing private reads, never persisted account records.
- Public category and price RPC reads update stable reactive config exports after hydration; allow-list them as public but never persist them, preserving SSR fallback and identity isolation.
- Admin operations use the existing typed client with exact RPC error text and user-keyed private queries; shared action locking and list states prevent duplicate writes and misleading saves.
- Admin AI content uses validated existing RPCs and user-scoped queries; description AI provenance travels with post/edit drafts and stays out of public projections and employer labels.
- Public SEO and job loaders use anonymous server reads and shared query keys for first-HTML rendering; canonical/share URLs use the central site config.

- Admin presentation transforms live in pure admin-display helpers; mask only rendered messages and keep reveal state page-local so records and caches remain unchanged.
- Notification read state uses shared user-scoped optimistic mutations with cache snapshots and cross-tab invalidation, keeping bell and paginated lists consistent without persisting private data.
- Resume presentation and strength rules live in browser-safe modules; normal previews render existing server PDFs with client-only PDF.js, while undecided AI proposals use one continuous highlighted HTML sheet. Design choices share validated content and accent contrast helpers.
- Resume editor navigation and bullet controls share browser-safe helpers; measured sticky offsets and explicit focus targets keep section jumps and keyboard editing consistent.
- Monthly plans and pack posts live in src/lib/plans.ts over employer_plan/employer_posting_options RPCs and payments actions; limits and balances always come from the server, config/plans.ts values are only a loading fallback.
- Referral RPC results are validated in a shared browser data module; attribution stores only a job-scoped expiring code, and application inserts leave all other referral fields to the database.
- Reveal owns Home entrances; contact validates social URLs to avoid unsafe links.

- Workspace menus are one item list per workspace with per-item visible(ctx) rules filtered by buildNav (nav-types.ts); sidebar, More sheet and palette all read the filtered list so roles never see items they lack.
- Applicant stage moves back/reopen only via application-stages.ts RPC helpers; employer "seen" state lives in employer-seen.ts under the ["employer"] query key so any stage change refreshes attention counts.
