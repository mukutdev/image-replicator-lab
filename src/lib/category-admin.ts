import { useSyncExternalStore } from "react";
import { categories, categorySlugify, type Category } from "@/config/categories";

/** In-memory admin edits to the category list (mock). Slugs never change on rename. */
let version = 0;
const subs = new Set<() => void>();
const bump = () => { version++; subs.forEach((f) => f()); };
export const useCategoryVersion = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => version, () => version);

export const sortedAll = () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder);

export function updateCategory(id: string, patch: Partial<Pick<Category, "name" | "popular" | "active" | "keywords">>) {
  const c = categories.find((x) => x.id === id);
  if (c) { Object.assign(c, patch); bump(); }
}
export function moveCategory(id: string, dir: -1 | 1) {
  const list = sortedAll(); const i = list.findIndex((c) => c.id === id); const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const a = list[i]!, b = list[j]!; [a.sortOrder, b.sortOrder] = [b.sortOrder, a.sortOrder]; bump();
}
export function addCategory(name: string, icon: Category["icon"]) {
  const slug = categorySlugify(name);
  if (!slug || categories.some((c) => c.slug === slug)) return false;
  categories.push({ id: `cat_new_${Date.now()}`, slug, name, icon, popular: false, active: true, sortOrder: categories.length + 1, keywords: [name.toLowerCase()], subcategories: [] });
  bump(); return true;
}
export function addSubcategory(catId: string, name: string, keywords: string[] = []) {
  const c = categories.find((x) => x.id === catId); const slug = categorySlugify(name);
  if (!c || !slug || c.subcategories.some((s) => s.slug === slug)) return false;
  c.subcategories.push({ id: `${c.slug}_${Date.now()}`, slug, name, keywords: keywords.length ? keywords : [name.toLowerCase()] });
  bump(); return true;
}
export function updateSubcategory(catId: string, subId: string, patch: { name?: string; keywords?: string[] }) {
  const s = categories.find((x) => x.id === catId)?.subcategories.find((x) => x.id === subId);
  if (s) { Object.assign(s, patch); bump(); }
}

/** Descriptions employers typed when they picked "Other". */
export interface OtherDescription { id: string; text: string; count: number; promoted?: string }
export const otherDescriptions: OtherDescription[] = [
  { id: "o1", text: "Sukkah builder", count: 6 },
  { id: "o2", text: "Sheitel macher", count: 4 },
  { id: "o3", text: "Eruv inspector", count: 3 },
  { id: "o4", text: "Simcha photographer assistant", count: 2 },
];
export function reportOtherDescription(text: string) {
  const t = text.trim(); if (!t) return;
  const hit = otherDescriptions.find((o) => o.text.toLowerCase() === t.toLowerCase());
  if (hit) hit.count++; else otherDescriptions.unshift({ id: `o${Date.now()}`, text: t, count: 1 });
  bump();
}
export function promoteOther(id: string, catId: string) {
  const o = otherDescriptions.find((x) => x.id === id); if (!o) return false;
  const ok = addSubcategory(catId, o.text);
  if (ok) { o.promoted = categories.find((c) => c.id === catId)?.name ?? ""; bump(); }
  return ok;
}
