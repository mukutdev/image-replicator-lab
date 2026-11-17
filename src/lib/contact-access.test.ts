import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

import { canContactCandidates, inviteCandidate, searchCandidates, searchContactAction } from "./matching";
import { startConversation } from "./messaging";

beforeEach(() => rpc.mockReset());

describe("employer contact permission", () => {
  it("allows a non-applicant contact when the server grants access without a plan check", async () => {
    rpc.mockResolvedValueOnce({ data: true, error: null });
    const allowed = await canContactCandidates();
    expect(rpc).toHaveBeenCalledExactlyOnceWith("can_contact_candidates");
    expect(searchContactAction({ applied: false, invited: false }, allowed)).toBe("message");
  });

  it("honors a future server denial without offering an upgrade", async () => {
    rpc.mockResolvedValueOnce({ data: false, error: null });
    expect(searchContactAction({}, await canContactCandidates())).toBe("unavailable");
    expect(rpc).not.toHaveBeenCalledWith("start_conversation", expect.anything());
  });

  it("keeps the server-masked search name unchanged", async () => {
    rpc.mockResolvedValueOnce({ data: [{ candidate_id: "candidate-1", display_name: "Sarah K.", total: 1 }], error: null });
    expect((await searchCandidates({})).rows[0]?.display_name).toBe("Sarah K.");
  });
});

describe("daily contact limits", () => {
  const message = "You've reached your daily contact limit. Please try again tomorrow.";

  it("preserves the server message when starting a conversation", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message } });
    await expect(startConversation("candidate-1", null)).rejects.toThrow(message);
  });

  it("preserves the server message when inviting a candidate", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message } });
    await expect(inviteCandidate("job-1", "candidate-1", "Please apply")).rejects.toThrow(message);
  });
});