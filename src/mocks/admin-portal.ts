import { MONTHLY_PLANS } from "@/config/plans";
/** Mock data for the admin console. Deterministic so SSR and client match. */
import { companies } from "./companies";
import { jobs } from "./jobs";
import { categoryLabel, popularCategories } from "@/config/categories";

export type RowStatus = "active" | "blocked" | "pending" | "flagged" | "suspended" | "deleted" | "removed";

const first = ["Sarah", "Moshe", "Rivka", "David", "Leah", "Yosef", "Miriam", "Ari", "Chana", "Eli", "Tova", "Daniel", "Esther", "Shlomo", "Naomi", "Avi", "Rachel", "Benny", "Dina", "Yaakov"];
const last = ["Lieberman", "Katz", "Stein", "Rosen", "Green", "Cohen", "Adler", "Brenner", "Levy", "Weiss", "Friedman", "Klein"];
const towns = ["Brooklyn, NY", "Lakewood, NJ", "Monsey, NY", "Monroe, NY", "Passaic, NJ", "Manhattan, NY", "Williamsburg, NY"];
const cats = popularCategories().map((c) => c.name);
const pick = <T,>(a: T[], i: number) => a[i % a.length]!;
const day = (i: number) => {
  const d = new Date(Date.UTC(2026, 8, 26 - (i % 60)));
  return d.toISOString().slice(0, 10);
};

export interface AdminCandidate { id: string; name: string; email: string; location: string; category: string; joined: string; applications: number; whatsapp: boolean; status: RowStatus }
export const adminCandidates: AdminCandidate[] = Array.from({ length: 46 }, (_, i) => {
  const n = `${pick(first, i)} ${pick(last, i * 7 + 3)}`;
  return {
    id: `cand_${String(i + 1).padStart(3, "0")}`, name: n,
    email: `${n.toLowerCase().replace(" ", ".")}${i}@example.com`,
    location: pick(towns, i * 3), category: pick(cats, i * 5), joined: day(i * 2),
    applications: (i * 7) % 13, whatsapp: i % 3 !== 0,
    status: i % 17 === 4 ? "flagged" : i % 13 === 6 ? "blocked" : i % 9 === 2 ? "pending" : "active",
  };
});

export interface AdminEmployer { id: string; name: string; contact: string; location: string; plan: string; agency: boolean; jobs: number; joined: string; verified: boolean; status: RowStatus }
const extraCos = ["Monroe Auto Parts", "Passaic Dental Group", "Brooklyn Bagel Co.", "Williamsburg Print Shop", "Lakewood Home Furnishings", "Monsey Kosher Market", "Hudson Logistics", "Tri-State HVAC", "Ocean Pharmacy", "Crown Heights Tutors", "Five Towns Realty", "Garden State Movers", "Rockland Cabinetry", "Borough Park Optical"];
export const adminEmployers: AdminEmployer[] = [...companies.map((c) => c.name), ...extraCos].map((name, i) => ({
  id: `emp_${String(i + 1).padStart(3, "0")}`, name,
  contact: `${pick(first, i + 4)} ${pick(last, i + 2)}`,
  location: pick(towns, i * 2 + 1), plan: pick(["Job packs", "Single Job Daily", "Recruiter plan", "Job packs", "Single Job Daily"], i), agency: i % 4 === 2,
  jobs: (i * 3) % 9, joined: day(i * 3), verified: i % 4 !== 1,
  status: i === 7 ? "flagged" : i === 12 ? "blocked" : i % 6 === 5 ? "pending" : "active",
}));

