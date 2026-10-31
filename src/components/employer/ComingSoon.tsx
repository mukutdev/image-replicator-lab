import { Clock } from "lucide-react";

export function ComingSoon({ name, description }: { name: string; description: string }) {
  return (
    <section className="mx-auto max-w-2xl py-10 sm:py-16">
      <Clock className="size-8 text-primary" aria-hidden />
      <p className="mt-5 text-sm font-medium text-muted-foreground">{name}</p>
      <h1 className="mt-2 text-2xl font-bold text-ink">Coming in the next update</h1>
      <p className="mt-3 text-base text-muted-foreground">{description}</p>
    </section>
  );
}