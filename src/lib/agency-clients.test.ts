import { describe, expect, it, vi } from "vitest";
import { agencyClientsQuery, listAgencyClients, filterJobsByClient, parseClientParam } from "./agency-clients";

const database = vi.hoisted(() => {
  const eq = vi.fn();
  const select = vi.fn();
  const order = vi.fn().mockResolvedValue({ data: [], error: null });
  const chain = { select, eq, order };
  eq.mockReturnValue(chain);
  select.mockReturnValue(chain);
  return { from: vi.fn().mockReturnValue(chain), eq };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: database }));

describe("company-scoped agency clients", () => {
  it("sends the employer company filter", async () => {
    database.eq.mockClear();
    await listAgencyClients("company-a");
    expect(database.from).toHaveBeenCalledWith("agency_clients");
    expect(database.eq).toHaveBeenCalledWith("company_id", "company-a");
  });
  it("isolates query keys by company", () => {
    expect(agencyClientsQuery("user-a", "company-a").queryKey).toEqual(["employer", "agency-clients", "list", "user-a", "company-a"]);
    expect(agencyClientsQuery("user-a", "company-a").queryKey).not.toEqual(agencyClientsQuery("user-a", "company-b").queryKey);
  });
});

const IDS = ["c1", "c2", "c3"];

describe("parseClientParam", () => {
  it("accepts a known client id", () => {
    expect(parseClientParam("c2", IDS)).toBe("c2");
  });
  it("accepts the special No client value", () => {
    expect(parseClientParam("none", IDS)).toBe("none");
  });
  it("falls back to all for unknown or missing values", () => {
    expect(parseClientParam("nope", IDS)).toBe("all");
    expect(parseClientParam(undefined, IDS)).toBe("all");
    expect(parseClientParam(42, IDS)).toBe("all");
    expect(parseClientParam("", IDS)).toBe("all");
  });
  it("rejects a client id the agency does not own", () => {
    expect(parseClientParam("other-agency-client", IDS)).toBe("all");
  });
});

describe("filterJobsByClient", () => {
  const jobs = [{ id: "j1" }, { id: "j2" }, { id: "j3" }, { id: "j4" }];
  const map: Record<string, string | null> = { j1: "c1", j2: "c2", j3: null };

  it("returns every job for all", () => {
    expect(filterJobsByClient(jobs, map, "all").map((j) => j.id)).toEqual(["j1", "j2", "j3", "j4"]);
  });
  it("keeps only the chosen client's jobs", () => {
    expect(filterJobsByClient(jobs, map, "c1").map((j) => j.id)).toEqual(["j1"]);
    expect(filterJobsByClient(jobs, map, "c2").map((j) => j.id)).toEqual(["j2"]);
  });
  it("treats jobs without a client (null or missing from the map) as No client", () => {
    expect(filterJobsByClient(jobs, map, "none").map((j) => j.id)).toEqual(["j3", "j4"]);
  });
  it("returns nothing for a client with no jobs", () => {
    expect(filterJobsByClient(jobs, map, "c3")).toEqual([]);
  });
});
