import { useSyncExternalStore } from "react";
import { PRESCREEN, type MediaMode, type PrescreenMode } from "@/config/prescreen";
import type { PostTier } from "@/config/plans";

export type Level = "Strong" | "Good" | "Potential";
export type Evidence = "Strong" | "Partial" | "Not shown";
export interface Question { id: string; text: string; dealbreaker?: boolean }
export interface JobPrescreen {
  mode: PrescreenMode; media: MediaMode; required: boolean; followUps: boolean;
  questions: Question[]; spendLimit: number | null;
  /** Interviews used so far on this post, and overflow $ spent past the allowance. */
  used: number; spent: number;
}
export interface InterviewAnswer { question: string; answer: string; followUp: string; followUpAnswer: string }
export interface Interview {
  id: string; jobId: string; candidate: string; media: "voice" | "video"; level: Level; date: string; minutes: number;
  answers: InterviewAnswer[]; summary: string; scorecard: { requirement: string; evidence: Evidence; quote: string }[];
}

/** Mock AI: suggest questions from a job title/description. */
export function suggestQuestions(title: string): Question[] {
  const t = title.toLowerCase();
  const base = t.includes("sales") || t.includes("showroom")
    ? ["Tell us about a time you helped a hesitant customer make a purchase.", "What do you know about furniture or home products?", "Can you work Sundays and some evenings?", "How do you handle a customer who is unhappy with a delivery?", "What sales goal are you most proud of hitting?"]
    : [`What experience do you have that fits a ${title} role?`, "Describe a typical day in your last job.", "Are you available for the schedule listed?", "Tell us about a problem you solved at work.", "Why are you interested in this job?"];
  return base.slice(0, PRESCREEN.maxQuestions).map((text, i) => ({ id: `q${i}`, text, dealbreaker: text.startsWith("Can you") || text.startsWith("Are you") }));
}

/** Mock AI: a follow-up that refers to the candidate's answer. */
export function followUpFor(answer: string) {
  const words = answer.trim().split(/\s+/).filter((w) => w.length > 4);
  const hook = words.slice(0, 3).join(" ");
  return hook ? `You mentioned "${hook}". Can you give a specific example of how that went?` : "Can you tell us a bit more about that, with a specific example?";
}

/* ---- in-memory store ---- */
const reqs = ["Sales experience", "Customer service", "Sunday availability", "Product knowledge"];
const mk = (id: string, candidate: string, level: Level, media: "voice" | "video", ev: Evidence[], summary: string): Interview => ({
  id, jobId: "ej_01", candidate, media, level, date: "Oct 14, 2026", minutes: media === "voice" ? 8 : 9,
  answers: suggestQuestions("Showroom Salesperson").slice(0, 3).map((q, i) => ({
    question: q.text,
    answer: ["At my last store a couple couldn't decide on a sofa, so I brought fabric samples home-style and they bought the set.", "I sold mattresses and bedroom sets for two years, so I know the main brands.", "Yes, Sundays are fine and I can do two evenings."][i]!,
    followUp: followUpFor(["couple couldn't decide sofa", "mattresses bedroom sets", "Sundays evenings"][i]!),
    followUpAnswer: ["They came back a month later for a dining table.", "Mostly Sealy and Tempur, plus some solid-wood dressers.", "Tuesday and Thursday work best."][i]!,
  })),
  summary,
  scorecard: reqs.map((requirement, i) => ({ requirement, evidence: ev[i]!, quote: ev[i] === "Not shown" ? "—" : ["“…they bought the set.”", "“I brought fabric samples…”", "“Sundays are fine…”", "“I know the main brands.”"][i]! })),
});
let interviews: Interview[] = [
  mk("iv1", "Sarah L.", "Strong", "video", ["Strong", "Strong", "Strong", "Partial"], "Two years of furniture sales, clear customer stories, available Sundays."),
  mk("iv2", "Moshe K.", "Good", "voice", ["Strong", "Partial", "Strong", "Not shown"], "Solid sales background; less detail on product knowledge."),
  mk("iv3", "Tova G.", "Good", "video", ["Partial", "Strong", "Strong", "Partial"], "Friendly and patient with customers; newer to sales goals."),
  mk("iv4", "Yael C.", "Potential", "voice", ["Not shown", "Partial", "Partial", "Not shown"], "Interested and available, but little direct sales experience."),
];
let jobs: Record<string, JobPrescreen> = {};
export const defaultPrescreen = (title = "Showroom Salesperson"): JobPrescreen => ({
  mode: "ai", media: "choose", required: false, followUps: PRESCREEN.followUps, questions: suggestQuestions(title).slice(0, 3), spendLimit: 25, used: 12, spent: 0,
});
const subs = new Set<() => void>();
const emit = () => { snap = { interviews, jobs }; subs.forEach((f) => f()); };
let snap = { interviews, jobs };
const sub = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const usePrescreen = () => useSyncExternalStore(sub, () => snap, () => snap);
export const getJobPrescreen = (id: string, title?: string) => jobs[id] ?? defaultPrescreen(title);
export function saveJobPrescreen(id: string, p: JobPrescreen) { jobs = { ...jobs, [id]: p }; emit(); }
/** Mock: which post type each sample job was published as. */
export const jobTier = (id: string): PostTier => (id === "ej_03" ? "free" : id === "ej_02" ? "featured" : "standard");
export function addInterview(iv: Interview) { interviews = [iv, ...interviews]; emit(); }

export const levelClass: Record<Level, string> = {
  Strong: "bg-match-strong text-match-strong-foreground", Good: "bg-match-good text-match-good-foreground", Potential: "bg-match-potential text-match-potential-foreground",
};
