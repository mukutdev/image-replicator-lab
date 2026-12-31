import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

// Item 3 (Dec 31): daily WhatsApp text queue. Approval by text is the only way in; these only change the order
// or hold a job back from groups (it stays on the website). Server validates every move.

const item = z.object({
  job_id: z.string(),
  title: z.string(),
  slug: z.string().nullable().default(null),
  published_at: z.string().nullable().default(null),
  removed: z.boolean().default(false),
  position: z.number(),
  next_batch: z.boolean().default(false),
});
export type QueueItem = z.infer<typeof item>;
const items = z
  .array(item)
  .nullable()
  .transform((v) => v ?? []);

const employerSchema = z.object({
  on_plan: z.boolean().default(false),
  per_day: z.number().default(0),
  next_send_at: z.string().nullable().default(null),
  sent_today_at: z.string().nullable().default(null),
  items,
  sent: z
    .array(
      z.object({
        job_id: z.string(),
        title: z.string(),
        slug: z.string().nullable().default(null),
        sent_at: z.string(),
      }),
    )
    .nullable()
    .transform((v) => v ?? []),
});
export type EmployerQueue = z.infer<typeof employerSchema>;

const adminSchema = z.object({
  companies: z
    .array(
      z.object({
        company_id: z.string(),
        company: z.string(),
        per_day: z.number().default(0),
        order: z.number(),
        waiting: z.number().default(0),
        sent_today_at: z.string().nullable().default(null),
        next_send_at: z.string().nullable().default(null),
        items,
      }),
    )
    .nullable()
    .transform((v) => v ?? []),
  sent: z
    .array(
      z.object({
        company: z.string(),
        sent_at: z.string(),
        jobs: z.number(),
        titles: z
          .array(z.string())
          .nullable()
          .transform((v) => v ?? []),
        delivery: z.string().nullable().default(null),
      }),
    )
    .nullable()
    .transform((v) => v ?? []),
});
export type AdminQueue = z.infer<typeof adminSchema>;

const message = (e: unknown) =>
  e && typeof e === "object" && "message" in e
    ? String((e as { message: unknown }).message)
    : "That didn't go through. Try again.";
async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (
    supabase.rpc as unknown as (
      n: string,
      a?: Record<string, unknown>,
    ) => Promise<{ data: T; error: unknown }>
  )(name, args);
  if (error) throw new Error(message(error));
  return data;
}

export const employerQueueQuery = (userId: string) =>
  queryOptions({
    queryKey: ["employer", "whatsapp-queue", userId],
    queryFn: async () => employerSchema.parse(await rpc<unknown>("employer_whatsapp_queue")),
    staleTime: 30_000,
  });
export const adminQueueQuery = (adminId: string) =>
  queryOptions({
    queryKey: ["admin", "whatsapp-queue", adminId],
    queryFn: async () => adminSchema.parse(await rpc<unknown>("admin_whatsapp_queue")),
    staleTime: 30_000,
  });

export const employerQueueMove = (jobId: string, dir: -1 | 1) =>
  rpc<void>("employer_whatsapp_queue_move", { _job_id: jobId, _dir: dir });
export const employerQueueHold = (jobId: string, remove: boolean) =>
  rpc<void>("employer_whatsapp_queue_hold", { _job_id: jobId, _remove: remove });
export const adminQueueMove = (companyId: string, jobId: string, dir: -1 | 1) =>
  rpc<void>("admin_whatsapp_queue_move", { _company_id: companyId, _job_id: jobId, _dir: dir });
export const adminQueueHold = (companyId: string, jobId: string, remove: boolean) =>
  rpc<void>("admin_whatsapp_queue_hold", {
    _company_id: companyId,
    _job_id: jobId,
    _remove: remove,
  });
export const adminCompanyMove = (companyId: string, dir: -1 | 1) =>
  rpc<void>("admin_whatsapp_company_move", { _company_id: companyId, _dir: dir });

/** "Today at 9:30 AM" / "Fri, Jan 2 at 11:00 AM" in New York time (the posting clock). */
export function nyTime(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = (x: Date) => x.toLocaleDateString("en-US", { timeZone: "America/New_York" });
  const time = d.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  });
  if (day(d) === day(now)) return `Today at ${time}`;
  return `${d.toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" })} at ${time}`;
}

/** One line under the queue title explaining when the next post goes out. */
export function nextPostLine(
  q: {
    per_day: number;
    next_send_at: string | null;
    sent_today_at: string | null;
    waiting: number;
  },
  now = new Date(),
): string {
  if (q.per_day <= 0) return "Daily WhatsApp posts come with a monthly plan.";
  if (q.waiting === 0)
    return "Nothing waiting. Jobs appear here once they're approved for the WhatsApp groups.";
  if (q.next_send_at)
    return `Next post: ${nyTime(q.next_send_at, now)} (New York time) · top ${q.per_day} go out`;
  if (q.sent_today_at)
    return `Posted ${nyTime(q.sent_today_at, now).replace(/^Today/, "today")}. Next post on the next posting day.`;
  return "Next post on the next posting day (from 9:30 AM New York time).";
}
