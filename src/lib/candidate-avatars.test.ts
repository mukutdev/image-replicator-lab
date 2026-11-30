import { beforeEach, describe, expect, it, vi } from "vitest";
import { photoChecklist, seekerChecklist } from "./get-started";
import { profileProgress } from "./candidate-workspace";
const api = vi.hoisted(() => ({ rpc: vi.fn(), sign: vi.fn(), bucket: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: api.rpc, storage: { from: api.bucket } } }));
vi.mock("@/components/auth/AuthProvider", () => ({ useAuth: () => ({ data: { userId: "viewer" } }) }));
import { AVATAR_CACHE_MS, AVATAR_MAX_BYTES, AVATAR_SIGNED_SECONDS, avatarCrop, loadCandidateAvatars, prepareAvatar, validateAvatarFile } from "./candidate-avatars";
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
beforeEach(() => { vi.clearAllMocks(); api.bucket.mockReturnValue({ createSignedUrls: api.sign }); });
describe("optional profile photo rules", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s at 2 MB", type => expect(() => validateAvatarFile({ type, size: 2097152 })).not.toThrow());
  it("rejects anything above 2 MB", () => { expect(AVATAR_MAX_BYTES).toBe(2097152); expect(() => validateAvatarFile({ type: "image/jpeg", size: 2097153 })).toThrow(); });
  it("rejects GIF and SVG", () => { for (const type of ["image/gif", "image/svg+xml"]) expect(() => validateAvatarFile({ type, size: 100 })).toThrow(); });
  it("centers landscape cropping", () => expect(avatarCrop(1000, 600)).toEqual({ x: 200, y: 0, side: 600 }));
  it("centers portrait cropping", () => expect(avatarCrop(600, 1000)).toEqual({ x: 0, y: 200, side: 600 }));
  it("uses one permission RPC and one ten-minute signing batch", async () => {
    api.rpc.mockResolvedValue({ data: [{ user_id: a, avatar_path: `${a}/a.jpg` }, { user_id: b, avatar_path: `${b}/b.jpg` }], error: null });
    api.sign.mockResolvedValue({ data: [{ path: `${a}/a.jpg`, signedUrl: "signed-a" }, { path: `${b}/b.jpg`, signedUrl: "signed-b" }], error: null });
    expect(await loadCandidateAvatars([a, b])).toEqual({ [a]: "signed-a", [b]: "signed-b" });
    expect(api.rpc).toHaveBeenCalledExactlyOnceWith("candidate_avatar_paths", { _ids: [a, b] });
    expect(api.bucket).toHaveBeenCalledExactlyOnceWith("avatars");
    expect(api.sign).toHaveBeenCalledExactlyOnceWith([`${a}/a.jpg`, `${b}/b.jpg`], 600);
    expect(AVATAR_CACHE_MS).toBe(540000); expect(AVATAR_SIGNED_SECONDS).toBe(600);
  });
  it("does not guess paths for locked or missing people", async () => { api.rpc.mockResolvedValue({ data: [], error: null }); expect(await loadCandidateAvatars([a])).toEqual({}); expect(api.sign).not.toHaveBeenCalled(); });
  it("ignores wrong-owner paths and failed signing entries", async () => {
    api.rpc.mockResolvedValue({ data: [{ user_id: a, avatar_path: `${b}/a.jpg` }, { user_id: b, avatar_path: `${b}/b.jpg` }], error: null });
    api.sign.mockResolvedValue({ data: [{ path: `${b}/b.jpg`, signedUrl: "", error: "denied" }], error: null });
    expect(await loadCandidateAvatars([a,b])).toEqual({}); expect(api.sign).toHaveBeenCalledWith([`${b}/b.jpg`],600);
  });
  it("does not penalize a missing optional photo", () => {
    const base = seekerChecklist({ name: "A Person", counts: { alerts: 1 }, profile: { has_resume: true, preferred_categories: ["accounting"], visible_to_employers: true } });
    expect(photoChecklist(null).optional).toBe(true); expect(photoChecklist(`${a}/a.jpg`).done).toBe(true);
    expect(profileProgress([...base, photoChecklist(null)]).percent).toBe(100);
    expect(profileProgress([...base, photoChecklist(`${a}/a.jpg`)]).percent).toBe(100);
  });
  it("resizes to 512 square JPEG at quality 0.85", async () => {
    const drawImage = vi.fn(); const close = vi.fn(); const blob = new Blob(["photo"], { type: "image/jpeg" });
    const canvas = { width: 0, height: 0, getContext: () => ({ fillStyle: "", fillRect: vi.fn(), drawImage }), toBlob: vi.fn((cb: (b: Blob) => void) => cb(blob)) };
    vi.stubGlobal("document", { createElement: () => canvas }); vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1000, height: 600, close }));
    try { expect(await prepareAvatar({ type: "image/png", size: 100 } as File)).toBe(blob); expect(canvas.width).toBe(512); expect(canvas.height).toBe(512); expect(drawImage.mock.calls[0]?.slice(1)).toEqual([200, 0, 600, 600, 0, 0, 512, 512]); expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.85); expect(close).toHaveBeenCalledOnce(); } finally { vi.unstubAllGlobals(); }
  });
});
