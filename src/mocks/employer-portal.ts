// Mock data for the signed-in employer "Lakewood Home Furnishings".
import type { ApplicationStatus, MatchTier } from "./types";

export const currentEmployer = {
  company_name: "Lakewood Home Furnishings",
  contact_name: "Yosef Adler",
  plan: "Basic",
  contacts_used: 8,
  contacts_limit: 10,
};

export interface EmployerStat {
  label: string;
  value: number;
  trend: number; // % change vs last week
  hint: string;
}

export const employerStats: EmployerStat[] = [
  { label: "Active jobs", value: 4, trend: 1, hint: "+1 this week" },
  { label: "Applications", value: 37, trend: 24, hint: "vs last week" },
  { label: "AI matches", value: 18, trend: 12, hint: "vs last week" },
  { label: "Candidates viewed", value: 62, trend: -5, hint: "vs last week" },
];

export interface MatchedCandidate {
  id: string;
  name: string;
  current_title: string;
  location: string;
  tier: MatchTier;
  score: number;
  reasons: string[];
}

export interface EmployerJobMatches {
  job_id: string;
  title: string;
  location: string;
  total: number;
  strong: number;
  active: number;
  top: MatchedCandidate[];
}

export const employerJobMatches: EmployerJobMatches[] = [
  {
    job_id: "ej_01", title: "Showroom Salesperson", location: "Lakewood, NJ", total: 23, strong: 8, active: 3,
    top: [
      { id: "c1", name: "Sarah Lieberman", current_title: "Retail Sales Lead", location: "Lakewood, NJ", tier: "strong", score: 95, reasons: ["5 yrs furniture sales", "2 miles away", "Salary fits"] },
      { id: "c2", name: "Moshe Katz", current_title: "Sales Associate", location: "Toms River, NJ", tier: "strong", score: 91, reasons: ["Showroom experience", "Available now", "Salary fits"] },
      { id: "c3", name: "Rachel Berger", current_title: "Customer Service Rep", location: "Jackson, NJ", tier: "good", score: 83, reasons: ["Strong client skills", "8 miles away", "Weekend ok"] },
    ],
  },
  {
    job_id: "ej_02", title: "Warehouse Associate", location: "Lakewood, NJ", total: 17, strong: 5, active: 6,
    top: [
      { id: "c4", name: "David Rosen", current_title: "Forklift Operator", location: "Lakewood, NJ", tier: "strong", score: 93, reasons: ["Forklift certified", "1 mile away", "Early shifts ok"] },
      { id: "c5", name: "Eli Weiss", current_title: "Stock Associate", location: "Howell, NJ", tier: "strong", score: 88, reasons: ["Inventory systems", "Actively looking", "Salary fits"] },
      { id: "c6", name: "Chaim Gold", current_title: "Delivery Helper", location: "Brick, NJ", tier: "good", score: 79, reasons: ["Heavy lifting", "Own transport", "Full-time"] },
    ],
  },
  {
    job_id: "ej_03", title: "Office Administrator", location: "Lakewood, NJ", total: 29, strong: 11, active: 4,
    top: [
      { id: "c7", name: "Miriam Stein", current_title: "Office Manager", location: "Lakewood, NJ", tier: "strong", score: 96, reasons: ["QuickBooks", "3 miles away", "Salary fits"] },
      { id: "c8", name: "Leah Friedman", current_title: "Admin Assistant", location: "Lakewood, NJ", tier: "strong", score: 90, reasons: ["Scheduling", "Actively looking", "Part-time ok"] },
      { id: "c9", name: "Dina Schwartz", current_title: "Receptionist", location: "Jackson, NJ", tier: "good", score: 81, reasons: ["Phones & front desk", "Excel", "Hours fit"] },
    ],
  },
  {
    job_id: "ej_04", title: "Delivery Driver", location: "Lakewood, NJ", total: 12, strong: 4, active: 5,
    top: [
      { id: "c10", name: "Avi Klein", current_title: "Box Truck Driver", location: "Lakewood, NJ", tier: "strong", score: 92, reasons: ["Clean license", "Furniture delivery", "Nearby"] },
      { id: "c11", name: "Shlomo Levy", current_title: "Courier", location: "Freehold, NJ", tier: "good", score: 84, reasons: ["Route planning", "Available now", "Salary fits"] },
      { id: "c12", name: "Nosson Fisher", current_title: "Warehouse Driver", location: "Brick, NJ", tier: "potential", score: 71, reasons: ["Driving experience", "12 miles away", "Learning role"] },
    ],
  },
];

