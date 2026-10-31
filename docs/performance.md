# Navigation performance — 2026-10-31

## Results
- Immediate green progress observed after link click (30ms check).
- Public cache restored on return; localStorage held only home-jobs, public-jobs, public-job and public-facets.
- 23 regression tests passed. Preview build reports OK.
- Slow 3G: 400ms latency, 400kbps download/upload. Sixteen tested destinations showed content or a visible skeleton; no page errors. Job detail at 375px had no horizontal overflow.
- Checked jobs, job detail, category, location, company, categories, locations, employers, login, signup, forgot/reset password, Post a job, employer dashboard, candidate applications and admin. Private destinations were checked only signed out for initial skeletons; authenticated contents/actions remain unverified because this external Supabase project cannot supply a test session.

## Bundle size comparison
Production route bundle artifacts are unavailable both before and after this change. The workspace has no emitted build directory or per-route size report. Development transfer sizes are not production bundle sizes; no invented estimates are reported.

| Main route | Before JS (gzip) | After JS (gzip) |
| --- | --- | --- |
| Home | Unavailable | Unavailable |
| Jobs | Unavailable | Unavailable |
| Job detail | Unavailable | Unavailable |
| Post a job | Unavailable | Unavailable |
| Employer dashboard | Unavailable | Unavailable |
| Candidate applications | Unavailable | Unavailable |
| Admin overview | Unavailable | Unavailable |

Comparison needs the pre-change and current production build artifacts, including shared chunks. Background warming shifts download timing; it does not establish a bundle-size reduction.