export interface AdminJob { id: string; title: string; company: string; location: string; category: string; posted: string; applications: number; featured: boolean; status: RowStatus }
export const adminJobs: AdminJob[] = [
  ...jobs.map((j, i) => ({
    id: j.id, title: j.title, company: companies.find((c) => c.id === j.company_id)?.name ?? "—",
    location: `${j.city}, ${j.state}`, category: categoryLabel(j.category, j.subcategory), posted: j.posted_at.slice(0, 10),
    applications: (i * 5) % 31, featured: j.featured,
    status: (i === 3 ? "flagged" : i === 11 || i === 6 || i === 14 ? "pending" : "active") as RowStatus,
  })),
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `job_x${i}`, title: pick(["Cashier", "Stock Associate", "Receptionist", "Bookkeeper", "Driver (CDL-B)", "Teacher's Aide", "Medical Assistant"], i),
    company: pick(extraCos, i), location: pick(towns, i + 2), category: pick(cats, i + 1), posted: day(i * 4),
    applications: (i * 3) % 17, featured: i % 5 === 0,
    status: (i === 2 ? "flagged" : i === 9 ? "blocked" : "active") as RowStatus,
  })),
];

export interface AdminApplication { id: string; candidate: string; job: string; company: string; applied: string; stage: string; status: RowStatus }
const stages = ["Sent", "Viewed", "Shortlisted", "Interview", "Hired", "Not selected"];
export const adminApplications: AdminApplication[] = Array.from({ length: 52 }, (_, i) => {
  const j = adminJobs[(i * 7) % adminJobs.length]!;
  return { id: `app_${String(i + 1).padStart(3, "0")}`, candidate: adminCandidates[(i * 5) % adminCandidates.length]!.name, job: j.title, company: j.company, applied: day(i), stage: pick(stages, i * 3), status: i % 19 === 7 ? "flagged" : "active" };
});

export interface AdminSubscription { id: string; employer: string; plan: string; amount: number; interval: string; renews: string; status: RowStatus }
export const adminSubscriptions: AdminSubscription[] = adminEmployers.filter((e) => e.plan !== "Job packs").map((e, i) => ({
  id: `sub_${String(i + 1).padStart(3, "0")}`, employer: e.name, plan: e.plan,
  amount: MONTHLY_PLANS.find((p) => p.name === e.plan)!.prices[i % 3 === 0 ? "flexible" : "auto"],
  interval: i % 3 === 0 ? "Flexible" : "Auto-renew", renews: day(-(i * 2 + 5)),
  status: i % 7 === 3 ? "pending" : i === 12 ? "blocked" : "active",
}));

export interface AdminFeatured { id: string; title: string; company: string; boost: string; started: string; ends: string; clicks: number; status: RowStatus }
export const adminFeatured: AdminFeatured[] = adminJobs.filter((j) => j.featured).map((j, i) => ({
  id: `feat_${i + 1}`, title: j.title, company: j.company, boost: i % 2 ? "14 days" : "30 days",
  started: day(i * 3 + 2), ends: day(-(i * 4 + 3)), clicks: 120 + i * 47, status: i === 2 ? "pending" : "active",
}));

/* Overview */
export const adminStats = { candidates: 12480, employers: 386, activeJobs: 1142, applicationsMonth: 4217, alertsSent: 58320, revenueMonth: 41850 };
export const signupSeries = ["Apr", "May", "Jun", "Jul", "Aug", "Sep"].map((m, i) => ({ month: m, candidates: 820 + i * 260 + (i % 2) * 90, employers: 24 + i * 9 }));
export const jobsPerWeek = Array.from({ length: 8 }, (_, i) => ({ week: `W${31 + i}`, jobs: 88 + ((i * 37) % 60) + i * 6 }));
export const needsAttention = [
  { id: "na1", kind: "Job", title: "“Earn $5,000/week from home”", reason: "Reported as scam by 3 candidates", when: "12 min ago" },
  { id: "na2", kind: "Employer", title: "Hudson Logistics", reason: "Unverified — asked for candidate SSN", when: "1 hr ago" },
  { id: "na3", kind: "Candidate", title: "Eli Weiss", reason: "Duplicate accounts detected", when: "3 hr ago" },
  { id: "na4", kind: "Job", title: "Warehouse Supervisor", reason: "Salary below NY minimum wage", when: "Yesterday" },
  { id: "na5", kind: "AI content", title: "Resume · Dina Klein", reason: "AI rewrite flagged for invented degree", when: "Yesterday" },
];

