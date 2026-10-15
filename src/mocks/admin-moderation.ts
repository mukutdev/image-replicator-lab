/* Moderation data for the admin control center. Shaped like future tables. */

export type AttentionType = "Reported users" | "Reported jobs" | "Flagged messages" | "Sensitive information detected" | "Failed payments";

export interface AttentionItem { id: string; type: AttentionType; title: string; reason: string; when: string; to: "/admin/reports" | "/admin/messages" | "/admin/sensitive" | "/admin/subscriptions" }

export const attentionItems: AttentionItem[] = [
  { id: "at1", type: "Reported users", title: "Hudson Logistics (employer)", reason: "Reported 3 times · asking for payment to apply", when: "12 min ago", to: "/admin/reports" },
  { id: "at2", type: "Reported users", title: "Eli Weiss (candidate)", reason: "Duplicate accounts detected", when: "3 hr ago", to: "/admin/reports" },
  { id: "at3", type: "Reported jobs", title: "“Earn $5,000/week from home”", reason: "Reported as scam by 3 candidates", when: "40 min ago", to: "/admin/reports" },
  { id: "at4", type: "Reported jobs", title: "Warehouse Supervisor · Passaic", reason: "Salary below NJ minimum wage", when: "Yesterday", to: "/admin/reports" },
  { id: "at5", type: "Flagged messages", title: "Hudson Logistics → Sarah L.", reason: "Off-platform payment request", when: "1 hr ago", to: "/admin/messages" },
  { id: "at6", type: "Sensitive information detected", title: "Message from Moshe K.", reason: "Looks like a Social Security number", when: "25 min ago", to: "/admin/sensitive" },
  { id: "at7", type: "Sensitive information detected", title: "Resume · Dina Klein", reason: "Looks like a bank account number", when: "2 hr ago", to: "/admin/sensitive" },
  { id: "at8", type: "Failed payments", title: "Brick Auto Group · Recruiter plan", reason: "Card declined · $425", when: "This morning", to: "/admin/subscriptions" },
];

export type ReportStatus = "open" | "dismissed" | "warned" | "suspended" | "removed";
export interface UserReport { id: string; reporter: string; target: string; target_type: "User" | "Job" | "Message"; reason: string; details: string; date: string; status: ReportStatus }

export const userReports: UserReport[] = [
  { id: "rp1", reporter: "Sarah Lieberman", target: "Hudson Logistics", target_type: "User", reason: "Scam / fraud", details: "Asked me to pay $50 for a background check before the interview.", date: "Oct 11, 2026", status: "open" },
  { id: "rp2", reporter: "Moshe Katz", target: "“Earn $5,000/week from home”", target_type: "Job", reason: "Fake job", details: "No company name, only a Telegram link.", date: "Oct 11, 2026", status: "open" },
  { id: "rp3", reporter: "Rachel Berger", target: "Warehouse Supervisor · Passaic", target_type: "Job", reason: "Misleading pay", details: "Listed $12/hr, below minimum wage.", date: "Oct 10, 2026", status: "open" },
  { id: "rp4", reporter: "Lakewood Home Furnishings", target: "Eli Weiss", target_type: "User", reason: "Duplicate account", details: "Same person applied 4 times under different emails.", date: "Oct 10, 2026", status: "open" },
  { id: "rp5", reporter: "Miriam Stein", target: "Message from Brick Auto Group", target_type: "Message", reason: "Harassment", details: "Rude messages after I declined the offer.", date: "Oct 9, 2026", status: "open" },
  { id: "rp6", reporter: "David Rosen", target: "Monroe Movers", target_type: "User", reason: "No-show interviewer", details: "Never showed up, twice.", date: "Oct 8, 2026", status: "dismissed" },
  { id: "rp7", reporter: "Tova Green", target: "Front Desk Coordinator", target_type: "Job", reason: "Discriminatory wording", details: "Says 'young women preferred'.", date: "Oct 7, 2026", status: "warned" },
];

export interface ModMessage { id: string; from: string; body: string; time: string; flagged?: boolean; hidden?: boolean }
export interface FlaggedConversation { id: string; between: string; sender: string; job: string; reason: string; flagged_at: string; status: "flagged" | "dismissed" | "actioned"; messages: ModMessage[] }

