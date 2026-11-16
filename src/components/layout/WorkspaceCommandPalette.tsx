import { useNavigate } from "@tanstack/react-router";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { DialogTitle } from "@/components/ui/dialog";
import { groupNavItems, type DashboardNavItem, type ShellAction } from "./nav-types";

interface PaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: DashboardNavItem[];
  quickActions?: ShellAction[] | undefined;
  workspaceLabel: string;
}

/** Ctrl/Cmd+K jump list: every page of this workspace, grouped like the menu. */
export function WorkspaceCommandPalette({
  open,
  onOpenChange,
  items,
  quickActions,
  workspaceLabel,
}: PaletteProps) {
  const navigate = useNavigate();
  const go = (to: DashboardNavItem["to"]) => {
    onOpenChange(false);
    navigate({ to });
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <DialogTitle className="sr-only">{workspaceLabel} page navigation</DialogTitle>
      <CommandInput placeholder="Search or jump to…" className="h-12 border-0 shadow-none ring-0 focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none" />
      <CommandList>
        <CommandEmpty>No page found.</CommandEmpty>
        {quickActions?.length ? (
          <CommandGroup heading="Quick actions">
            {quickActions.map((action) => (
              <CommandItem
                key={`${action.label}-${String(action.to)}`}
                value={`${action.label} ${String(action.to)}`}
                onSelect={() => go(action.to)}
              >
                <action.icon aria-hidden />
                <span>{action.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {groupNavItems(items).map((group, gi) => (
          <CommandGroup key={`g${gi}-${group.section ?? "top"}`} heading={group.section ?? workspaceLabel}>
            {group.items.map((item) => (
              <CommandItem
                key={String(item.to)}
                value={`${item.label} ${String(item.to)}`}
                onSelect={() => go(item.to)}
              >
                <item.icon aria-hidden />
                <span>{item.label}</span>
                {item.badge ? (
                  <span className="nums ml-auto text-xs text-muted-foreground">
                    {item.badge}
                  </span>
                ) : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
