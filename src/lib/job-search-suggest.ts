import { queryOptions, keepPreviousData } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { cleanSearch, type JobsSearch } from "@/lib/jobs-url";

export const SUGGEST_DEBOUNCE_MS = 200;
export const SUGGEST_STALE_MS = 60_000;
const responseSchema = z.object({
  titles: z.array(z.object({ title: z.string(), count: z.number(), related: z.boolean() })),
  categories: z.array(z.object({ category_slug: z.string(), subcategory_slug: z.string().nullable(), name: z.string(), parent: z.string().nullable(), count: z.number() })),
});
export type JobSuggestions = z.infer<typeof responseSchema>;
export type SuggestionChoice = { kind: "search" | "title"; text: string } | { kind: "category"; category: JobSuggestions["categories"][number] };
export const canSuggest = (q: string) => q.trim().length >= 2;
export function suggestionRows(data?: JobSuggestions) {
  return { titles: data?.titles.slice(0, 6) ?? [], categories: data?.categories.slice(0, 4) ?? [] };
}
export function suggestionSearch(prev: JobsSearch, choice: SuggestionChoice): JobsSearch {
  return choice.kind === "category"
    ? cleanSearch({ ...prev, q: undefined, category: choice.category.category_slug, sub: choice.category.subcategory_slug ?? undefined, page: undefined })
    : cleanSearch({ ...prev, q: choice.text.trim().slice(0, 200) || undefined, page: undefined });
}
export function highlightTitle(title: string, q: string) {
  const needle = q.trim().toLowerCase();
  if (!needle) return [{ text: title, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  let start = 0;
  let index = title.toLowerCase().indexOf(needle);
  while (index >= 0) {
    if (index > start) parts.push({ text: title.slice(start, index), match: false });
    parts.push({ text: title.slice(index, index + needle.length), match: true });
    start = index + needle.length;
    index = title.toLowerCase().indexOf(needle, start);
  }
  if (start < title.length) parts.push({ text: title.slice(start), match: false });
  return parts;
}
export function jobSuggestQuery(q: string) {
  return queryOptions({
    queryKey: ["job-suggest", q], staleTime: SUGGEST_STALE_MS,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      if (!canSuggest(q)) return { titles: [], categories: [] } satisfies JobSuggestions;
      const { data, error } = await supabase.rpc("job_search_suggest", { _q: q });
      if (error) throw new Error(error.message);
      return responseSchema.parse(data);
    },
  });
}