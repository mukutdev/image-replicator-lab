import { z } from "zod";

/** Shown under the password field, and used as the message when a password fails the rule. */
export const PASSWORD_RULE = "At least 8 characters, with letters and numbers";

export const PASSWORD_ERROR = "Use at least 8 characters with letters and numbers.";

/** Matches what Supabase now enforces: 8+ characters, at least one letter and one number. */
export const passwordSchema = z
  .string()
  .min(8, PASSWORD_ERROR)
  .max(72, PASSWORD_ERROR)
  .regex(/[A-Za-z]/, PASSWORD_ERROR)
  .regex(/\d/, PASSWORD_ERROR);

/** The field's error message for a password, or undefined when it passes. */
export function passwordError(value: string): string | undefined {
  const r = passwordSchema.safeParse(value);
  return r.success ? undefined : PASSWORD_ERROR;
}
