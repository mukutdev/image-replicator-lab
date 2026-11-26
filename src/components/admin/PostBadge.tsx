import { money, postProduct, usePricing } from "@/config/plans";
export function PostBadge({ job }: { job: { post_type: string; paid_at: string | null } }) {
  usePricing();
  if (job.post_type === "trial") return <span className="rounded-full bg-info-bg px-2 py-0.5 text-xs font-semibold text-info-fg">Trial</span>;
  if (job.post_type === "free") return <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Free</span>;
  const tier = job.post_type === "featured" ? "featured" : "standard";
  const product = postProduct(tier);
  return <span className="rounded-full bg-match-strong px-2 py-0.5 text-xs font-semibold text-match-strong-foreground">{job.paid_at ? `Paid · ${product.name} ${money(product.price)}` : `${product.name} ${money(product.price)} · unpaid`}</span>;
}