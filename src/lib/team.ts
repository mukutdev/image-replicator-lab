import { z } from "zod";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { sessionQueryKey } from "@/lib/auth";

/** B7 Team members over team_* RPCs and the team-invite-email function. Access is enforced in the database. */
type RpcResult = { data: unknown; error: { message: string } | null };
const rpc = async (name: string, args: Record<string, unknown> = {}): Promise<unknown> => {
  const { data, error } = await (supabase.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<RpcResult>)(name, args);
  if (error) throw new Error(error.message);
  return data;
};

const memberSchema = z.object({ user_id: z.string(), role: z.enum(["owner", "member"]), joined_at: z.string(), full_name: z.string().nullable(), email: z.string().nullable() });
const inviteSchema = z.object({ id: z.string(), email: z.string(), created_at: z.string() });
const overviewSchema = z.object({ company_id: z.string(), my_role: z.enum(["owner", "member"]).nullable(), members: z.array(memberSchema), invites: z.array(inviteSchema) });
export type TeamOverview = z.infer<typeof overviewSchema>;
export type TeamMember = z.infer<typeof memberSchema>;

export const teamQuery = (userId: string) => queryOptions({ queryKey: ["employer", "team", userId], queryFn: async () => overviewSchema.parse(await rpc("team_overview")), staleTime: 30_000 });

export async function inviteTeamMember(email: string): Promise<{ emailed: boolean; message?: string }> {
  const r = z.object({ id: z.string() }).parse(await rpc("team_invite", { _email: email.trim() }));
  return sendTeamInviteEmail(r.id);
}
export async function sendTeamInviteEmail(inviteId: string): Promise<{ emailed: boolean; message?: string }> {
  const { data, error } = await supabase.functions.invoke("team-invite-email", { body: { invite_id: inviteId } });
  if (error || (data && typeof data === "object" && "error" in data && data.error)) {
    return { emailed: false, message: "The invite was saved, but the email didn't send. Use Resend to try again." };
  }
  return { emailed: true };
}
export const cancelTeamInvite = async (inviteId: string) => { await rpc("team_revoke_invite", { _invite_id: inviteId }); };
export const removeTeamMember = async (userId: string) => { await rpc("team_remove_member", { _user_id: userId }); };

/**
 * After sign-in: join any company that invited this email. On a join, cached session/company reads are dropped
 * so the employer area loads with the new membership. Never throws: a failure just means no join.
 */
export async function acceptTeamInvites(qc: QueryClient): Promise<{ joined: number; message: string | null }> {
  try {
    const r = z.object({ joined: z.number(), message: z.string().nullable().optional() }).parse(await rpc("team_accept_invites"));
    if (r.joined > 0) { qc.removeQueries({ queryKey: sessionQueryKey }); qc.removeQueries({ queryKey: ["employer", "my-company"] }); }
    return { joined: r.joined, message: r.message ?? null };
  } catch {
    return { joined: 0, message: null };
  }
}
