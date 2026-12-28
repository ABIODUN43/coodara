import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { cn } from "@/lib/utils";

function Table({
  className,
  containerClassName,
  ...props
}: React.ComponentProps<"table"> & { containerClassName?: string }) {
  return (
    <div
      data-slot="table-container"
      className={cn(
        "w-full overflow-x-auto rounded-[8px] border border-[var(--cd-border)] bg-[var(--cd-surface)]",
        containerClassName,
      )}
    >
      <table
        data-slot="table"
        className={cn("w-full border-collapse text-left text-[13px]", className)}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn(
        "sticky top-0 z-10 border-b border-[var(--cd-border)] bg-[var(--cd-sunken)] text-[11px] font-medium uppercase tracking-wider text-[var(--cd-ink-faint)]",
        className,
      )}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("divide-y divide-[var(--cd-border-soft)]", className)}
      {...props}
    />
  );
}

function TableRow({
  className,
  interactive = false,
  ...props
}: React.ComponentProps<"tr"> & { interactive?: boolean }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "transition-colors",
        interactive && "cursor-pointer hover:bg-[var(--cd-sunken)]/60",
        className,
      )}
      {...props}
    />
  );
}

export type SortDirection = "asc" | "desc" | null;

function TableHead({
  className,
  sortDirection,
  onSort,
  children,
  ...props
}: React.ComponentProps<"th"> & {
  sortDirection?: SortDirection;
  onSort?: () => void;
}) {
  return (
    <th
      data-slot="table-head"
      scope="col"
      aria-sort={
        sortDirection === "asc"
          ? "ascending"
          : sortDirection === "desc"
            ? "descending"
            : undefined
      }
      className={cn("h-9 px-3.5 align-middle font-medium whitespace-nowrap", className)}
      {...props}
    >
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wider text-[var(--cd-ink-faint)] hover:text-[var(--cd-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)] rounded-[4px]"
        >
          <span>{children}</span>
          {sortDirection === "asc" ? (
            <ArrowUp className="h-3 w-3 text-[var(--cd-accent)]" aria-hidden="true" />
          ) : sortDirection === "desc" ? (
            <ArrowDown className="h-3 w-3 text-[var(--cd-accent)]" aria-hidden="true" />
          ) : (
            <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
          )}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

function TableCell({
  className,
  numeric = false,
  ...props
}: React.ComponentProps<"td"> & { numeric?: boolean }) {
  return (
    <td
      data-slot="table-cell"
      data-tabular={numeric ? "true" : undefined}
      className={cn(
        "px-3.5 py-2.5 align-middle text-[var(--cd-ink)]",
        numeric && "font-mono text-[12px] text-right",
        className,
      )}
      {...props}
    />
  );
}

function TableEmpty({
  colSpan,
  children,
}: {
  colSpan: number;
  children: React.ReactNode;
}) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className="px-4 py-10 text-center text-[12px] text-[var(--cd-ink-faint)]"
      >
        {children}
      </td>
    </tr>
  );
}

export {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
};
