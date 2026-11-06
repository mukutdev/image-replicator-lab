import { describe, expect, it } from "vitest";
import { employerChecklist, seekerChecklist } from "./get-started";
import { displayName } from "./display-name";
import { SHOW_UPCOMING, UPCOMING_PATHS, visibleNavigation } from "@/config/features";
describe("launch visibility", () => {
  it("hides every unreleased destination by default", () => {
    expect(SHOW_UPCOMING).toBe(false);
    expect(visibleNavigation([...UPCOMING_PATHS].map(to => ({ to })))).toEqual([]);
    expect(visibleNavigation([{ to: "/employer/matches" }, { to: "/candidate/alerts" }])).toHaveLength(2);
  });
  it("retains all destinations for client demos", () => {
    const items = [...UPCOMING_PATHS].map(to => ({ to }));
    expect(visibleNavigation(items, true)).toEqual(items);
  });
});
describe("real-data checklist completion", () => {
  const fresh = { name: null, counts: { alerts: 0 }, profile: { has_resume: false, preferred_categories: [], visible_to_employers: false } };
  it("shows five incomplete steps for a new job seeker", () => { expect(seekerChecklist(fresh).map(i => i.done)).toEqual([false, false, false, false, false]); });
  it("completes the name only with a name", () => { expect(seekerChecklist({ ...fresh, name: "Sarah Cohen" })[0]?.done).toBe(true); });
  it("completes resume only from has_resume", () => { expect(seekerChecklist({ ...fresh, profile: { ...fresh.profile, has_resume: true } })[1]?.done).toBe(true); });
  it("completes fields only with a chosen field", () => { expect(seekerChecklist({ ...fresh, profile: { ...fresh.profile, preferred_categories: ["accounting"] } })[2]?.done).toBe(true); });
  it("completes find-me only with explicit visibility", () => { expect(seekerChecklist({ ...fresh, profile: { ...fresh.profile, visible_to_employers: true } })[3]?.done).toBe(true); });
  it("completes alert only with an existing alert", () => { expect(seekerChecklist({ ...fresh, counts: { alerts: 1 } })[4]?.done).toBe(true); });
  it("shows four incomplete steps for a new employer", () => { expect(employerChecklist({ name: null, companies: [], jobs: [] }, false).map(i => i.done)).toEqual([false, false, false, false]); });
  it("requires both logo and about for company completion", () => {
    expect(employerChecklist({ companies: [{ logo_url: "logo" }], jobs: [] }, false)[1]?.done).toBe(false);
    expect(employerChecklist({ companies: [{ logo_url: "logo", description: "About our company" }], jobs: [] }, false)[1]?.done).toBe(true);
  });
  it("completes first-job from existing jobs", () => { expect(employerChecklist({ companies: [], jobs: [{ id: "job" }] }, false)[2]?.done).toBe(true); });
  it("requires an actual suggested-list visit", () => { expect(employerChecklist({ companies: [], jobs: [] }, true)[3]?.done).toBe(true); });
});
describe("display identities", () => {
  it("never substitutes an email for a missing name", () => { expect(displayName("person@example.test")).toBe("Name not added"); expect(displayName(null, "Company")).toBe("Company"); });
  it("keeps a real name", () => { expect(displayName(" Sarah Cohen ")).toBe("Sarah Cohen"); });
});