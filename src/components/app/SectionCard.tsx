import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";

interface SectionCardProps {
  title: string;
  description?: string | undefined;
  action?: ReactNode | undefined;
  footer?: ReactNode | undefined;
  children: ReactNode;
  className?: string | undefined;
  bodyClassName?: string | undefined;
  tourTarget?: string;
}

/** White card, 1px border, 12px radius: header (title + optional action), body, optional footer. */
export function SectionCard({
  title,
  description,
  action,
  footer,
  children,
  className,
  bodyClassName,
  tourTarget,
}: SectionCardProps) {
  return (
    <Card className={className} data-tour={tourTarget}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-h3 font-semibold text-ink">{title}</h2>
          {description ? (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
      </CardHeader>
      <CardContent className={cn("p-4", bodyClassName)}>{children}</CardContent>
      {footer ? <CardFooter>{footer}</CardFooter> : null}
    </Card>
  );
}
