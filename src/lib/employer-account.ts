import { useSyncExternalStore } from "react";
import { addDays, findPack, findPlan, PERIOD_DAYS, type Billing, type MonthlyPlanId } from "@/config/plans";

/** Mock employer account (in memory; employer type is remembered in the browser). */
export type EmployerType = "company" | "agency";
export interface Client { id: string; name: string; logo: string; location: string }
export interface Account {
  type: EmployerType;
  credits: number;
  plan: { id: MonthlyPlanId; billing: Billing; renews: Date; postsToday: number } | null;
  clients: Client[];
}

const TYPE_KEY = "ja_employer_type";
const initial: Account = {
  type: "company",
  credits: 2,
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
export function buyPack(id: string) { const p = findPack(id); if (p) set({ credits: state.credits + p.posts }); }
export function startPlan(id: MonthlyPlanId, billing: Billing) {
  set({ plan: { id, billing, renews: addDays(new Date(), PERIOD_DAYS), postsToday: 0 } });
}
export function cancelPlan() { set({ plan: null }); }

/** Posts left right now: plan posts today first, then pack credits. */
export function postsLeftToday(a: Account) { return a.plan ? Math.max(0, findPlan(a.plan.id).postsPerDay - a.plan.postsToday) : 0; }
export function canPost(a: Account) { return postsLeftToday(a) > 0 || a.credits > 0; }

/** Uses one plan post (if any left today) or one pack credit. Returns what was used. */
export function takePost(): "plan" | "credit" | null {
  if (state.plan && postsLeftToday(state) > 0) { set({ plan: { ...state.plan, postsToday: state.plan.postsToday + 1 } }); return "plan"; }
  if (state.credits > 0) { set({ credits: state.credits - 1 }); return "credit"; }
  return null;
}

export function addClient(c: Omit<Client, "id">) { set({ clients: [...state.clients, { ...c, id: `cl${Date.now()}` }] }); }
export function removeClient(id: string) { set({ clients: state.clients.filter((c) => c.id !== id) }); }

/** Test helper. */
export function resetAccount(p: Partial<Account> = {}) { state = { ...initial, ...p }; }
export const getAccount = () => state;
