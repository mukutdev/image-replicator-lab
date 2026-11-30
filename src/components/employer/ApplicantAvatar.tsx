import { CandidateAvatar } from "@/components/jobsanytime/CandidateAvatar";
export { AVATAR_TONES, avatarTone, applicantInitials } from "@/lib/avatar-identity";
export function ApplicantAvatar({ name, seed, className }: { name?: string | null | undefined; seed?: string | null | undefined; className?: string }) {
  return <CandidateAvatar userId={seed ?? ""} name={name} className={className} />;
}
