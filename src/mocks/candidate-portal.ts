// Mock data for the signed-in candidate "Mukut". Shaped like future DB rows.
import type { ApplicationStatus, JobMatch } from "./types";

export const currentCandidate = {
  id: "cand_mukut",
  full_name: "Mukut",
  email: "mukut@example.com",
  phone: "+1 (732) 555-0142",
  city: "Lakewood",
  state: "NJ" as const,
  headline: "Retail & operations professional",
  profile_strength: 70,
};

export const candidateMatches: JobMatch[] = [
  { id: "cm_01", job_id: "job_18", candidate_id: "cand_mukut", tier: "strong", score: 94, reasons: ["Retail experience", "Brooklyn commute", "Salary fits"], created_at: "2026-09-26" },
  { id: "cm_02", job_id: "job_07", candidate_id: "cand_mukut", tier: "strong", score: 91, reasons: ["Office management", "Lakewood", "Salary fits"], created_at: "2026-09-26" },
  { id: "cm_03", job_id: "job_08", candidate_id: "cand_mukut", tier: "strong", score: 88, reasons: ["Team lead experience", "Monsey", "Full-time"], created_at: "2026-09-25" },
  { id: "cm_04", job_id: "job_03", candidate_id: "cand_mukut", tier: "good", score: 82, reasons: ["Scheduling skills", "Passaic", "Hours fit"], created_at: "2026-09-25" },
  { id: "cm_05", job_id: "job_10", candidate_id: "cand_mukut", tier: "good", score: 79, reasons: ["Inventory work", "Monroe", "Salary close"], created_at: "2026-09-24" },
  { id: "cm_06", job_id: "job_13", candidate_id: "cand_mukut", tier: "good", score: 76, reasons: ["Admin skills", "Hybrid", "Salary fits"], created_at: "2026-09-24" },
  { id: "cm_07", job_id: "job_16", candidate_id: "cand_mukut", tier: "potential", score: 67, reasons: ["Excel skills", "Brooklyn", "Learning role"], created_at: "2026-09-23" },
  { id: "cm_08", job_id: "job_04", candidate_id: "cand_mukut", tier: "potential", score: 63, reasons: ["Billing basics", "Passaic", "Part-time ok"], created_at: "2026-09-22" },
];

/** Candidate-facing wording for application statuses. */
export const candidateStatusLabels: Record<ApplicationStatus, string> = {
  submitted: "Sent",
  reviewing: "Viewed",
  offer: "Shortlisted",
  interview: "Interview",
  hired: "Hired",
  rejected: "Not selected",
  withdrawn: "Withdrawn",
};

export interface TimelineEvent {
  label: string;
  date: string;
  note?: string;
}

export interface CandidateApplication {
  id: string;
  job_id: string;
  status: ApplicationStatus;
  applied_at: string;
  timeline: TimelineEvent[];
}

export const candidateApplications: CandidateApplication[] = [
  { id: "ca_01", job_id: "job_18", status: "submitted", applied_at: "2026-09-26", timeline: [{ label: "Application sent", date: "2026-09-26" }] },
  { id: "ca_02", job_id: "job_03", status: "reviewing", applied_at: "2026-09-24", timeline: [{ label: "Application sent", date: "2026-09-24" }, { label: "Viewed by employer", date: "2026-09-25" }] },
  { id: "ca_03", job_id: "job_07", status: "offer", applied_at: "2026-09-22", timeline: [{ label: "Application sent", date: "2026-09-22" }, { label: "Viewed by employer", date: "2026-09-23" }, { label: "Shortlisted", date: "2026-09-25", note: "You're in the top 5 candidates." }] },
  { id: "ca_04", job_id: "job_08", status: "interview", applied_at: "2026-09-18", timeline: [{ label: "Application sent", date: "2026-09-18" }, { label: "Viewed by employer", date: "2026-09-19" }, { label: "Shortlisted", date: "2026-09-21" }, { label: "Interview scheduled", date: "2026-09-24", note: "Thursday, Oct 1 at 11:00 AM" }] },
  { id: "ca_05", job_id: "job_13", status: "rejected", applied_at: "2026-09-10", timeline: [{ label: "Application sent", date: "2026-09-10" }, { label: "Viewed by employer", date: "2026-09-12" }, { label: "Not selected", date: "2026-09-17", note: "The employer went with another candidate." }] },
];

export const savedJobs: { job_id: string; closed: boolean; saved_at: string }[] = [
  { job_id: "job_07", closed: false, saved_at: "2026-09-25" },
  { job_id: "job_10", closed: false, saved_at: "2026-09-24" },
  { job_id: "job_16", closed: false, saved_at: "2026-09-22" },
  { job_id: "job_02", closed: true, saved_at: "2026-09-10" },
  { job_id: "job_12", closed: true, saved_at: "2026-09-05" },
];

export interface ChatMessage {
  id: string;
  from: "me" | "employer";
  body: string;
  time: string;
}

export interface CandidateConversation {
  id: string;
  company_id: string;
  company_name: string;
  contact: string;
  job_title: string;
  unread: number;
  last_time: string;
  messages: ChatMessage[];
}

export const candidateConversations: CandidateConversation[] = [
  {
    id: "cc_01", company_id: "co_03", company_name: "Monsey Provisions", contact: "Leah G., Hiring manager", job_title: "Warehouse Supervisor", unread: 2, last_time: "10:24 AM",
    messages: [
      { id: "1", from: "employer", body: "Hi Mukut, thanks for applying. Your team lead experience stood out.", time: "Yesterday" },
      { id: "2", from: "me", body: "Thank you! I'd love to learn more about the role.", time: "Yesterday" },
      { id: "3", from: "employer", body: "Great. Are you free Thursday at 11 AM for an interview?", time: "10:20 AM" },
      { id: "4", from: "employer", body: "It's on-site at our Monsey warehouse.", time: "10:24 AM" },
    ],
  },
  {
    id: "cc_02", company_id: "co_02", company_name: "Lakewood Learning Academy", contact: "Rivka S., Principal", job_title: "School Office Manager", unread: 0, last_time: "Mon",
    messages: [
      { id: "1", from: "employer", body: "We've shortlisted you for the office manager role.", time: "Mon" },
      { id: "2", from: "me", body: "Wonderful news, thank you. What are the next steps?", time: "Mon" },
    ],
  },
  {
    id: "cc_03", company_id: "co_01", company_name: "Bergen Care Group", contact: "Dana P., Recruiter", job_title: "Scheduling Coordinator", unread: 1, last_time: "Sep 24",
    messages: [{ id: "1", from: "employer", body: "Hi Mukut, could you share your availability for next week?", time: "Sep 24" }],
  },
];

export const alertCategories = ["Sales", "Office Admin", "Operations", "Retail", "Warehouse", "Driver", "Bookkeeping", "Customer Service", "Healthcare", "Education"];
export const alertLocations = ["Brooklyn", "Lakewood", "Monsey", "Monroe", "Passaic", "Manhattan", "Williamsburg"];
