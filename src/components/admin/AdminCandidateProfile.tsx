import { FileText, Mail, ShieldCheck, CircleUserRound } from "lucide-react";
import { ProfileCard, ProfileHeader, ProfileSkeleton } from "@/components/profiles/ProfilePresentation";
import { AdminResume } from "./AdminResume";
import { fmtDate } from "./AdminKit";
import { resumeFileName } from "@/components/candidate/ResumeFileCard";
import type { AdminUser, userDetails } from "@/lib/db/admin";

type Details = Extract<Awaited<ReturnType<typeof userDetails>>, { kind: "candidate" }>;
export function AdminCandidateProfile({ user, details, loading, error }: { user: AdminUser; details?: Details | undefined; loading: boolean; error?: Error | null | undefined }) {
  if (loading) return <ProfileSkeleton />;
  const p = details?.profile;
  const name = user.removed_at ? "Removed user" : user.full_name || "No name yet";
  return <div className="space-y-5"><ProfileHeader userId={user.id} name={name} headline={p?.headline} location={[p?.city, p?.state].filter(Boolean).join(", ")} openToWork={p?.visible_to_employers} badge={<span className="rounded-full border border-profile-on-hero/20 bg-profile-on-hero/15 px-3 py-1 text-xs font-semibold">{user.removed_at ? "Removed" : user.suspended ? "Suspended" : "Active account"}</span>} />
    {error ? <p role="alert" className="text-sm text-destructive">{error.message}</p> : null}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="profile-stagger space-y-5">{(!user.removed_at && user.email) || user.phone ? <ProfileCard title="Contact" icon={Mail}><dl className="space-y-4 text-sm">{!user.removed_at && user.email ? <div><dt className="mb-1 text-xs text-muted-foreground">Email</dt><dd className="break-all text-ink">{user.email}</dd></div> : null}{user.phone ? <div><dt className="mb-1 text-xs text-muted-foreground">Phone</dt><dd className="text-ink">{user.phone}</dd></div> : null}</dl></ProfileCard> : null}<ProfileCard title="Account" icon={CircleUserRound}><dl className="grid gap-5 text-sm sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Joined</dt><dd className="mt-1 font-medium text-ink">{fmtDate(user.created_at)}</dd></div><div><dt className="text-xs text-muted-foreground">Applications</dt><dd className="mt-1 font-medium text-ink nums">{details?.applications ?? "—"}</dd></div>{user.removed_at ? <div><dt className="text-xs text-muted-foreground">Removed</dt><dd className="mt-1 text-ink">{fmtDate(user.removed_at)}</dd></div> : null}</dl></ProfileCard></div>
      <aside className="profile-stagger min-w-0 space-y-5">{p?.resume_path ? <ProfileCard title="Resume" icon={FileText}><p className="mb-4 break-words text-sm font-medium text-ink">{resumeFileName(p.resume_path, p.resume_file_name)}</p><AdminResume path={p.resume_path} fileName={p.resume_file_name} name={name} email={user.email} /></ProfileCard> : null}{p ? <ProfileCard title="Privacy status" icon={ShieldCheck}><dl className="space-y-4 text-sm"><div><dt className="text-xs text-muted-foreground">Visible to employers</dt><dd className="mt-1 text-ink">{p.visible_to_employers ? "Yes" : "No"}</dd></div><div><dt className="text-xs text-muted-foreground">Shares contact when applying</dt><dd className="mt-1 text-ink">{p.share_contact ? "Yes" : "No"}</dd></div></dl></ProfileCard> : null}</aside>
    </div>
  </div>;
}