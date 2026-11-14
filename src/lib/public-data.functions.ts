import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PublicJobFilters } from "@/lib/db/jobs";

export const readSeoPage = createServerFn({ method: "GET" })
  .inputValidator((key: string) => z.string().min(1).max(200).parse(key))
  .handler(async ({ data }) => {
    const { publicClient } = await import("./public-client.server");
    const { data: row, error } = await publicClient().from("seo_pages").select("key,title,description,updated_at").eq("key", data).maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });
export const readCategoryTree = createServerFn({ method: "GET" }).handler(async () => {
  const { publicClient } = await import("./public-client.server");
  const { data, error } = await publicClient().rpc("category_tree");
  if (error) throw new Error(error.message);
  return data;
});
const filtersSchema = z.object({
  q: z.string().max(200).optional(), category: z.string().max(80).optional(),
  subcategories: z.array(z.string()).optional(), markets: z.array(z.string()).optional(),
  employmentTypes: z.array(z.string()).optional(), workArrangements: z.array(z.string()).optional(),
  postedWithinDays: z.number().nonnegative().optional(), experience: z.string().optional(),
  companyId: z.string().uuid().optional(), excludeId: z.string().uuid().optional(),
  page: z.number().int().positive().optional(), pageSize: z.number().int().min(1).max(1000).optional(),
  sort: z.enum(["featured", "newest", "pay"]).optional(),
});
export const readPublicJobs = createServerFn({ method: "GET" })
  .inputValidator((input: PublicJobFilters) => filtersSchema.parse(input))
  .handler(async ({ data }) => {
    const [{ publicClient }, { listPublicJobs }] = await Promise.all([import("./public-client.server"), import("./db/jobs")]);
    return listPublicJobs(data, publicClient());
  });
export const readPublicJob = createServerFn({ method: "GET" })
  .inputValidator((slug: string) => z.string().min(1).max(200).parse(slug))
  .handler(async ({ data }) => {
    const [{ publicClient }, { getPublicJobBySlug }] = await Promise.all([import("./public-client.server"), import("./db/jobs")]);
    return getPublicJobBySlug(data, publicClient());
  });