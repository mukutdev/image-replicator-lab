type PostingDraft = {
  company_id: string;
  status: string;
  paid_at: string | null;
};

/** Eligibility only; the existing job reader/updater still enforce database permissions. */
export function canReusePostingDraft(job: PostingDraft | null | undefined, companyId: string): boolean {
  return !!job && job.company_id === companyId && job.status === "draft" && job.paid_at === null;
}