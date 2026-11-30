import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/auth/AuthProvider";

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_CACHE_MS = 9 * 60 * 1000;
export const AVATAR_SIGNED_SECONDS = 600;
export function validateAvatarFile(file: Pick<File, "type" | "size">) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  if (file.size > AVATAR_MAX_BYTES) throw new Error("Your photo is too big. Choose one under 2 MB.");
}
export function avatarCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}
export async function prepareAvatar(file: File): Promise<Blob> {
  validateAvatarFile(file);
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const crop = avatarCrop(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't prepare your photo. Please try again.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 512, 512);
    ctx.drawImage(image, crop.x, crop.y, crop.side, crop.side, 0, 0, 512, 512);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Couldn't prepare your photo.")), "image/jpeg", 0.85));
  } finally { image.close(); }
}
const rowsSchema = z.array(z.object({ user_id: z.string().uuid(), avatar_path: z.string().nullable() }));
export async function loadCandidateAvatars(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const result = await supabase.rpc("candidate_avatar_paths", { _ids: ids });
  if (result.error) throw new Error(result.error.message);
  const rows = rowsSchema.parse(result.data ?? []).filter(row => ids.includes(row.user_id) && row.avatar_path?.startsWith(`${row.user_id}/`));
  const paths = [...new Set(rows.flatMap(row => row.avatar_path ? [row.avatar_path] : []))];
  if (!paths.length) return {};
  const signed = await supabase.storage.from("avatars").createSignedUrls(paths, AVATAR_SIGNED_SECONDS);
  if (signed.error) throw new Error(signed.error.message);
  const urls = new Map((signed.data ?? []).filter(row => !row.error && row.signedUrl).map(row => [row.path, row.signedUrl]));
  return Object.fromEntries(rows.flatMap(row => {
    const url = row.avatar_path ? urls.get(row.avatar_path) : null;
    return url ? [[row.user_id, url]] : [];
  }));
}
export function useCandidateAvatars(ids: string[], enabled = true) {
  const viewer = useAuth().data?.userId;
  const sorted = [...new Set(ids.filter(Boolean))].sort();
  return useQuery({ queryKey: ["candidate-avatars", viewer, sorted], queryFn: () => loadCandidateAvatars(sorted), enabled: enabled && !!viewer && sorted.length > 0, staleTime: AVATAR_CACHE_MS, gcTime: AVATAR_CACHE_MS, refetchInterval: AVATAR_CACHE_MS, retry: false });
}