import { cn } from "@/lib/utils";

const logoStyles = [
  "bg-primary text-primary-foreground",
  "bg-ink text-accent-cyan",
  "bg-featured text-ink",
  "bg-match-strong text-match-strong-foreground",
  "bg-match-potential text-match-potential-foreground",
  "bg-match-good text-match-good-foreground",
];

const shapes = [
  <path key="0" d="M12 3 21 20H3z" />,
  <g key="1">
    <circle cx="9" cy="12" r="6" />
    <circle cx="15" cy="12" r="6" opacity=".55" />
  </g>,
  <path key="2" d="M4 4h7v7H4zM13 13h7v7h-7zM13 4l7 7h-7zM4 20l7-7v7z" />,
  <path key="3" d="M12 2c3 4 7 5 7 10a7 7 0 0 1-14 0c0-5 4-6 7-10z" />,
  <path key="4" d="M3 12a9 9 0 0 1 18 0h-6a3 3 0 0 0-6 0zM9 15h6v6H9z" />,
  <path key="5" d="M12 2 22 8v8l-10 6L2 16V8z" />,
];

const sizes = {
  xs: "size-9 rounded-lg [&_svg]:size-4",
  sm: "size-10 rounded-lg [&_svg]:size-5",
  md: "size-12 rounded-xl [&_svg]:size-6",
  lg: "size-16 rounded-2xl [&_svg]:size-8",
  xl: "size-20 rounded-2xl [&_svg]:size-10",
};

/** Placeholder brand mark, deterministic per company id. */
export function CompanyLogo({
  id,
  size = "sm",
  className,
}: {
  id: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const n = (parseInt(id.replace(/\D/g, ""), 10) || 1) % logoStyles.length;
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center", sizes[size], logoStyles[n], className)}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="fill-current">
        {shapes[n]}
      </svg>
    </span>
  );
}
