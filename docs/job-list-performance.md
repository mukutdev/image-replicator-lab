# Final job-list performance — 2026-11-02

Real signed-out browser flow against the connected backend, fresh browser/cache.

| Action | Additional API requests |
| --- | ---: |
| Open Home | 3 |
| Open /jobs | 0 |
| Scroll | 0 |
| Open job 1 | 2 |
| Back | 0 |
| Open job 2 | 2 |
| Back | 0 |
| Open job 3 (same category as job 1) | 1 |
| Back | 0 |
| **Total** | **8** |

Includes Supabase REST/auth/function requests, not images, route code or fonts. Three real job titles/descriptions read back correctly; no runtime errors. Initial intermediate implementation measured 15 requests. Category membership for related cards shares a category-scoped ID read; related cards reuse fresh existing card data. A direct job-page visit without cached cards does not invent related records. Fresh unfiltered browse reuses Home's matching ordered cards and RPC total; other filters fetch their own results. Three jobs in three categories can require 9 requests. Saved/recommendation authenticated UI checks remain unavailable for external unmanaged Supabase; query contract tests cover saved reads. No database changes.