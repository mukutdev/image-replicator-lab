import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getJobBySlug: vi.fn(), hasApplied: vi.fn() }));
vi.mock("@/lib/db/jobs", () => ({ getJobBySlug: mocks.getJobBySlug }));
vi.mock("@/lib/db/applications", () => ({ hasApplied: mocks.hasApplied }));
import { getAppliedJob } from "./applied-job";
it("allows reading a closed job only with an existing application", async () => {
  const job = { id: "closed-job", title: "Teacher", status: "closed", is_demo: false };
  mocks.getJobBySlug.mockResolvedValue(job);
  mocks.hasApplied.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  expect(await getAppliedJob("teacher")).toEqual(job);
  expect(await getAppliedJob("teacher")).toBeNull();
});
it("does not expose sample jobs through the applied-job path", async () => {
  mocks.getJobBySlug.mockResolvedValue({ id: "sample", is_demo: true });
  expect(await getAppliedJob("sample")).toBeNull();
});
