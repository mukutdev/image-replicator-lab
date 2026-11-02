# Performance pass — 2026-11-02

No database changes. 170 regression tests passed.

## API requests per page

Public numbers are measured in a fresh signed-out browser, after requests settle. They include background API requests, not images, code or fonts. Authenticated numbers are source-based estimates for navigation with session/company setup already cached; no authenticated browser session is available for this external Supabase project.

| Page | Before | After | Evidence |
| --- | ---: | ---: | --- |
| Home | 5 | 3 | Measured |
| Jobs | 3 | 3 | Measured, default Featured sort |
| Job page | 3 | 3 | Measured signed out |
| Seeker dashboard | 6 + N | 1 | Estimate; N was one job-detail read per recommendation |
| Employer dashboard | 5 | 1 | Estimate |
| Your jobs | 7 | 2 | Estimate; dashboard plus paginated detail query |
| Applicants | 5 | 1 | Estimate; one list shared with sidebar badge |
| Admin dashboard | 6 | 2 | Estimate; stats plus retained sample-management count |
| Admin jobs | 5 | 2 | Estimate; pending queue plus paginated list |

The previous protected navigation always repeated one GET /auth/v1/user and two role/profile reads. That repeated three-request cost is included in the signed-in Before estimates above. Initial sign-in still needs two role/profile requests once; first entry to an employer workspace additionally needs one company-membership/company read. Thus Your jobs can make five requests on a completely cold signed-in entry, but two after session/company setup. It cannot safely use only the dashboard: the existing RPC caps job summaries and omits editable/detail fields.

Signed-in public job pages add applied-status and saved-job-ID reads, making five cold requests. Subsequent saved-ID reads are shared across cards. The four-request target is not verified for this signed-in case. Facets and Highest pay can exceed the target when more than 1,000 real jobs require additional batches; no data is truncated to claim the target.

## Repeat navigation measured

| Page | Visible matching content | API requests |
| --- | ---: | ---: |
| Home | 869 ms | 0 |
| Jobs | 769–833 ms | 0 |
| Job page | 701 ms | 0 |

Measured in the running development preview using real public rows, link clicks and visible headings/cards. The final public check had no runtime errors. Two distinct job links showed their own titles. Cold loads remain network-dependent and were not under one second.

## Changes

- One root AuthProvider and one shared getSession initialization; no application getUser calls remain. Token updates do not reload every page.
- Database roles/profile cached per user/session; explicit role/profile updates invalidate them. RLS continues authorizing database reads and writes.
- Employer and applicant badges reuse the dashboard/list response; seeker recommendations render existing RPC summaries.
- Removed global previous-data placeholders; only the jobs search may retain rows across its own filter changes. Placeholder totals are hidden.
- Public default Featured and regular reads run concurrently on page one; later pages preserve exact offsets. Route-code preloading, progress feedback and 60-second data freshness remain.

## Not verified

Authenticated request traces, application/receipt/save readback and authenticated repeat-navigation timings require an available signed-in session; this project's external unmanaged Supabase session cannot be injected here.