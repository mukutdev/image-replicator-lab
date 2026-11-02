import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { publicJobQuery } from "@/lib/public-queries";
import { createJobPrefetch } from "@/lib/job-prefetch";

export function NavigationFeedback() {
  const router = useRouter();
  const client = useQueryClient();
  const loading = useRouterState({ select: (s) => s.isLoading || s.status === "pending" });
  const [progress, setProgress] = useState(0);
  const navigation = useRef(false);

  useEffect(() => {
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    const start = () => { if (finishTimer) clearTimeout(finishTimer); navigation.current = true; setProgress(12); };
    const finish = () => {
      if (!navigation.current) return;
      // Routes with component-owned reads finish only after those reads settle.
      if (router.state.isLoading || router.state.status === "pending" || client.isFetching({ predicate: (q) => q.getObserversCount() > 0 })) return;
      navigation.current = false; setProgress(100);
      finishTimer = setTimeout(() => setProgress(0), 150);
    };
    const click = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const a = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href);
      if (url.origin === location.origin && url.pathname + url.search !== location.pathname + location.search) start();
    };
    document.addEventListener("click", click, true);
    const stopBefore = router.subscribe("onBeforeNavigate", start);
    const stopResolved = router.subscribe("onResolved", () => { setTimeout(finish, 0); });
    const stopCache = client.getQueryCache().subscribe(() => { setTimeout(finish, 0); });
    const interval = setInterval(() => { if (navigation.current) { setProgress((p) => Math.min(90, p + (90 - p) * 0.12)); finish(); } }, 250);
    return () => { document.removeEventListener("click", click, true); stopBefore(); stopResolved(); stopCache(); clearInterval(interval); if (finishTimer) clearTimeout(finishTimer); };
  }, [router, client]);

  useEffect(() => {
    const details = createJobPrefetch((slug) => client.prefetchQuery(publicJobQuery(slug)));
    const preload = (event: Event) => {
      const a = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement)) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin) return;
      const matched = router.matchRoutes(url.pathname);
      for (const match of matched) {
        const route = router.routesById[match.routeId];
        if (route) void router.loadRouteChunk(route)?.catch(() => {});
      }
      const job = url.pathname.match(/^\/jobs\/([^/]+)$/);
      if (job && event.type === "pointerover") details.schedule(decodeURIComponent(job[1] ?? ""));
    };
    const leave = (event: PointerEvent) => {
      const a = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (a && !(event.relatedTarget instanceof Node && a.contains(event.relatedTarget))) details.cancel();
    };
    document.addEventListener("pointerover", preload, { passive: true });
    document.addEventListener("pointerout", leave, { passive: true });
    document.addEventListener("touchstart", preload, { passive: true });
    let cancelled = false;
    const warm = async () => {
      // Code only: never run protected loaders or fetch private data in the background.
      const paths = ["/", "/jobs/", "/jobs/$slug", "/employer/jobs/new", "/employer/", "/candidate/applications", "/admin/"];
      for (const path of paths) {
        if (cancelled) break;
        const routes = Object.values(router.routesById).filter((route) => route.fullPath === path);
        for (const route of routes) { try { await router.loadRouteChunk(route); } catch { /* Navigation retries failed preload. */ } }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      // Warm route code only; unrelated list reads inflated Home's request budget.
    };
    const idle = "requestIdleCallback" in window ? window.requestIdleCallback(() => { void warm(); }, { timeout: 3000 }) : undefined;
    const fallback = idle === undefined ? setTimeout(() => { void warm(); }, 1000) : undefined;
    return () => { cancelled = true; details.cancel(); if (idle !== undefined) window.cancelIdleCallback(idle); if (fallback) clearTimeout(fallback); document.removeEventListener("pointerover", preload); document.removeEventListener("pointerout", leave); document.removeEventListener("touchstart", preload); };
  }, [router, client]);

  return <div aria-hidden="true" data-navigation-progress={progress > 0 || loading ? "active" : "idle"} className="navigation-progress" style={{ transform: `scaleX(${progress / 100})`, opacity: progress > 0 ? 1 : 0 }} />;
}