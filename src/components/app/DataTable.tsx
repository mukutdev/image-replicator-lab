import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "./EmptyState";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string | undefined;
  /** Becomes the card title when rows stack on phones. */
  primary?: boolean | undefined;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  keyOf: (row: T) => string;
  onRowClick?: ((row: T) => void) | undefined;
  empty?: ReactNode | undefined;
  emptyTitle?: string | undefined;
  emptyDescription?: string | undefined;
  caption?: string | undefined;
  className?: string | undefined;
}

/**
 * Table: 12px uppercase muted header, 1px row borders, muted hover, chevron when
 * rows are clickable. On phones each row becomes a card with the label above the
 * value (see the .data-table rule in styles.css).
 */
export function DataTable<T>({
  columns,
  rows,
  keyOf,
  onRowClick,
  empty,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  caption,
  className,
}: DataTableProps<T>) {
  if (!rows.length) {
    return (
      <div className={className}>
        {empty ?? <EmptyState title={emptyTitle} description={emptyDescription} />}
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-surface shadow-card", className)}>
      <div className="overflow-x-auto">
        <table className="data-table stack-table w-full min-w-[720px] text-left text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="bg-muted text-caption uppercase tracking-wide text-muted-foreground">
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={cn("px-4 py-2 font-semibold", column.className)}>
                  {column.header}
                </th>
              ))}
              {onRowClick ? <th className="w-10 px-2"><span className="sr-only">Open</span></th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr
                key={keyOf(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(onRowClick && "cursor-pointer transition-colors duration-150 ease-out hover:bg-muted")}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    data-label={column.header}
                    className={cn("px-4 py-3 align-middle", column.className, column.primary && "stack-primary")}
                  >
                    {column.cell(row)}
                  </td>
                ))}
                {onRowClick ? (
                  <td className="px-2 py-3 text-right text-muted-foreground">
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
