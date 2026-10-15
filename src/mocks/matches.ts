import type { JobMatch } from "./types";
import { jobs } from "./jobs";
import { categorySignal } from "@/lib/candidate-prefs";

export const jobMatches: JobMatch[] = [
  {
    id: "match_01",
    job_id: "job_01",
    candidate_id: "cand_01",
    tier: "strong",
    score: 94,
    reasons: [
      "6 years of home health nursing vs. 2 years required",
      "Already lives in Passaic, no commute change",
      "Active NJ RN license on file",
    ],
    created_at: "2026-09-25",
  },
  {
    id: "match_02",
    job_id: "job_03",
    candidate_id: "cand_07",
    tier: "strong",
    score: 91,
    reasons: [
      "4 years coordinating caregiver schedules",
      "Salary expectation inside the posted range",
      "Open to a hybrid schedule",
    ],
    created_at: "2026-09-24",
  },
  {
    id: "match_03",
    job_id: "job_05",
    candidate_id: "cand_03",
    tier: "strong",
    score: 89,
    reasons: [
      "NJ certified with 5 years in elementary classrooms",
      "Based in Lakewood",
      "Reading intervention experience the school asked for",
    ],
    created_at: "2026-09-23",
  },
  {
    id: "match_04",
    job_id: "job_17",
    candidate_id: "cand_04",
    tier: "strong",
    score: 96,
    reasons: [
      "6 years of React and TypeScript vs. 4 required",
      "Design system experience matches the team's needs",
      "Prefers remote, and the role is remote",
    ],
    created_at: "2026-09-26",
  },
  {
    id: "match_05",
    job_id: "job_11",
    candidate_id: "cand_05",
    tier: "good",
    score: 82,
    reasons: [
      "3 years of multifamily credit underwriting",
      "Salary target slightly above the posted midpoint",
      "Hybrid preference matches the role",
    ],
    created_at: "2026-09-25",
  },
  {
    id: "match_06",
    job_id: "job_08",
    candidate_id: "cand_02",
    tier: "good",
    score: 80,
    reasons: [
      "7 years of warehouse leadership including night shift",
      "Lives in Monsey",
      "Forklift certification current",
    ],
    created_at: "2026-09-24",
  },
  {
    id: "match_07",
    job_id: "job_14",
    candidate_id: "cand_06",
    tier: "good",
    score: 78,
    reasons: [
      "8 years of commercial interiors project management",
      "Not actively looking right now",
    ],
    created_at: "2026-09-22",
  },
  {
    id: "match_08",
    job_id: "job_19",
    candidate_id: "cand_08",
    tier: "good",
    score: 76,
    reasons: [
      "Contract-friendly and fully remote",
      "Has redesigned billing flows before",
      "Rate expectation at the top of the range",
    ],
    created_at: "2026-09-26",
  },
  {
    id: "match_09",
    job_id: "job_13",
    candidate_id: "cand_07",
    tier: "potential",
    score: 64,
    reasons: [
      "Strong administrative background, but no executive support experience",
      "Role is fully onsite in Manhattan",
    ],
    created_at: "2026-09-21",
  },
  {
    id: "match_10",
    job_id: "job_10",
    candidate_id: "cand_02",
    tier: "potential",
    score: 58,
    reasons: [
      "Deep warehouse knowledge but limited forecasting work",
      "Would need to build spreadsheet modeling skills",
    ],
    created_at: "2026-09-20",
  },
  {
    id: "match_11",
    job_id: "job_16",
    candidate_id: "cand_06",
    tier: "potential",
    score: 61,
    reasons: [
      "Interiors experience transfers to estimating",
      "No hands-on takeoff software experience listed",
    ],
    created_at: "2026-09-19",
  },
  {
    id: "match_12",
    job_id: "job_02",
    candidate_id: "cand_01",
    tier: "potential",
    score: 55,
    reasons: ["Overqualified for an aide role", "Part-time hours below target earnings"],
    created_at: "2026-09-18",
  },
];

/** Category is one matching signal: a preferred-category hit adds a reason. */
export const matchesForCandidate = (candidateId: string) =>
  jobMatches.filter((m) => m.candidate_id === candidateId).map((m) => {
    const job = jobs.find((j) => j.id === m.job_id);
    const sig = job ? categorySignal(job) : null;
    return sig?.reason && !m.reasons.includes(sig.reason) ? { ...m, reasons: [sig.reason, ...m.reasons] } : m;
  });
export const matchesForJob = (jobId: string) => jobMatches.filter((m) => m.job_id === jobId);
export const matchForJobCandidate = (jobId: string, candidateId: string) =>
  jobMatches.find((m) => m.job_id === jobId && m.candidate_id === candidateId);
