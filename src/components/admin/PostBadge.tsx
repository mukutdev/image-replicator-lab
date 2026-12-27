import { money, postProduct, usePricing } from "@/config/plans";
/** Aron #51: say how each job is paid — card payment, monthly plan, posted by JobsAnytime (WhatsApp / Zelle / given
 *  plans), free, or a paid tier that is really unpaid. "Posted by JobsAnytime" = created by someone other than the
 *  company's owner (the WhatsApp bot, concierge or an admin). */
export function PostBadge({ job }: { job: { post_type: string; paid_at: string | null; created_by?: string | null; company?: { owner_id?: string | null } | null } }) {
  usePricing();
  const pill = (cls: string, text: string) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{text}</span>;
  if (job.post_type === "trial") return pill("bg-info-bg text-info-fg", "Trial");
  if (job.post_type === "free") return pill("bg-muted font-medium text-muted-foreground", "Free");
  if (job.post_type === "plan") return pill("bg-match-strong text-match-strong-foreground", "Monthly plan");
  const tier = job.post_type === "featured" ? "featured" : "standard";
  const product = postProduct(tier);
  if (job.paid_at) return pill("bg-match-strong text-match-strong-foreground", `Paid · ${product.name} ${money(product.price)}`);
  const ownerId = job.company?.owner_id;
  if (job.created_by && ownerId && job.created_by !== ownerId) return pill("bg-info-bg text-info-fg", `${product.name} · posted by JobsAnytime`);
  return pill("bg-warning-bg text-warning-fg", `${product.name} ${money(product.price)} · not paid`);
}
