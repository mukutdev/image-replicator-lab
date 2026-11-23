import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { groupSearch, type PopularArea } from "@/lib/area-groups";

/** A popular area: groups open /jobs with all their markets; single markets open their location page. */
export function AreaLink({ area, className, children }: { area: PopularArea; className?: string; children: ReactNode }) {
  return area.group
    ? <Link to="/jobs" search={groupSearch(area.group)} className={className}>{children}</Link>
    : <Link to="/jobs/location/$slug" params={{ slug: area.key }} className={className}>{children}</Link>;
}
