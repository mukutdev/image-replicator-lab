import type { PostType } from "@/lib/db/types";

export type PostingMethod = "free" | "standard" | "featured" | "credit" | "plan";
export const postTypeFor = (method: PostingMethod): PostType =>
  method === "free" ? "free" : method === "featured" ? "featured" : method === "plan" ? "plan" : "standard";

export const EMPLOYER_SOON = {} as const;

export function employerSoon(pathname: string) {
  return EMPLOYER_SOON[pathname.replace(/\/$/, "") as keyof typeof EMPLOYER_SOON];
}

export function newApplicantCount(rows: readonly { status: string }[]) {
  return rows.filter((row) => row.status === "applied").length;
}