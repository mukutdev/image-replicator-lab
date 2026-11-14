import { expect, it, vi } from "vitest";
const signed = vi.hoisted(() => vi.fn().mockResolvedValue({ data: { signedUrl: "fresh-link" }, error: null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ createSignedUrl: signed }) } } }));
import { resumeSignedUrl } from "./storage";
it("requests a new 30-second link on each open or download", async () => {
  expect(signed).not.toHaveBeenCalled();
  await resumeSignedUrl("candidate/resume.pdf");
  await resumeSignedUrl("candidate/resume.pdf");
  expect(signed).toHaveBeenCalledTimes(2);
  expect(signed).toHaveBeenNthCalledWith(1, "candidate/resume.pdf", 30);
  expect(signed).toHaveBeenNthCalledWith(2, "candidate/resume.pdf", 30);
});