import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center rounded-[8px] border border-dashed border-[var(--cd-border-strong)] bg-[var(--cd-surface)] text-center",
        compact ? "px-5 py-8" : "px-6 py-14",
        className,
      )}
    >
      {Icon && (
        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--cd-border)] bg-[var(--cd-sunken)] text-[var(--cd-ink-soft)]">
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-[13px] font-semibold text-[var(--cd-ink)]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-[12px] leading-relaxed text-[var(--cd-ink-soft)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
