import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Circle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChecklistItem } from "@/lib/get-started";

export function useChecklistVisit(userId: string) {
  const [visitedUser, setVisitedUser] = useState<string | null>(null);
  useEffect(() => { try { setVisitedUser(localStorage.getItem(`ja:checklist:matches:${userId}`) === "true" ? userId : null); } catch { /* Storage is optional. */ } }, [userId]);
  return visitedUser === userId;
}
export function GetStartedChecklist({ userId, role, items }: { userId: string; role: string; items: ChecklistItem[] }) {
  const key = `ja:checklist:dismissed:${role}:${userId}`;
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  useEffect(() => { try { setDismissedKey(localStorage.getItem(key) === "true" ? key : null); } catch { setDismissedKey(null); } }, [key]);
  if (dismissedKey === key || items.every(item => item.done)) return null;
  return <section className="rounded-lg border border-border bg-surface p-5"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold text-ink">Get started</h2><Button variant="ghost" size="icon" aria-label="Dismiss get-started checklist" onClick={() => { setDismissedKey(key); try { localStorage.setItem(key, "true"); } catch { /* Storage is optional. */ } }}><X className="size-4" /></Button></div><ul className="mt-3 grid gap-3 sm:grid-cols-2">{items.map(item => <li key={item.id}><Link to={item.to} className="flex items-center gap-2 text-sm font-medium text-ink hover:text-primary">{item.done ? <CheckCircle2 className="size-4 shrink-0 text-emerald" aria-label="Completed" /> : <Circle className="size-4 shrink-0 text-muted-foreground" aria-label="Not completed" />}<span>{item.label}</span></Link></li>)}</ul></section>;
}