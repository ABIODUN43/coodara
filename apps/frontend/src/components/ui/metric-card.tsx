import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface MetricCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  meta?: ReactNode;
  icon?: LucideIcon;
  badge?: ReactNode;
  delta?: {
    label: string;
    tone?: "positive" | "negative" | "neutral";
  };
  onClick?: () => void;
  className?: string;
}

const deltaToneClass: Record<NonNullable<NonNullable<MetricCardProps["delta"]>["tone"]>, string> = {
  positive: "text-[var(--cd-good)] bg-[var(--cd-good-bg)] border-[var(--cd-good)]/25",
  negative: "text-[var(--cd-risk)] bg-[var(--cd-risk-bg)] border-[var(--cd-risk)]/25",
  neutral: "text-[var(--cd-ink-soft)] bg-[var(--cd-sunken)] border-[var(--cd-border)]",
};

export function MetricCard({
  label,
  value,
  unit,
  meta,
  icon: Icon,
  badge,
  delta,
  onClick,
  className,
}: MetricCardProps) {
  const sharedClassName = cn(
    "flex flex-col justify-between gap-2 rounded-[8px] border border-[var(--cd-border)] bg-[var(--cd-surface)] p-4 text-left transition-colors",
    onClick &&
      "cursor-pointer hover:border-[var(--cd-border-strong)] hover:bg-[var(--cd-sunken)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]",
    className,
  );

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--cd-ink-soft)]">
          {Icon && (
            <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--cd-ink-faint)]" aria-hidden="true" />
          )}
          <span className="truncate">{label}</span>
        </span>
        {badge}
      </div>

      <div className="flex items-baseline gap-1.5">
        <span
          data-tabular="true"
          className="font-mono text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[var(--cd-ink)]"
        >
          {value}
        </span>
        {unit && (
          <span className="text-[12px] font-medium text-[var(--cd-ink-faint)]">{unit}</span>
        )}
        {delta && (
          <span
            data-tabular="true"
            className={cn(
              "ml-auto inline-flex items-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none",
              deltaToneClass[delta.tone ?? "neutral"],
            )}
          >
            {delta.label}
          </span>
        )}
      </div>

      {meta && (
        <div className="text-[11px] leading-snug text-[var(--cd-ink-faint)]">{meta}</div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        data-slot="metric-card"
        onClick={onClick}
        className={sharedClassName}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-slot="metric-card" className={sharedClassName}>
      {content}
    </div>
  );
}
