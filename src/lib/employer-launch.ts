import type { PostType } from "@/lib/db/types";

export type PostingMethod = "free" | "standard" | "featured" | "credit" | "plan";
export const postTypeFor = (method: PostingMethod): PostType =>
  method === "free" ? "free" : method === "featured" ? "featured" : method === "plan" ? "plan" : "standard";

export const EMPLOYER_SOON = {
  "/employer/matches": { name: "AI candidate matches", description: "Find candidates whose experience and skills fit your open jobs." },
  "/employer/candidates": { name: "Search candidates", description: "Search candidate profiles by experience, skills and location." },
  "/employer/messages": { name: "Messages", description: "Keep your conversations with candidates together in one place." },
  "/employer/recruit": { name: "Recruit", description: "Describe who you need and reach out to suitable candidates." },
  "/employer/clients": { name: "Clients", description: "Organize your agency’s clients and the jobs you manage for them." },
  "/employer/billing": { name: "Billing", description: "Manage paid job posts, plans and receipts once payments launch." },
} as const;

export function employerSoon(pathname: string) {
  return EMPLOYER_SOON[pathname.replace(/\/$/, "") as keyof typeof EMPLOYER_SOON];
}

export function newApplicantCount(rows: readonly { status: string }[]) {
  return rows.filter((row) => row.status === "applied").length;
}