import { describe, expect, it } from "vitest";
import { LayoutDashboard } from "lucide-react";
import { buildNav, otherWorkspaces, type DashboardNavItem } from "./nav-types";

const items: DashboardNavItem[] = [
  { to: "/employer", label: "Dashboard", icon: LayoutDashboard },
  { to: "/employer/clients", label: "Clients", icon: LayoutDashboard, visible: (c) => c.accountType === "agency" },
  { to: "/employer/referrals", label: "Referrals", icon: LayoutDashboard, visible: (c) => !!c.referralsEnabled },
];

describe("role-based menus", () => {
  it("hides Clients for company accounts and Referrals when the program is off", () => {
    expect(buildNav(items, { roles: ["employer"], accountType: "company", referralsEnabled: false }).map((i) => i.label)).toEqual(["Dashboard"]);
    expect(buildNav(items, { roles: ["employer"], accountType: "agency", referralsEnabled: true })).toHaveLength(3);
  });
  it("drops count badges at 0", () => {
    expect(buildNav(items, { roles: [] }, { "/employer": 0 })[0]?.badge).toBeUndefined();
    expect(buildNav(items, { roles: [] }, { "/employer": 3 })[0]?.badge).toBe(3);
  });
  it("offers only workspaces for roles the person has", () => {
    expect(otherWorkspaces(["employer"], "employer")).toEqual([]);
    expect(otherWorkspaces(["admin", "employer"], "employer").map((w) => w.label)).toEqual(["Admin"]);
  });
});

import { shortFirstName } from "./nav-types";
describe("shortFirstName", () => {
  it("keeps names up to 16 characters", () => expect(shortFirstName("Jonathan Cohen")).toBe("Jonathan"));
  it("cuts only longer names", () => expect(shortFirstName("Abcdefghijklmnopqr X")).toBe("Abcdefghijklmno…"));
});