/* Alerts */
export const optInCounts = [
  { channel: "Email", count: 10942, change: "+312 this week" },
  { channel: "WhatsApp", count: 7815, change: "+540 this week" },
  { channel: "SMS", count: 0, change: "Coming soon" },
];
export const optLog = Array.from({ length: 14 }, (_, i) => ({
  id: `ol${i}`, name: adminCandidates[i * 3]!.name, channel: pick(["WhatsApp", "Email", "WhatsApp"], i),
  action: i % 4 === 3 ? "Opted out" : "Opted in", via: i % 4 === 3 ? pick(["Replied STOP", "Settings page"], i) : pick(["Verified code", "Signup", "Settings page"], i),
  when: `${Math.floor(i * 1.7) + 1}h ago`,
}));

export const waStatusRows = Array.from({ length: 16 }, (_, i) => {
  const status = (["Active", "Active", "Waiting", "Not started", "Paused", "Active", "Stopped"] as const)[i % 7]!;
  const on = status === "Active" || status === "Paused" || status === "Stopped";
  return {
    id: `wa${i}`, name: adminCandidates[i * 2]!.name, status,
    optedIn: on ? `Oct ${Math.max(1, 14 - i)}, 2026` : "—",
    lastAlert: status === "Active" ? `${(i % 5) + 1}h ago` : status === "Paused" ? "6 days ago" : "—",
  };
});

/* AI content */
export interface AiItem { id: string; type: "Job post" | "Resume"; title: string; owner: string; created: string; excerpt: string; status: "pending" | "approved" | "flagged" }
export const aiContent: AiItem[] = [
  { id: "ai1", type: "Job post", title: "Showroom Sales Associate", owner: "Lakewood Home Furnishings", created: "10 min ago", excerpt: "Join our family-owned furniture showroom and help local families find the right pieces for their homes…", status: "pending" },
  { id: "ai2", type: "Resume", title: "Mukut — Operations Lead", owner: "Mukut", created: "32 min ago", excerpt: "Operations lead with 6 years running retail and warehouse teams across Ocean County…", status: "pending" },
  { id: "ai3", type: "Job post", title: "Delivery Driver (CDL-B)", owner: "Garden State Movers", created: "1 hr ago", excerpt: "Drive our box trucks across NJ and NY, making 8–12 home deliveries a day…", status: "approved" },
  { id: "ai4", type: "Resume", title: "Dina Klein — Office Manager", owner: "Dina Klein", created: "Yesterday", excerpt: "Holds a Master's in Business from Columbia University… (not on original resume)", status: "flagged" },
  { id: "ai5", type: "Job post", title: "Teacher's Aide", owner: "Crown Heights Tutors", created: "Yesterday", excerpt: "Support lead teachers in small classrooms of 8–10 students, grades K–3…", status: "pending" },
  { id: "ai6", type: "Resume", title: "Moshe Katz — Sales Associate", owner: "Moshe Katz", created: "2 days ago", excerpt: "Friendly sales associate with 3 years of retail experience and a record of beating targets…", status: "approved" },
];

/* Reports */
export const reports = [
  { id: "r1", name: "Monthly marketplace summary", desc: "Signups, jobs, applications and revenue", period: "Sep 2026", updated: "Today" },
  { id: "r2", name: "Match quality", desc: "Share of Strong / Good / Potential matches that led to interviews", period: "Last 30 days", updated: "Today" },
  { id: "r3", name: "Revenue by plan", desc: "Revenue split by job packs, Single Job Daily, Recruiter plan and boosts", period: "Q3 2026", updated: "Yesterday" },
  { id: "r4", name: "Alerts delivery", desc: "Email and WhatsApp sent, opened and clicked", period: "Last 7 days", updated: "Today" },
  { id: "r5", name: "Jobs by location", desc: "Active jobs per town across Jewish communities nationwide", period: "Sep 2026", updated: "2 days ago" },
];
export const topLocations = towns.map((t, i) => ({ town: t, jobs: 320 - i * 38 }));
