# src/lib rules
- Help tour definitions and storage/placement rules live in help-tours; tour state is UI-only and uses existing session/loading signals, so business actions and private reads stay unchanged.
- Public keyword suggestions share job-search-suggest and JobSearchSuggest; ephemeral Query results never change listing readers, and category selections preserve location through URL merging.
- Job employer display goes through jobEmployer(); a nonblank employer_label replaces company name, logo and link everywhere so labeled jobs never reveal the company.
- /jobs URL state is merged through jobs-url helpers that keep q and unrelated params and drop empty values, so filter changes never lose the search.
- Multi-market areas live only in area-groups (one county/borough per group, never mixing states); popular areas/categories are derived from live counts there, so zero-job entries never appear.
- Recruiter trial reads/submissions share recruiter-trial and existing Supabase contracts; bulk paste shares one editor across public and employer routes, with user-scoped session drafts and retry IDs to prevent duplicate jobs.
- Weekly email uses validated existing RPCs and user-scoped private queries; unsubscribe promises stay page-local across effect replay to avoid duplicate writes without storing tokens.
- Bulk draft field checks and error display share bulk-job-validation; every create/update is gated per card so invalid entries never block valid saves.
- Hero claims live as text in home-copy HERO_BADGES over a number-free photo, and client logos are listed in config/client-logos over /public/logos, so numbers and logos change without new images.
- Package access shares validated existing RPCs and user-scoped private queries; contact membership batches company conversations/invites/applications and invalidates after outreach to keep allowed actions current.
- Package labels/includes/interview counts hydrate reactive pricing from public settings; plan access metadata comes from plans, and checkout-returned trial eligibility overrides displayed trial offers without altering recorded receipts.

- Candidate photos use viewer-scoped nine-minute Query batches over candidate_avatar_paths and ten-minute signed URLs; list providers share results with panels so privacy filtering stays server-authoritative and photos never persist locally. Browser uploads crop to JPEG and save the profile path before deleting the prior file.
