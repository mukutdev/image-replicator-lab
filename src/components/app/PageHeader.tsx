import type { ReactNode } from "react";
import { useInShell, usePublishPageTitle } from "@/components/layout/ShellContext";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string | undefined;
  eyebrow?: string | undefined;
  /** Single action (kept for existing pages). */
  action?: ReactNode | undefined;
  /** Two or more actions; rendered right-aligned on desktop. */
  actions?: ReactNode | undefined;
  className?: string | undefined;
}

/** Every page starts the same way: optional overline, one h1, one supporting line, actions right. */
export function PageHeader({ title, description, eyebrow, action, actions, className }: PageHeaderProps) {
  usePublishPageTitle(title);
  const inShell = useInShell();
  const trailing = actions ?? action;
  return (
    <header
      data-tour="page-header"
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-overline font-semibold uppercase tracking-wide text-primary">{eyebrow}</p>
        ) : null}
        {/* Workspace phones show the title in the top bar (keep the h1 for screen readers); public pages always show it. */}
        <h1 className={cn("mt-1 text-h1 font-semibold text-ink", inShell && "max-lg:sr-only")}>{title}</h1>
        {description ? (
          <p className="max-w-2xl text-sm text-muted-foreground lg:mt-1.5">{description}</p>
        ) : null}
      </div>
      {trailing ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{trailing}</div>
      ) : null}
    </header>
  );
}
