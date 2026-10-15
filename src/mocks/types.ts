// Mock data types, shaped like future database tables (snake_case fields).

export type JobType = "full_time" | "part_time" | "contract" | "temporary" | "internship";
export type WorkMode = "onsite" | "hybrid" | "remote";
export type MatchTier = "strong" | "good" | "potential";
export type ApplicationStatus =
  | "submitted"
  | "reviewing"
  | "interview"
  | "offer"
  | "hired"
  | "rejected"
  | "withdrawn";
export type PlanInterval = "month" | "year";

export interface Company {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  about: string;
  industry: string;
  size: string;
  location: string;
  website: string;
  founded_year: number;
  verified: boolean;
  open_jobs: number;
}

export interface Job {
  id: string;
  slug: string;
  company_id: string;
  title: string;
  /** Category slug (src/config/categories.ts) */
  category: string;
  subcategory?: string;
  job_type: JobType;
  work_mode: WorkMode;
  city: string;
  state: "NY" | "NJ";
  salary_min: number;
  salary_max: number;
  salary_period: "year" | "hour";
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  experience_years: number;
  featured: boolean;
  applicant_count: number;
  views: number;
  posted_at: string;
  expires_at: string;
}

export interface Candidate {
  id: string;
  slug: string;
  full_name: string;
  headline: string;
  summary: string;
  city: string;
  state: "NY" | "NJ";
  /** Category slug */
  category: string;
  experience_years: number;
  desired_salary_min: number;
  desired_salary_max: number;
  job_type: JobType;
  work_mode: WorkMode;
  skills: string[];
  open_to_work: boolean;
  last_active_at: string;
}

export interface Application {
  id: string;
  job_id: string;
  candidate_id: string;
  status: ApplicationStatus;
  cover_note: string;
  applied_at: string;
  updated_at: string;
}

export interface JobMatch {
  id: string;
  job_id: string;
  candidate_id: string;
  tier: MatchTier;
  score: number;
  reasons: string[];
  created_at: string;
}

export interface Conversation {
  id: string;
  job_id: string;
  candidate_id: string;
  company_id: string;
  subject: string;
  unread_count: number;
  last_message_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_role: "candidate" | "employer";
  sender_name: string;
  body: string;
  sent_at: string;
  read: boolean;
}

export interface Plan {
  id: string;
  name: string;
  audience: "employer" | "candidate";
  price: number;
  interval: PlanInterval;
  description: string;
  features: string[];
  job_post_limit: number | null;
  recommended: boolean;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  kind: "match" | "application" | "message" | "system";
  read: boolean;
  created_at: string;
}
