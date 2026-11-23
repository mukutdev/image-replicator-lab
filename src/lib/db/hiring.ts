import { supabase } from "@/integrations/supabase/client";
import { clearHeadcount, readHeadcount } from "@/lib/hiring-path";

let sending = false;
/** Sends the saved "How many employees?" answer once for a signed-in employer with a company, then forgets it. Silent on errors. */
export async function sendHiringHeadcount(call: (n: number) => PromiseLike<{ error: unknown }> = (n) => supabase.rpc("set_hiring_headcount", { _n: n })) {
  const n = readHeadcount();
  if (n === undefined || sending) return false;
  sending = true;
  try {
    const { error } = await call(n);
    if (error) console.warn("set_hiring_headcount failed", error);
    return !error;
  } catch (e) {
    console.warn("set_hiring_headcount failed", e);
    return false;
  } finally {
    clearHeadcount();
    sending = false;
  }
}
