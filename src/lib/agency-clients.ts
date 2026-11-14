import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/db/errors";

/** Agency clients — real backend via the agency_clients table and agency_clients_overview RPC. Agency accounts only. */

export const CLIENT_NAME_MIN = 2;
export const CLIENT_NAME_MAX = 120;
export const CLIENT_NOTES_MAX = 1000;

export const clientNameSchema = z.string().trim().min(CLIENT_NAME_MIN, "Enter at least 2 characters.").max(CLIENT_NAME_MAX, "Keep it under 120 characters.");
export const clientNotesSchema = z.string().trim().max(CLIENT_NOTES_MAX, "Keep notes under 1000 characters.");

export const agencyClientSchema = z.object({
  id: z.string(),
  company_id: z.string(),
  name: z.string(),
  notes: z.string().nullable(),
  archived_at: z.string().nullable(),
  created_at: z.string(),
});
export type AgencyClient = z.infer<typeof agencyClientSchema>;

const count = z.number().int().nonnegative();
export const agencyClientOverviewSchema = z.object({
  client_id: z.string(),
  name: z.string(),
  notes: z.string().nullable(),
  archived: z.boolean(),
  created_at: z.string(),
  jobs_live: count,
  jobs_total: count,
  applicants: count,
  new_applicants: count,
  hired: count,
});
export type AgencyClientOverview = z.infer<typeof agencyClientOverviewSchema>;

/** Overview rows (active + archived) with per-client job and applicant numbers. */
export async function getAgencyClientsOverview() {
  return z.array(agencyClientOverviewSchema).parse(unwrap(await supabase.rpc("agency_clients_overview")) ?? []);
}
export const agencyClientsOverviewQuery = (userId: string) => queryOptions({
  queryKey: ["employer", "agency-clients", "overview", userId],
  queryFn: getAgencyClientsOverview,
});

/** All of the agency's clients (active and archived), sorted by name — for selects and chips. */
export async function listAgencyClients(companyId: string) {
  return z.array(agencyClientSchema).parse(
    unwrap(await supabase.from("agency_clients").select("id, company_id, name, notes, archived_at, created_at").eq("company_id", companyId).order("name")) ?? [],
  );
}
export const agencyClientsQuery = (userId: string, companyId: string) => queryOptions({
  queryKey: ["employer", "agency-clients", "list", userId, companyId],
  queryFn: () => listAgencyClients(companyId),
});

export async function addClient(companyId: string, name: string, notes: string) {
  const v = { company_id: companyId, name: clientNameSchema.parse(name), notes: clientNotesSchema.parse(notes) || null };
  return unwrap(await supabase.from("agency_clients").insert(v).select("id").single());
}

export async function updateClient(id: string, name: string, notes: string) {
  const v = { name: clientNameSchema.parse(name), notes: clientNotesSchema.parse(notes) || null };
  return unwrap(await supabase.from("agency_clients").update(v).eq("id", id).select("id").single());
}

export async function setClientArchived(id: string, archived: boolean) {
  return unwrap(await supabase.from("agency_clients").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id).select("id").single());
}

/** Jobs tagged with the client keep existing — they just become "No client". */
export async function deleteClient(id: string) {
  unwrap(await supabase.from("agency_clients").delete().eq("id", id).select("id"));
}

/** Map of job id → client id for the agency's own jobs (chips and the client filter). */
export async function getJobClientMap(companyId: string) {
  const rows = unwrap(await supabase.from("jobs").select("id, client_id").eq("company_id", companyId)) as Array<{ id: string; client_id: string | null }> | null;
  return Object.fromEntries((rows ?? []).map((r) => [r.id, r.client_id])) as Record<string, string | null>;
}
export const jobClientMapQuery = (userId: string, companyId: string) => queryOptions({
  queryKey: ["employer", "agency-clients", "job-map", userId, companyId],
  queryFn: () => getJobClientMap(companyId),
});

/** "all" | "none" | a client id. */
export type ClientFilter = string;

/** Validate a ?client= URL value against the agency's known clients. Unknown values fall back to "all". */
export function parseClientParam(raw: unknown, validIds: readonly string[]): ClientFilter {
  if (raw === "none") return "none";
  if (typeof raw === "string" && validIds.includes(raw)) return raw;
  return "all";
}

/** Filter job rows by client. Jobs missing from the map count as "No client". */
export function filterJobsByClient<T extends { id: string }>(jobs: readonly T[], jobClients: Record<string, string | null>, filter: ClientFilter): T[] {
  if (filter === "all") return [...jobs];
  if (filter === "none") return jobs.filter((j) => !jobClients[j.id]);
  return jobs.filter((j) => jobClients[j.id] === filter);
}
