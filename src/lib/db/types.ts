import type { Database } from "@/integrations/supabase/types";

type T = Database["public"]["Tables"];
type E = Database["public"]["Enums"];

export type Row<K extends keyof T> = T[K]["Row"];
export type Insert<K extends keyof T> = T[K]["Insert"];
export type Update<K extends keyof T> = T[K]["Update"];

export type AppRole = E["app_role"];
export type JobStatus = E["job_status"];
export type ApplicationStatus = E["application_status"];
export type EmploymentType = E["employment_type"];
export type WorkArrangement = E["work_arrangement"];
export type SalaryPeriod = E["salary_period"];
export type PostType = E["post_type"];
export type AccountType = E["account_type"];

/** Drops undefined keys (exactOptionalPropertyTypes-safe). */
export function compact<T extends Record<string, unknown>>(o: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as never;
}

export const PAGE_SIZE = 20;
export function pageRange(page: number) {
  const p = Math.max(1, Math.floor(page || 1));
  return { from: (p - 1) * PAGE_SIZE, to: p * PAGE_SIZE - 1 };
}
