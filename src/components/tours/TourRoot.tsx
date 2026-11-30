import { useIsFetching } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCallback, useMemo, type ReactNode } from "react";
import { useSessionInfo } from "@/lib/auth";
import { tourForPage, toursForRole, type HelpTour, type TourRole } from "@/lib/help-tours";
import { TourProvider } from "./TourProvider";

export function TourRoot({ children }: { children: ReactNode }) {
  const { data: session, known } = useSessionInfo();
  const state = useRouterState({ select: s => ({ path: s.location.pathname, suggested: s.location.search["view"] === "suggested", pending: s.status === "pending" }) });
  const loading = useIsFetching({ predicate: query => query.getObserversCount() > 0 && query.state.data === undefined });
  const navigate = useNavigate();
  const role: TourRole | null = state.path.startsWith("/employer") ? "employer" : state.path.startsWith("/candidate") ? "candidate" : state.path.startsWith("/admin") ? "admin" : null;
  const isAgency = session?.company?.["account_type"] === "agency";
  const guides = useMemo(() => toursForRole(role, isAgency), [role, isAgency]);
  const currentTour = tourForPage(guides, state.path, state.suggested);
  const go = useCallback((tour: HelpTour) => { void navigate({ to: tour.to }); }, [navigate]);
  return <TourProvider userId={session?.userId ?? null} pathname={state.path} guides={guides} currentTour={currentTour}
    ready={known && !state.pending && loading === 0} navigate={go}>{children}</TourProvider>;
}