export const employerRecentApplications: { id: string; name: string; job: string; applied: string; status: ApplicationStatus; label: string }[] = [
  { id: "ea1", name: "Sarah Lieberman", job: "Showroom Salesperson", applied: "12 min ago", status: "submitted", label: "New" },
  { id: "ea2", name: "David Rosen", job: "Warehouse Associate", applied: "1 hour ago", status: "reviewing", label: "Reviewed" },
  { id: "ea3", name: "Miriam Stein", job: "Office Administrator", applied: "3 hours ago", status: "offer", label: "Shortlisted" },
  { id: "ea4", name: "Avi Klein", job: "Delivery Driver", applied: "Yesterday", status: "interview", label: "Interview" },
  { id: "ea5", name: "Chaim Gold", job: "Warehouse Associate", applied: "2 days ago", status: "rejected", label: "Rejected" },
];

/* ---------- Jobs ---------- */
export type EmployerJobStatus = "pending" | "active" | "paused" | "closed" | "expired" | "draft";

export interface EmployerJob {
  id: string;
  title: string;
  location: string;
  job_type: string;
  status: EmployerJobStatus;
  applications: number;
  matches: number;
  views: number;
  boosted: boolean;
  posted: string;
  /** Days until the 30-day posting expires (negative = already expired). */
  expires_in?: number;
}

export const employerJobs: EmployerJob[] = [
  { expires_in: 18, id: "ej_01", title: "Showroom Salesperson", location: "Lakewood, NJ", job_type: "Full-time", status: "active", applications: 14, matches: 23, views: 412, boosted: true, posted: "Sep 18" },
  { expires_in: 20, id: "ej_02", title: "Warehouse Associate", location: "Lakewood, NJ", job_type: "Full-time", status: "active", applications: 9, matches: 17, views: 268, boosted: false, posted: "Sep 20" },
  { expires_in: 21, id: "ej_03", title: "Office Administrator", location: "Lakewood, NJ", job_type: "Part-time", status: "active", applications: 8, matches: 29, views: 301, boosted: true, posted: "Sep 21" },
  { expires_in: 3, id: "ej_04", title: "Delivery Driver", location: "Lakewood, NJ", job_type: "Full-time", status: "active", applications: 6, matches: 12, views: 190, boosted: false, posted: "Sep 23" },
  { expires_in: 9, id: "ej_05", title: "Interior Design Consultant", location: "Lakewood, NJ", job_type: "Contract", status: "paused", applications: 3, matches: 7, views: 88, boosted: false, posted: "Sep 02" },
  { id: "ej_06", title: "Seasonal Stock Helper", location: "Toms River, NJ", job_type: "Temporary", status: "closed", applications: 21, matches: 15, views: 530, boosted: false, posted: "Aug 10" },
  { expires_in: 30, id: "ej_07", title: "Bookkeeper", location: "Lakewood, NJ", job_type: "Part-time", status: "pending", applications: 0, matches: 0, views: 0, boosted: false, posted: "Oct 11" },
  { expires_in: -4, id: "ej_08", title: "Customer Service Rep", location: "Lakewood, NJ", job_type: "Full-time", status: "expired", applications: 11, matches: 19, views: 344, boosted: false, posted: "Sep 07" },
  { id: "ej_07", title: "Bookkeeper", location: "Lakewood, NJ", job_type: "Part-time", status: "draft", applications: 0, matches: 0, views: 0, boosted: false, posted: "—" },
];

