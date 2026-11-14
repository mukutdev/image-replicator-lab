/** AI use is sticky for this description; manual edits never erase its provenance. */
export function jobAiOrigin(source: "manual" | "copy" | "generate" | "rewrite", existing = false): boolean {
  return source === "generate" || source === "rewrite" || (source === "copy" && existing);
}