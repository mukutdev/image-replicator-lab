import { Link, type LinkProps } from "@tanstack/react-router";
export function NameNotice({ name, settingsTo }: { name?: string | null; settingsTo: NonNullable<LinkProps["to"]> }) {
  if (name?.trim() && !name.includes("@")) return null;
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-muted px-4 py-3 text-sm sm:px-6"><span>Add your name so people know who they're talking to</span><Link to={settingsTo} className="font-semibold text-primary hover:underline">Settings</Link></div>;
}