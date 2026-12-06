import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ApplicationStatus } from "@/lib/db/types";

/** Pipeline order. Not a fit sits outside it. */
export const PIPELINE: ApplicationStatus[] = ["applied", "reviewed", "interview", "hired"];
export const UNDO_HIRE_DAYS = 14;

/** One stage back, or null at New / outside the pipeline. */
export function previousStage(status: ApplicationStatus): ApplicationStatus | null {
  const i = PIPELINE.indexOf(status);
  return i > 0 ? PIPELINE[i - 1]! : null;
}

/** Undo hire is allowed only within 14 days of the hire. Unknown date → allowed (server decides). */
export function canUndoHire(hiredAt: string | null | undefined, now = Date.now()) {
  if (!hiredAt) return true;
  const t = Date.parse(hiredAt);
  return Number.isNaN(t) || now - t <= UNDO_HIRE_DAYS * 86_400_000;
}

/** Which actions the employer is offered for a stage. */
export function stageActions(status: ApplicationStatus) {
  return {
    moveBack: status !== "applied" && status !== "hired" && status !== "not_a_fit" ? previousStage(status) : null,
    undoHire: status === "hired",
    notAFit: status !== "hired" && status !== "not_a_fit",
    reopen: status === "not_a_fit",
  };
}

async function call(name: string, args?: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await (supabase.rpc as unknown as (n: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(name, args);
  if (error) throw new Error(error.message);
  const r = data as { ok?: boolean; message?: string; error?: string } | null;
  if (r && typeof r === "object" && r.ok === false) throw new Error(r.message ?? r.error ?? "Please try again.");
  return data;
}

const uuid = z.string().uuid();
export const moveApplicationBack = (id: string, reason?: string) =>
  call("employer_move_application_back", { _application_id: uuid.parse(id), ...(reason?.trim() ? { _reason: reason.trim().slice(0, 500) } : {}) });
export const reopenApplication = (id: string) => call("employer_reopen_application", { _application_id: uuid.parse(id) });

const status = z.enum(["applied", "reviewed", "interview", "hired", "not_a_fit"]);
const timelineRow = z.object({
  changed_at: z.string(),
  changed_by_name: z.string().nullable().optional().transform((v) => v ?? ""),
  from_status: status.nullable().optional().transform((v) => v ?? null),
  to_status: status,
  reason: z.string().nullable().optional().transform((v) => v ?? ""),
});
export type TimelineRow = z.infer<typeof timelineRow>;

export async function getApplicationTimeline(id: string): Promise<TimelineRow[]> {
  const rows = z.array(timelineRow).parse((await call("application_timeline", { _application_id: uuid.parse(id) })) ?? []);
  return rows.sort((a, b) => Date.parse(b.changed_at) - Date.parse(a.changed_at));
}
export const applicationTimelineQuery = (scope: "employer" | "candidate", userId: string, id: string) =>
  queryOptions({ queryKey: [scope, "application-timeline", userId, id], queryFn: () => getApplicationTimeline(id), staleTime: 30_000 });

/** Latest moment the application reached Hired. */
export const hiredAt = (rows: TimelineRow[]) => rows.find((r) => r.to_status === "hired")?.changed_at ?? null;

/** A move is "back" when it goes to an earlier pipeline stage or reopens from Not a fit. */
export function isBackMove(r: TimelineRow) {
  if (!r.from_status) return false;
  if (r.from_status === "not_a_fit") return true;
  return PIPELINE.indexOf(r.to_status) >= 0 && PIPELINE.indexOf(r.to_status) < PIPELINE.indexOf(r.from_status);
}

/** Seeker progress: stages reached (oldest first) from first-reach rows. */
export function reachedStages(rows: TimelineRow[]): { status: ApplicationStatus; at: string }[] {
  const firsts = new Map<ApplicationStatus, string>();
  for (const r of [...rows].sort((a, b) => Date.parse(a.changed_at) - Date.parse(b.changed_at))) if (!firsts.has(r.to_status)) firsts.set(r.to_status, r.changed_at);
  return [...firsts].map(([s, at]) => ({ status: s, at })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export type TimelineFirst = { application_id: string; to_status: ApplicationStatus; first_at: string };
/** Group my_application_timelines() rows into reached stages per application, oldest first. */
export function groupTimelines(rows: TimelineFirst[]): Map<string, { status: ApplicationStatus; at: string }[]> {
  const out = new Map<string, { status: ApplicationStatus; at: string }[]>();
  for (const r of rows) {
    const list = out.get(r.application_id) ?? [];
    const prev = list.find((x) => x.status === r.to_status);
    if (!prev) list.push({ status: r.to_status, at: r.first_at });
    else if (Date.parse(r.first_at) < Date.parse(prev.at)) prev.at = r.first_at;
    out.set(r.application_id, list);
  }
  for (const list of out.values()) list.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return out;
}
/** One request for every application's stage dates (seeker Applications list). */
export const myTimelinesQuery = (userId: string) =>
  queryOptions({
    queryKey: ["candidate", "application-timelines", userId],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_application_timelines");
      if (error) throw new Error(error.message);
      return groupTimelines((data ?? []) as TimelineFirst[]);
    },
  });

/** When the employer first viewed each of my applications (opened it, or moved it past Applied). Aron Dec 6. */
export const myApplicationViewsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["candidate", "application-views", userId],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_application_views" as never);
      if (error) throw new Error(error.message);
      const rows = z.array(z.object({ application_id: z.string(), viewed_at: z.string() })).catch([]).parse(data ?? []);
      return new Map(rows.map((r) => [r.application_id, r.viewed_at]));
    },
  });
