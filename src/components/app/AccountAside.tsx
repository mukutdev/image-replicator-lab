import { Link } from "@tanstack/react-router";
import { SUPPORT_EMAIL } from "@/config/settings";
import { SectionCard } from "./SectionCard";

/** Right column for account settings: who is signed in, sign-in tips and help. */
export function AccountAside({ email, name, roleLabel }: { email: string; name: string | null | undefined; roleLabel: string }) {
  return <>
    <SectionCard title="Your account">
      <dl className="space-y-2 text-sm">
        <div><dt className="text-xs text-muted-foreground">Name</dt><dd className="truncate font-medium text-ink">{name?.trim() || "Not added yet"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Sign-in email</dt><dd className="truncate font-medium text-ink">{email}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Account</dt><dd className="font-medium text-ink">{roleLabel}</dd></div>
      </dl>
    </SectionCard>
    <SectionCard title="Signing in">
      <p className="text-sm text-muted-foreground">You can always sign in with a 6-digit code sent to your email. A password is optional.</p>
    </SectionCard>
    <SectionCard title="Need help?">
      <p className="text-sm text-muted-foreground">Email us at <a className="font-medium text-primary hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or read the <Link to="/help" className="font-medium text-primary hover:underline">help page</Link>.</p>
    </SectionCard>
  </>;
}
