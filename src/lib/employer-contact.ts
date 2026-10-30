import { unlocksCandidateSearch } from "@/config/plans";
import { currentEmployer, type MatchTier, type MatchedCandidate } from "@/mocks";

/** Contact details (last name, phone, email, resume) are hidden unless on a monthly plan. The demo employer uses job packs. */
export const detailsLocked = !unlocksCandidateSearch("none");
/** Starting a new conversation is blocked once the plan's contact limit is used. */
export const contactLocked = currentEmployer.contacts_used >= currentEmployer.contacts_limit;

export const tierRank: Record<MatchTier, number> = { strong: 0, good: 1, potential: 2 };
export const byTier = <T extends { tier: MatchTier }>(a: T, b: T) => tierRank[a.tier] - tierRank[b.tier];

export function displayName(name: string, locked: boolean | undefined) {
  if (!locked) return name;
  const [first, ...rest] = name.split(" ");
  const last = rest.at(-1);
  return last ? `${first} ${last[0]}.` : (first ?? name);
}

export interface ContactDraft {
  id: string;
  name: string;
  job: string;
  body: string;
}

let pending: ContactDraft | null = null;

export function setContactDraft(c: Pick<MatchedCandidate, "id" | "name">, job: string) {
  const first = c.name.split(" ")[0];
  pending = {
    id: c.id,
    name: c.name,
    job,
    body: `Hi ${first}, I'm ${currentEmployer.contact_name.split(" ")[0]} from ${currentEmployer.company_name}. Your profile looks like a great fit for our ${job} role. Would you be open to a quick call this week?`,
  };
}

export function takeContactDraft() {
  const d = pending;
  pending = null;
  return d;
}
