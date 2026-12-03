import type { PostType } from "@/lib/db/types";

/** planFeatured = a Featured post from the monthly plan allowance (Premium: 4 a month). Its draft is saved as a plan post; the server makes it Featured. */
export type PostingMethod = "free" | "standard" | "featured" | "bomb" | "credit" | "plan" | "planFeatured" | "trial";
export const postTypeFor = (method: PostingMethod): PostType =>
  method === "trial" ? "trial" : method === "free" ? "free" : method === "featured" || method === "bomb" ? "featured" : method === "plan" || method === "planFeatured" ? "plan" : "standard";

export const EMPLOYER_SOON = {} as const;

export function employerSoon(pathname: string) {
  return EMPLOYER_SOON[pathname.replace(/\/$/, "") as keyof typeof EMPLOYER_SOON];
}

export function newApplicantCount(rows: readonly { status: string }[]) {
  return rows.filter((row) => row.status === "applied").length;
}