import { useEffect, useRef, useState } from "react";
import { useBlocker } from "@tanstack/react-router";
import { DRAFT_DEBOUNCE, readDraft, rememberVersion, removeDraft, writeDraft } from "@/lib/form-drafts";

/** Restores happen once per storage key per page load; later remounts never write over typing. */
const restoredKeys = new Set<string>();

/** Only pass text/selection snapshots; never files, profiles or resume paths. */
export function useFormDraft<T>({ storageKey, value, onRestore, onReset, enabled = true }: {
  storageKey: string | null; value: T; onRestore: (v: T) => void; onReset: () => void; enabled?: boolean;
}) {
  const latest = useRef(value); latest.current = value;
  const callbacks = useRef({ onRestore, onReset }); callbacks.current = { onRestore, onReset };
  const baseline = useRef(JSON.stringify(value));
  const activeKey = useRef<string | null>(null);
  const cleared = useRef(false);
  const resetting = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const versions = useRef<string[]>([]);
  const checkoutJobId = useRef<string | undefined>(undefined);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState("All changes saved");
  const serialized = JSON.stringify(value);
  const dirty = useRef(false);
  dirty.current = enabled && !!storageKey && activeKey.current === storageKey && !cleared.current && !resetting.current && serialized !== baseline.current;
  const saveNow = (next = latest.current, previousHtml?: string, paidJobId?: string) => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (!storageKey || !enabled) return false;
    cleared.current = false;
    if (previousHtml !== undefined) versions.current = rememberVersion(versions.current, previousHtml);
    if (paidJobId) checkoutJobId.current = paidJobId;
    latest.current = next;
    const ok = writeDraft(storageKey, { timestamp: Date.now(), value: next, versions: versions.current, checkoutJobId: checkoutJobId.current });
    if (ok) { baseline.current = JSON.stringify(next); dirty.current = false; }
    setStatus(ok ? "All changes saved" : "Changes not saved on this device");
    if (ok) setRevision((r) => r + 1);
    return ok;
  };
  useEffect(() => {
    if (!enabled || !storageKey || activeKey.current === storageKey) return;
    activeKey.current = storageKey; cleared.current = false;
    versions.current = []; checkoutJobId.current = undefined; setRestoredAt(null);
    const draft = restoredKeys.has(storageKey) ? null : readDraft<T>(storageKey);
    restoredKeys.add(storageKey);
    if (draft) {
      baseline.current = JSON.stringify(draft.value); latest.current = draft.value;
      versions.current = draft.versions; checkoutJobId.current = draft.checkoutJobId;
      setRestoredAt(draft.timestamp); callbacks.current.onRestore(draft.value);
    } else baseline.current = JSON.stringify(latest.current);
    setRevision((r) => r + 1);
  }, [storageKey, enabled]);
  useEffect(() => {
    if (resetting.current) { baseline.current = serialized; cleared.current = false; resetting.current = false; return; }
    if (!enabled || !storageKey || cleared.current || serialized === baseline.current) return;
    setStatus("Saving…");
    const timer = setTimeout(() => saveNow(), DRAFT_DEBOUNCE);
    timerRef.current = timer;
    return () => clearTimeout(timer);
    // saveNow always reads the latest snapshot, not a stale debounce closure.
  }, [serialized, storageKey, enabled, revision]);
  useBlocker({
    shouldBlockFn: () => dirty.current && !window.confirm("Your latest changes haven't been saved yet. Leave anyway?"),
    enableBeforeUnload: () => dirty.current,
  });
  // Closing a dialog or unmounting after confirmation keeps the latest text too.
  useEffect(() => () => {
    if (activeKey.current && dirty.current && !cleared.current) writeDraft(activeKey.current, { timestamp: Date.now(), value: latest.current, versions: versions.current, checkoutJobId: checkoutJobId.current });
  }, []);
  const clear = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (storageKey) removeDraft(storageKey);
    cleared.current = true; dirty.current = false; versions.current = []; checkoutJobId.current = undefined;
    baseline.current = JSON.stringify(latest.current); setRestoredAt(null); setStatus("All changes saved");
  };
  return {
    get checkoutJobId() { return checkoutJobId.current; },
    restoredAt, status, saveNow, clear, hasUndo: versions.current.length > 0,
    undo: () => { const previous = versions.current.pop(); setRevision((r) => r + 1); return previous; },
    discard: () => { clear(); resetting.current = true; callbacks.current.onReset(); },
    confirmClose: () => !dirty.current || window.confirm("Your latest changes haven't been saved yet. Close anyway?"),
    markChanged: () => { cleared.current = false; },
  };
}