/* ---------- Candidate pool (matches + search) ---------- */
export interface PoolCandidate extends MatchedCandidate {
  job_id: string;
  experience_years: number;
  availability: "Immediately" | "2 weeks" | "1 month";
  job_type: string;
  skills: string[];
  summary: string;
  history: { role: string; company: string; years: string }[];
  email: string;
  phone: string;
  opted_in: boolean;
}

const extra: Record<string, Omit<PoolCandidate, keyof MatchedCandidate | "job_id">> = {};
function mk(c: MatchedCandidate, exp: number, availability: PoolCandidate["availability"], job_type: string, skills: string[], prev: string, opted_in = true) {
  extra[c.id] = {
    experience_years: exp,
    availability,
    job_type,
    skills,
    summary: `${c.current_title} with ${exp} years of experience in the Lakewood area. Reliable, customer-focused and ready to grow with a local team.`,
    history: [
      { role: c.current_title, company: prev, years: `${2026 - Math.min(exp, 3)} – Present` },
      { role: "Associate", company: "Ocean County Retail", years: `${2026 - exp} – ${2026 - Math.min(exp, 3)}` },
    ],
    email: `${c.name.split(" ")[0]!.toLowerCase()}@example.com`,
    phone: "+1 (732) 555-01" + String(10 + Object.keys(extra).length),
    opted_in,
  };
}

export const candidatePool: PoolCandidate[] = (() => {
  const all: PoolCandidate[] = [];
  const meta: [number, PoolCandidate["availability"], string, string[], string, boolean?][] = [
    [5, "Immediately", "Full-time", ["Furniture sales", "Upselling", "POS"], "Ashley HomeStore"],
    [3, "2 weeks", "Full-time", ["Showroom sales", "CRM", "Customer service"], "Raymour & Flanigan"],
    [4, "Immediately", "Part-time", ["Customer service", "Phones", "Returns"], "Target", false],
    [6, "Immediately", "Full-time", ["Forklift", "Inventory", "Loading"], "Home Depot"],
    [2, "2 weeks", "Full-time", ["Inventory systems", "Receiving", "Stocking"], "Costco"],
    [3, "1 month", "Full-time", ["Heavy lifting", "Assembly", "Delivery"], "IKEA"],
    [8, "2 weeks", "Part-time", ["QuickBooks", "Scheduling", "Payroll"], "Lakewood Dental"],
    [4, "Immediately", "Part-time", ["Scheduling", "Excel", "Filing"], "BCHS Lakewood"],
    [2, "1 month", "Full-time", ["Phones", "Front desk", "Excel"], "Monmouth Medical", false],
    [7, "Immediately", "Full-time", ["CDL-B", "Furniture delivery", "Route planning"], "Bob's Discount Furniture"],
    [3, "2 weeks", "Full-time", ["Route planning", "Customer handoff"], "FedEx"],
    [1, "Immediately", "Temporary", ["Driving", "Loading"], "Amazon Flex"],
  ];
  employerJobMatches.forEach((j) =>
    j.top.forEach((c) => {
      const m = meta[all.length]!;
      mk(c, m[0], m[1], m[2], m[3], m[4], m[5] ?? true);
      all.push({ ...c, job_id: j.job_id, ...extra[c.id]! });
    }),
  );
  return all;
})();

/* ---------- Employer conversations ---------- */
export interface EmployerConversation {
  id: string;
  candidate_name: string;
  job_title: string;
  unread: number;
  last_time: string;
  messages: { id: string; from: "me" | "them"; body: string; time: string }[];
}

