import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { usePricing } from "@/config/plans";
import { contactAllowanceQuery } from "@/lib/package-access";

export function ContactAllowanceBanner({ userId }: { userId: string }) {
  const q = useQuery(contactAllowanceQuery(userId));
  const pricing = usePricing();
  if (q.error) return <p role="alert" className="text-sm text-destructive">{q.error.message}</p>;
  if (!q.data || q.data.paying) return null;
  return <p className="my-3 border-l-2 border-primary bg-primary/5 px-3 py-2 text-sm text-ink">Free account: you can contact up to {q.data.limit} new {q.data.limit === 1 ? "job seeker" : "job seekers"} a month — {Math.max(q.data.limit - q.data.used, 0)} of {q.data.limit} left this month. Choose a {pricing.posts.standard.name || "paid"} post or a <Link to="/employer/billing" hash="plans" className="font-medium text-primary underline">monthly plan</Link> to contact more.</p>;
}