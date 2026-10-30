import { cn } from "@/lib/utils";
import { descriptionHtml } from "@/lib/rich-text";

/** Safe display of a job description (HTML or legacy plain text). */
export function RichDescription({ value, className }: { value: string; className?: string }) {
  return <div className={cn("rich-text text-foreground", className)} dangerouslySetInnerHTML={{ __html: descriptionHtml(value) }} />;
}
