import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hydratePackageFixtures } from "@/lib/package-fixtures.test-data";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), rpc: vi.fn(), functions: { invoke: vi.fn() } } }));

const { JobPreviewActions } = await import("@/components/employer/JobPreviewDialog");
beforeEach(hydratePackageFixtures);

type PreviewJob = { id: string; post_type: string; status: string; expires_at: string | null; expired?: boolean | null };

const future = new Date(Date.now() + 86_400_000).toISOString();
const render = (job: PreviewJob) => renderToStaticMarkup(
  <QueryClientProvider client={new QueryClient()}>
    <JobPreviewActions job={job} />
  </QueryClientProvider>,
);

describe("UX-44 featured upgrade in the job preview", () => {
  it("shows the $60 upgrade button for an eligible standard job", () => {
    expect(render({ id: "j1", post_type: "standard", status: "active", expires_at: future })).toContain("Upgrade to Advanced – $60");
    expect(render({ id: "j1", post_type: "standard", status: "pending_approval", expires_at: future })).toContain("Upgrade to Advanced – $60");
    expect(render({ id: "j1", post_type: "standard", status: "paused", expires_at: future })).toContain("Upgrade to Advanced – $60");
  });
  it("renders nothing when the job can't be upgraded", () => {
    expect(render({ id: "j1", post_type: "featured", status: "active", expires_at: future })).toBe("");
    expect(render({ id: "j1", post_type: "free", status: "active", expires_at: future })).toBe("");
    expect(render({ id: "j1", post_type: "standard", status: "draft", expires_at: future })).toBe("");
    expect(render({ id: "j1", post_type: "standard", status: "closed", expires_at: future })).toBe("");
    expect(render({ id: "j1", post_type: "standard", status: "active", expires_at: new Date(Date.now() - 1000).toISOString() })).toBe("");
    expect(render({ id: "j1", post_type: "standard", status: "active", expires_at: future, expired: true })).toBe("");
  });
});