export const employerConversations: EmployerConversation[] = [
  { id: "ec1", candidate_name: "Sarah Lieberman", job_title: "Showroom Salesperson", unread: 1, last_time: "9:42 AM", messages: [
    { id: "1", from: "me", body: "Hi Sarah, your furniture sales background is a great fit. Can you come in for a showroom visit?", time: "Yesterday" },
    { id: "2", from: "them", body: "Thank you! I'm free Wednesday or Thursday afternoon.", time: "9:42 AM" },
  ] },
  { id: "ec2", candidate_name: "David Rosen", job_title: "Warehouse Associate", unread: 0, last_time: "Mon", messages: [
    { id: "1", from: "me", body: "Hi David, are you still available for early shifts?", time: "Mon" },
    { id: "2", from: "them", body: "Yes, 6 AM starts work well for me.", time: "Mon" },
  ] },
  { id: "ec3", candidate_name: "Miriam Stein", job_title: "Office Administrator", unread: 2, last_time: "Sep 24", messages: [
    { id: "1", from: "them", body: "Hello, I saw the office role. Is it flexible on hours?", time: "Sep 24" },
    { id: "2", from: "them", body: "I can do mornings 9–2.", time: "Sep 24" },
  ] },
];

/* ---------- Recruit campaign ---------- */
export const campaignStats = { found: 40, contacted: 12, replied: 3 };
export const campaignCandidates: { name: string; title: string; score: number; status: "Replied" | "Contacted" | "Queued" | "Not interested" }[] = [
  { name: "Sarah Lieberman", title: "Retail Sales Lead", score: 95, status: "Replied" },
  { name: "Moshe Katz", title: "Sales Associate", score: 91, status: "Replied" },
  { name: "Tova Green", title: "Store Associate", score: 88, status: "Contacted" },
  { name: "Yael Cohen", title: "Showroom Assistant", score: 86, status: "Contacted" },
  { name: "Ari Brenner", title: "Sales Rep", score: 84, status: "Not interested" },
  { name: "Rivka Adler", title: "Retail Associate", score: 82, status: "Queued" },
];

/* ---------- Billing ---------- */
export interface EmployerPlan {
  id: string;
  name: string;
  price: number;
  tagline: string;
}
export const employerPlans: EmployerPlan[] = [
  { id: "basic", name: "Basic", price: 49, tagline: "For occasional hiring" },
  { id: "pro", name: "Pro", price: 199, tagline: "For growing teams" },
  { id: "recruit", name: "Recruit", price: 499, tagline: "AI recruits for you" },
];
export const planFeatures: { label: string; values: [string | boolean, string | boolean, string | boolean] }[] = [
  { label: "Active job posts", values: ["2", "10", "Unlimited"] },
  { label: "AI candidate matches", values: [true, true, true] },
  { label: "Candidate contacts / month", values: ["10", "100", "Unlimited"] },
  { label: "Resume database search", values: [true, true, true] },
  { label: "See contact details", values: [false, true, true] },
  { label: "Featured boosts / month", values: ["0", "2", "5"] },
  { label: "AI outreach campaigns", values: [false, false, true] },
  { label: "Dedicated hiring advisor", values: [false, false, true] },
];
export const invoices = [
  { id: "INV-2026-009", date: "Sep 1, 2026", amount: 49, status: "Paid", plan: "Basic plan", period: "Sep 1 – Sep 30, 2026", regular: 49, saving: 0, card: "4242" },
  { id: "INV-2026-008", date: "Aug 1, 2026", amount: 49, status: "Paid", plan: "Basic plan", period: "Aug 1 – Aug 31, 2026", regular: 49, saving: 0, card: "4242" },
  { id: "INV-2026-007", date: "Jul 1, 2026", amount: 49, status: "Paid", plan: "Basic plan", period: "Jul 1 – Jul 31, 2026", regular: 49, saving: 0, card: "4242" },
  { id: "INV-2026-006", date: "Jun 12, 2026", amount: 82, status: "Paid", plan: "JobsAnytime Recurring Plan", period: "Jun 12 – Jul 11, 2026", regular: 100, saving: 18, card: "4242" },
];

/* ---------- Company profile ---------- */
export const employerCompany = {
  name: "Lakewood Home Furnishings",
  tagline: "Family-owned furniture showroom since 1998",
  industry: "Retail · Home furnishings",
  size: "50–100 employees",
  location: "Lakewood, NJ",
  website: "lakewoodhomefurnishings.com",
  about:
    "We're a family-run furniture showroom serving Ocean County for over 25 years. Our team of designers, sales staff and delivery crews helps local families furnish their homes with quality pieces at fair prices.",
};
