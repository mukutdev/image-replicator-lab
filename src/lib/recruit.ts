import { useSyncExternalStore } from "react";
import { waEligible, type WaStatus } from "@/lib/whatsapp";

/** AI Recruit (mock). In-memory store shared by /employer/recruit and /employer/messages. */
export type Tier = "Strong" | "Good" | "Potential";
export type Stage = "Contacted" | "Replied" | "Interview" | "Hired" | "Not a fit";
export const STAGES: Stage[] = ["Contacted", "Replied", "Interview", "Hired", "Not a fit"];
export type Channel = "in-app" | "email" | "whatsapp";

export interface Criterion { key: string; label: string; value: string }
export interface PoolCandidate { id: string; first: string; last: string; title: string; tier: Tier; reason: string; wa: WaStatus }
export interface Outreach { candidateId: string; name: string; campaign: string; job: string; channel: Channel; stage: Stage; body: string; reply?: string | undefined }

export const displayName = (c: { first: string; last: string }) => `${c.first} ${c.last[0]}.`;

/** Turn a free-text request into editable criteria chips (simple keyword rules for now). */
export function parseCriteria(text: string, job?: { title: string; location: string }): Criterion[] {
  const t = text.toLowerCase();
  const yrs = t.match(/(\d+)\+?\s*(years|yrs)/)?.[1];
  const pay = t.match(/\$\s?(\d+[\d,]*)(\s*\/\s*hr|\s*an hour|k)?/);
  const skills = ["sales", "furniture", "customer service", "bookkeeping", "driving", "hebrew", "yiddish", "excel"].filter((s) => t.includes(s));
  const avail = t.includes("sunday") ? "Sundays" : t.includes("part") ? "Part-time" : t.includes("evening") ? "Evenings" : "Full-time";
  const loc = job?.location ?? (["lakewood", "monsey", "brooklyn", "passaic"].find((l) => t.includes(l)) ?? "Lakewood");
  return [
    { key: "role", label: "Role", value: job?.title ?? (text.split(/[,.]/)[0]?.trim().slice(0, 40) || "Sales Associate") },
    { key: "experience", label: "Experience", value: yrs ? `${yrs}+ years` : "1+ years" },
    { key: "skills", label: "Skills", value: skills.length ? skills.join(", ") : "Customer service" },
    { key: "location", label: "Location", value: `${loc[0]!.toUpperCase()}${loc.slice(1)} · within 10 mi` },
    { key: "availability", label: "Availability", value: avail },
    { key: "pay", label: "Pay", value: pay ? `$${pay[1]}${pay[2]?.includes("k") ? "k/yr" : "/hr"}` : "$20–25/hr" },
  ];
}

const firsts = ["Sarah", "Moshe", "Tova", "Yael", "Ari", "Rivka", "Chana", "Dovid", "Esther", "Yossi", "Leah", "Shmuel", "Miriam", "Eli", "Devora", "Avi", "Bracha", "Nechama", "Mendy", "Shira", "Baruch", "Rochel", "Zevi", "Malka"];
const lasts = ["Lieberman", "Katz", "Green", "Cohen", "Brenner", "Adler", "Rosen", "Feld", "Klein", "Weiss", "Gold", "Stern", "Friedman", "Schwartz", "Levy", "Berger", "Kahn", "Halpern", "Gross", "Fried", "Mandel", "Roth", "Spiegel", "Fuchs"];
const reasons: Record<Tier, string[]> = {
  Strong: ["5 years furniture sales, lives 3 mi away", "Ran a showroom floor, available Sundays", "Top seller at a home store, wants full-time"],
  Good: ["Retail experience, 8 mi away", "Customer service background, open to Sundays", "Sales experience in a different field"],
  Potential: ["New to sales, strong customer service", "Lives 14 mi away, open to commute", "Part-time availability only"],
};
const waCycle: WaStatus[] = ["Active", "Active", "Not started", "Active", "Stopped", "Paused"];

/** 24 found: 8 Strong, 11 Good, 5 Potential. */
export const pool: PoolCandidate[] = firsts.map((first, i) => {
  const tier: Tier = i < 8 ? "Strong" : i < 19 ? "Good" : "Potential";
  return { id: `rc${i}`, first, last: lasts[i]!, title: ["Sales Associate", "Retail Lead", "Showroom Assistant", "Store Associate"][i % 4]!, tier, reason: reasons[tier][i % 3]!, wa: waCycle[i % 6]! };
});
export const canWhatsApp = (c: PoolCandidate) => waEligible(c.wa);
export const tierCounts = (list: PoolCandidate[]) => ({ total: list.length, Strong: list.filter((c) => c.tier === "Strong").length, Good: list.filter((c) => c.tier === "Good").length, Potential: list.filter((c) => c.tier === "Potential").length });

export const fillTemplate = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

/* ---- store ---- */
const SEED_CAMPAIGN = "Showroom Salesperson campaign";
let outreach: Outreach[] = (
  [["rc0", "Interview", "Yes! I'd love to come in this week."], ["rc1", "Replied", "Sounds interesting, what are the hours?"], ["rc2", "Hired", "Thank you, see you Monday!"], ["rc3", "Contacted"], ["rc8", "Contacted"], ["rc9", "Not a fit", "Thanks, but I found something."]] as const
).map(([id, stage, reply]) => {
  const c = pool.find((p) => p.id === id)!;
  return { candidateId: id, name: displayName(c), campaign: SEED_CAMPAIGN, job: "Showroom Salesperson", channel: "in-app" as Channel, stage: stage as Stage, body: `Hi ${c.first}, we're hiring a Showroom Salesperson. Interested?`, reply };
});
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const useOutreach = () => useSyncExternalStore(subscribe, () => outreach, () => outreach);

export function sendOutreach(items: Omit<Outreach, "stage">[]) {
  const fresh = items.filter((i) => !outreach.some((o) => o.candidateId === i.candidateId && o.campaign === i.campaign));
  outreach = [...fresh.map((i) => ({ ...i, stage: "Contacted" as Stage })), ...outreach];
  emit();
  // Mock: the first couple of Strong recipients reply shortly after.
  fresh.slice(0, 2).forEach((i, n) => setTimeout(() => setStage(i.candidateId, i.campaign, "Replied", n ? "Can you share the pay range?" : "Yes, I'm interested!"), 2500 + n * 1500));
  return fresh.length;
}
export function setStage(candidateId: string, campaign: string, stage: Stage, reply?: string) {
  outreach = outreach.map((o) => (o.candidateId === candidateId && o.campaign === campaign ? { ...o, stage, reply: reply ?? o.reply } : o));
  emit();
}

/** Funnel stats — each number is a subset of the one before, so they always add up. */
export function campaignStats(list: Outreach[]) {
  const contacted = list.length;
  const replied = list.filter((o) => o.stage !== "Contacted").length;
  const interested = list.filter((o) => o.stage === "Interview" || o.stage === "Hired").length;
  const hired = list.filter((o) => o.stage === "Hired").length;
  return { contacted, replied, interested, hired };
}
