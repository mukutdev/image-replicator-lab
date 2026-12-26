import { z } from "zod";
import { useContext, useEffect } from "react";
import { QueryClientContext, queryOptions, useQuery } from "@tanstack/react-query";
import { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const FALLBACK_CLIENT = new QueryClient();

/** B9 admin feature switches (public.feature_switches). Public read, never persisted; admin writes via admin_set_feature_switch. */
export type FeatureKey = "whatsapp_chat_button" | "help_tours_autostart" | "google_sign_in" | "chat_assistant" | "who_popup";

const switchSchema = z.object({ key: z.string(), label: z.string(), description: z.string(), enabled: z.boolean(), sort_order: z.number(), updated_at: z.string() });
export type FeatureSwitch = z.infer<typeof switchSchema>;

type Untyped = { from: (t: string) => { select: (c: string) => { order: (c: string) => Promise<{ data: unknown; error: { message: string } | null }> } } };

export async function getFeatureSwitches(): Promise<FeatureSwitch[]> {
  const { data, error } = await (supabase as unknown as Untyped).from("feature_switches").select("key, label, description, enabled, sort_order, updated_at").order("sort_order");
  if (error) throw new Error(error.message);
  return z.array(switchSchema).parse(data ?? []);
}

export const featureSwitchesQuery = () => queryOptions({ queryKey: ["public", "feature-switches"], queryFn: getFeatureSwitches, staleTime: 60_000 });

/** On unless an admin switched it off. Loading or a failed read keeps today's behaviour (on). */
export function useFeatureOn(key: FeatureKey): boolean {
  // Outside a QueryClientProvider (static renders, tests) there is no read: stay on.
  const client = useContext(QueryClientContext);
  const q = useQuery({ ...featureSwitchesQuery(), enabled: !!client }, client ?? FALLBACK_CLIENT);
  const row = q.data?.find((s) => s.key === key);
  return row ? row.enabled : true;
}

/** Off unless an admin switched it ON (stays off while loading or when the read fails). For new things that start switched off. */
export function useFeatureStrictOn(key: FeatureKey): boolean {
  const client = useContext(QueryClientContext);
  const q = useQuery({ ...featureSwitchesQuery(), enabled: !!client }, client ?? FALLBACK_CLIENT);
  return q.data?.find((s) => s.key === key)?.enabled === true;
}

export async function setFeatureSwitch(key: string, enabled: boolean): Promise<void> {
  const call = supabase.rpc.bind(supabase) as unknown as (n: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  const { error } = await call("admin_set_feature_switch", { _key: key, _enabled: enabled });
  if (error) throw new Error(error.message);
}

/** Off until the switches have loaded and this one is ON (chat assistant, Google sign-in).
 *  Dec 26: on some loads the first read was cancelled and never retried (query left pending + idle), which hid
 *  the Ask button and the Google button for good. A stuck read is fetched again. */
export function useFeatureStrict(key: FeatureKey): boolean {
  const q = useQuery(featureSwitchesQuery());
  const stuck = q.isPending && q.fetchStatus === "idle";
  const { refetch } = q;
  useEffect(() => { if (stuck) void refetch(); }, [stuck, refetch]);
  return q.data?.find((s) => s.key === key)?.enabled === true;
}
