# JobsAnytime — Phase 1: Design System, Components, Mock Data, Route Shells

UI only. No database, no accounts, no live data — everything reads from mock files.

## 1. Design system

Set up in `src/styles.css` as theme tokens (Figtree loaded via a font link in the root layout):

- Ink `#0B1F3A`, emerald action `#0E9F6E` (hover `#057A55`), background `#F7F8FA`, white cards, border `#E5E7EB`, body `#374151`, muted `#6B7280`, featured amber `#F59E0B`, error `#DC2626`.
- Match tiers: Strong `#DEF7EC`/`#046C4E`, Good `#E1EFFE`/`#1E429F`, Potential `#EDEBFE`/`#5521B5`.
- Type scale 32/24/20/16/14/12, body 16, headings 600–700, tabular numbers for salaries and stats.
- 8px spacing grid; cards 12px radius, buttons/inputs 8px, badges full pill; 1px borders with soft shadow only on hover and modals.
- Icons: lucide-react at 20px. Mobile-first at 375px, then desktop.

All colors become semantic tokens — no hardcoded hex in components.

## 2. Mock data (`src/mocks`)

Typed files shaped like future tables: `jobs`, `companies`, `candidates`, `applications`, `job_matches` (tier + reasons array), `messages`, `conversations`, `plans`, `notifications`. 20 realistic jobs across Brooklyn, Lakewood, Monsey, Monroe, Passaic, Manhattan, Williamsburg with salaries, categories and job types. Shared types in `src/mocks/types.ts`.

## 3. Reusable components (`src/components/jobsanytime`)

JobCard, CandidateCard, MatchBadge (tooltip listing match reasons), StatTile, EmptyState, FilterPanel (desktop sidebar / mobile drawer), StatusPill, PageHeader.

## 4. Layouts

- Public: navbar with "JobsAnytime" logo, Find Jobs, For Employers, Sign in, emerald "Post a Job"; footer.
- Dashboard: desktop left sidebar, mobile bottom tab bar, top bar with notifications bell and avatar.

## 5. Routes (placeholders only)

`/`, `/jobs`, `/jobs/$slug`, `/companies/$slug`, `/login`, `/signup`, plus candidate, employer and admin sections. Each renders its layout with a PageHeader and a short "coming next" placeholder, and carries its own page title/description metadata.

The home route replaces the current starter placeholder so the preview shows the real navbar and footer.

## Technical notes

- Tokens in `src/styles.css` under `@theme inline`; Figtree via `<link>` in `src/routes/__root.tsx` (no CSS URL imports).
- File-based routes under `src/routes`, dynamic segments as `$slug`; pathless layout routes for the candidate/employer/admin dashboard shells, each rendering `<Outlet />`.
- Existing shadcn primitives in `src/components/ui` reused (tooltip, drawer/vaul, dialog) instead of new dependencies.
- Mock data is plain typed TS modules, importable client-side; no server functions.
