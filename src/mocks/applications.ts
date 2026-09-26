import type { Application } from "./types";

export const applications: Application[] = [
  {
    id: "app_01",
    job_id: "job_01",
    candidate_id: "cand_01",
    status: "interview",
    cover_note: "I already cover Passaic and Clifton and could start within two weeks.",
    applied_at: "2026-09-19",
    updated_at: "2026-09-24",
  },
  {
    id: "app_02",
    job_id: "job_05",
    candidate_id: "cand_03",
    status: "reviewing",
    cover_note: "Third grade is where I do my best work — happy to share my reading plan.",
    applied_at: "2026-09-22",
    updated_at: "2026-09-25",
  },
  {
    id: "app_03",
    job_id: "job_17",
    candidate_id: "cand_04",
    status: "offer",
    cover_note: "I've shipped two component libraries and would love to own the UI layer here.",
    applied_at: "2026-09-25",
    updated_at: "2026-09-26",
  },
  {
    id: "app_04",
    job_id: "job_11",
    candidate_id: "cand_05",
    status: "submitted",
    cover_note: "Underwrote $400M of bridge loans in my current seat.",
    applied_at: "2026-09-25",
    updated_at: "2026-09-25",
  },
  {
    id: "app_05",
    job_id: "job_08",
    candidate_id: "cand_02",
    status: "hired",
    cover_note: "Night shift suits my schedule and I know the Monsey facility layout well.",
    applied_at: "2026-09-12",
    updated_at: "2026-09-23",
  },
  {
    id: "app_06",
    job_id: "job_03",
    candidate_id: "cand_07",
    status: "reviewing",
    cover_note: "I handled same-day coverage for 100+ clients in my last role.",
    applied_at: "2026-09-21",
    updated_at: "2026-09-24",
  },
  {
    id: "app_07",
    job_id: "job_19",
    candidate_id: "cand_08",
    status: "rejected",
    cover_note: "Available for a four-month engagement starting immediately.",
    applied_at: "2026-09-18",
    updated_at: "2026-09-22",
  },
  {
    id: "app_08",
    job_id: "job_16",
    candidate_id: "cand_06",
    status: "withdrawn",
    cover_note: "Exploring estimating roles alongside project management.",
    applied_at: "2026-09-14",
    updated_at: "2026-09-17",
  },
];

export const applicationsForCandidate = (candidateId: string) =>
  applications.filter((a) => a.candidate_id === candidateId);
export const applicationsForJob = (jobId: string) =>
  applications.filter((a) => a.job_id === jobId);
