import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

const tokenSchema = z.string().uuid();
const preferenceSchema = z.object({ subscribed: z.boolean() });
const unsubscribeSchema = z.object({ ok: z.boolean() });

export async function myWeeklyEmail() {
  const { data, error } = await supabase.rpc("my_weekly_email");
  if (error) throw new Error(error.message);
  return preferenceSchema.parse(data);
}

export async function setMyWeeklyEmail(on: boolean) {
  const { data, error } = await supabase.rpc("set_my_weekly_email", { _on: z.boolean().parse(on) });
  if (error) throw new Error(error.message);
  return preferenceSchema.parse(data);
}

export const weeklyEmailKey = (userId: string) => ["weekly-email", userId] as const;

async function weeklyUnsubscribe(token: string) {
  const { data, error } = await supabase.rpc("weekly_unsubscribe", { _token: token });
  if (error) throw new Error(error.message);
  return unsubscribeSchema.parse(data);
}

/** Page-owned promises survive effect replay without persisting tokens or retrying a write. */
export function createWeeklyUnsubscriber(send = weeklyUnsubscribe) {
  const calls = new Map<string, Promise<{ ok: boolean }>>();
  return (token: unknown): Promise<{ ok: boolean }> => {
    const parsed = tokenSchema.safeParse(token);
    if (!parsed.success) return Promise.resolve({ ok: false });
    const existing = calls.get(parsed.data);
    if (existing) return existing;
    const pending = Promise.resolve().then(() => send(parsed.data));
    calls.set(parsed.data, pending);
    return pending;
  };
}