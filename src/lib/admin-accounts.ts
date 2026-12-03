import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { paymentErrorMessage } from "@/lib/payments";

/** Admin accounts and roles via the admin-only "admin-accounts" function (B8). Removal stays in admin-users. */
export const ACCOUNT_ROLES = ["candidate", "employer", "admin"] as const;
export type AccountRole = typeof ACCOUNT_ROLES[number];
export const ROLE_LABEL: Record<AccountRole, string> = { candidate: "Job seeker", employer: "Employer", admin: "Admin" };

const accountSchema = z.object({
  id: z.string(), email: z.string().nullable(), full_name: z.string().nullable(), created_at: z.string().nullable(),
  roles: z.array(z.enum(ACCOUNT_ROLES)),
});
export type AdminAccount = z.infer<typeof accountSchema>;

async function call(body: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke("admin-accounts", { body });
  if (error) throw new Error(await paymentErrorMessage(error));
  if (data && typeof data === "object" && "error" in data && data.error) throw new Error(String(data.error));
  return data;
}

export async function findAccounts(q: string): Promise<AdminAccount[]> {
  if (q.trim().length < 2) return [];
  return z.object({ users: z.array(accountSchema) }).parse(await call({ action: "find", q: q.trim() })).users;
}
export async function createAccount(email: string, fullName: string, role: AccountRole): Promise<AdminAccount | null> {
  return z.object({ user: accountSchema.nullable() }).parse(await call({ action: "create", email: email.trim(), full_name: fullName.trim(), role })).user;
}
export async function setAccountRole(userId: string, role: AccountRole, enabled: boolean): Promise<AdminAccount | null> {
  return z.object({ user: accountSchema.nullable() }).parse(await call({ action: "set_role", user_id: userId, role, enabled })).user;
}
