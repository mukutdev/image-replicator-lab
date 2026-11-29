- PostJobForm.tsx is the only Post a Job form, shared by /employer/jobs/new and public /post-a-job (guest mode); guest drafts move to the user's draft key through src/lib/guest-post.ts after sign-in, so work is never lost.

- PostingCheckout owns the final-step choice layout and sticky job/order summary; PostJobAside stays on earlier steps so checkout has no duplicate helper column.
