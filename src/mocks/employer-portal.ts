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