export const flaggedConversations: FlaggedConversation[] = [
  {
    id: "fc1", between: "Hudson Logistics ↔ Sarah Lieberman", sender: "Hudson Logistics", job: "Dispatcher", reason: "Off-platform payment request", flagged_at: "1 hr ago", status: "flagged",
    messages: [
      { id: "m1", from: "Hudson Logistics", body: "Hi Sarah, we'd like to move forward with your application.", time: "9:02 AM" },
      { id: "m2", from: "Sarah Lieberman", body: "Great, thank you! What are the next steps?", time: "9:10 AM" },
      { id: "m3", from: "Hudson Logistics", body: "Please send $50 by Zelle for the background check and we'll book your interview.", time: "9:14 AM", flagged: true },
    ],
  },
  {
    id: "fc2", between: "Brick Auto Group ↔ Miriam Stein", sender: "Brick Auto Group", job: "Office Manager", reason: "Reported for harassment", flagged_at: "Yesterday", status: "flagged",
    messages: [
      { id: "m1", from: "Miriam Stein", body: "Thanks for the offer, but I've accepted another role.", time: "Mon 2:30 PM" },
      { id: "m2", from: "Brick Auto Group", body: "You're wasting our time. Don't bother applying anywhere around here again.", time: "Mon 2:41 PM", flagged: true },
    ],
  },
  {
    id: "fc3", between: "Monsey Provisions ↔ Moshe Katz", sender: "Moshe Katz", job: "Sales Associate", reason: "Contains sensitive information", flagged_at: "25 min ago", status: "flagged",
    messages: [
      { id: "m1", from: "Monsey Provisions", body: "Can you fill in the onboarding form?", time: "11:20 AM" },
      { id: "m2", from: "Moshe Katz", body: "Sure, my SSN is ***-**-4821 if you need it now.", time: "11:24 AM", flagged: true },
    ],
  },
];

export type SensitiveKind = "Social Security number" | "Bank account number" | "Card number" | "Password" | "ID number";
export interface SensitiveItem { id: string; kind: SensitiveKind; source: "Message" | "Job post" | "Resume"; user: string; excerpt: string; detected: string; status: "pending" | "approved" | "redacted" | "removed" }

export const sensitiveItems: SensitiveItem[] = [
  { id: "si1", kind: "Social Security number", source: "Message", user: "Moshe Katz", excerpt: "Sure, my SSN is ***-**-4821 if you need it now.", detected: "25 min ago", status: "pending" },
  { id: "si2", kind: "Bank account number", source: "Resume", user: "Dina Klein", excerpt: "Direct deposit: Chase acct ******7730, routing *****0021", detected: "2 hr ago", status: "pending" },
  { id: "si3", kind: "Card number", source: "Message", user: "Hudson Logistics", excerpt: "Or pay by card: **** **** **** 1094, exp 08/28", detected: "3 hr ago", status: "pending" },
  { id: "si4", kind: "Password", source: "Job post", user: "Monroe Movers", excerpt: "Log in to our portal with user: hiring / pass: ********", detected: "Yesterday", status: "pending" },
  { id: "si5", kind: "ID number", source: "Resume", user: "Chaim Gold", excerpt: "NJ Driver License: *****-*****-42817", detected: "Yesterday", status: "pending" },
  { id: "si6", kind: "Social Security number", source: "Job post", user: "Bergen Care Group", excerpt: "Applicants must include SSN (e.g. ***-**-0000) in cover letter.", detected: "2 days ago", status: "pending" },
];

export interface AuditEntry { id: string; at: string; admin: string; action: string; target_type: "User" | "Job" | "Message" | "Report" | "Content"; target: string; reason: string }

export const adminNames = ["Avi Stern", "Leah Gross", "Daniel Roth"];

export const auditSeed: AuditEntry[] = [
  { id: "au1", at: "2026-10-11 08:42", admin: "Leah Gross", action: "Remove", target_type: "Job", target: "“Crypto trading assistant”", reason: "Scam job – sent to employer" },
  { id: "au2", at: "2026-10-11 08:15", admin: "Avi Stern", action: "Suspend", target_type: "User", target: "Quick Cash Staffing", reason: "Repeated fake postings · permanent" },
  { id: "au3", at: "2026-10-10 17:30", admin: "Daniel Roth", action: "Redact", target_type: "Content", target: "Resume · Yaakov Levi", reason: "Bank account number" },
  { id: "au4", at: "2026-10-10 15:02", admin: "Leah Gross", action: "Warn", target_type: "Report", target: "Front Desk Coordinator", reason: "Discriminatory wording" },
  { id: "au5", at: "2026-10-10 11:48", admin: "Avi Stern", action: "Approve", target_type: "Job", target: "Showroom Salesperson", reason: "" },
  { id: "au6", at: "2026-10-09 19:20", admin: "Daniel Roth", action: "Hide message", target_type: "Message", target: "Message from Brick Auto Group", reason: "Abusive language" },
  { id: "au7", at: "2026-10-09 10:05", admin: "Avi Stern", action: "Dismiss", target_type: "Report", target: "Monroe Movers", reason: "Not a policy violation" },
  { id: "au8", at: "2026-10-08 14:33", admin: "Leah Gross", action: "Reactivate", target_type: "User", target: "Rivka Adler", reason: "Appeal accepted" },
  { id: "au9", at: "2026-10-07 09:12", admin: "Daniel Roth", action: "Feature", target_type: "Job", target: "Office Administrator", reason: "Boost purchased" },
];
