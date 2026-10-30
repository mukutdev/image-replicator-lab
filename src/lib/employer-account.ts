import { useSyncExternalStore } from "react";
import { addDays, findPlan, PERIOD_DAYS, PRICING, type MonthlyPlanId, type PostTier } from "@/config/plans";

/** Mock employer account (in memory; employer type is remembered in the browser). */
export type EmployerType = "company" | "agency";
export interface Client { id: string; name: string; logo: string; location: string }
export interface Account {
  type: EmployerType;
  /** 3-post pack credits (usable on Standard posts). */
  credits: number;
  /** Active free posts (max 1). */
  freeActive: number;
  plan: { id: MonthlyPlanId; renews: Date; activePosts: number; interviewsUsed: number } | null;
  clients: Client[];
}

const TYPE_KEY = "ja_employer_type";
const initial: Account = {
  type: "company",
  credits: 2,
  freeActive: 0,
  plan: null,
  clients: [
    { id: "cl1", name: "Monsey Kosher Market", logo: "", location: "Monsey, NY" },
    { id: "cl2", name: "Ocean Pharmacy", logo: "", location: "Lakewood, NJ" },
  ],
};
let state: Account = initial;
let loaded = false;
const subs = new Set<() => void>();
const set = (p: Partial<Account>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  const t = window.localStorage.getItem(TYPE_KEY);
  if (t === "agency" || t === "company") state = { ...state, type: t };
}

export function useAccount() {
  return useSyncExternalStore(
    (f) => { load(); subs.add(f); f(); return () => subs.delete(f); },
    () => state,
    () => initial,
  );
}

export function setEmployerType(type: EmployerType) {
  if (typeof window !== "undefined") window.localStorage.setItem(TYPE_KEY, type);
  set({ type });
}
export function buyPack() { set({ credits: state.credits + PRICING.pack.posts }); }
export function startPlan(id: MonthlyPlanId) {
  set({ plan: { id, renews: addDays(new Date(), PERIOD_DAYS), activePosts: 0, interviewsUsed: 12 } });
}
export function cancelPlan() { set({ plan: null }); }

/** Active posts left on the monthly plan (Infinity = unlimited, 0 = no plan). */
export function planPostsLeft(a: Account) {
  if (!a.plan) return 0;
  const max = findPlan(a.plan.id).maxActivePosts;
  return max == null ? Infinity : Math.max(0, max - a.plan.activePosts);
}
export function canUseFree(a: Account) { return a.freeActive < PRICING.maxActiveFreePosts; }
/** Can post without paying now: a plan slot or a pack credit. */
export function canPost(a: Account) { return planPostsLeft(a) > 0 || a.credits > 0; }

/** Uses a plan slot (if any) or one pack credit. Returns what was used. */
export function takePost(): "plan" | "credit" | null {
  if (state.plan && planPostsLeft(state) > 0) { set({ plan: { ...state.plan, activePosts: state.plan.activePosts + 1 } }); return "plan"; }
  if (state.credits > 0) { set({ credits: state.credits - 1 }); return "credit"; }
  return null;
}
/** Publishes a free post. Returns false when the one-active-free-post rule blocks it. */
export function takeFreePost(): boolean {
  if (!canUseFree(state)) return false;
  set({ freeActive: state.freeActive + 1 });
  return true;
}
export const tierPaid = (t: PostTier) => t !== "free";

export function addClient(c: Omit<Client, "id">) { set({ clients: [...state.clients, { ...c, id: `cl${Date.now()}` }] }); }
export function removeClient(id: string) { set({ clients: state.clients.filter((c) => c.id !== id) }); }

/** Test helper. */
export function resetAccount(p: Partial<Account> = {}) { state = { ...initial, ...p }; }
export const getAccount = () => state;
