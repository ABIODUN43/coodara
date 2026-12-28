import type { ReactNode } from "react";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Code2,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  Radio,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusType =
  | "healthy"
  | "analyzing"
  | "ready"
  | "warning"
  | "critical"
  | "info"
  | "unknown"
  | "not_analyzed";

export type ProvenanceType =
  | "STATIC"
  | "OBSERVED"
  | "MEASURED"
  | "MODELED"
  | "PROJECTED";

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  showIcon?: boolean;
  size?: "sm" | "md";
  className?: string;
  children?: ReactNode;
}

const statusConfig: Record<
  StatusType,
  {
    defaultLabel: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  healthy: {
    defaultLabel: "Healthy",
    bgClass: "bg-[var(--cd-good-bg)]",
    textClass: "text-[var(--cd-good)]",
    borderClass: "border-[var(--cd-good)]/25",
    icon: CheckCircle2,
  },
  analyzing: {
    defaultLabel: "Analyzing",
    bgClass: "bg-[var(--cd-accent-soft)]",
    textClass: "text-[var(--cd-accent)]",
    borderClass: "border-[var(--cd-accent)]/25",
    icon: Loader2,
  },
  ready: {
    defaultLabel: "Ready",
    bgClass: "bg-[var(--cd-good-bg)]",
    textClass: "text-[var(--cd-good)]",
    borderClass: "border-[var(--cd-good)]/25",
    icon: CheckCircle2,
  },
  warning: {
    defaultLabel: "Warning",
    bgClass: "bg-[var(--cd-warn-bg)]",
    textClass: "text-[var(--cd-warn)]",
    borderClass: "border-[var(--cd-warn)]/25",
    icon: AlertTriangle,
  },
  critical: {
    defaultLabel: "Critical",
    bgClass: "bg-[var(--cd-risk-bg)]",
    textClass: "text-[var(--cd-risk)]",
    borderClass: "border-[var(--cd-risk)]/25",
    icon: AlertOctagon,
  },
  info: {
    defaultLabel: "Info",
    bgClass: "bg-[var(--cd-info-bg)]",
    textClass: "text-[var(--cd-info)]",
    borderClass: "border-[var(--cd-info)]/25",
    icon: Info,
  },
  unknown: {
    defaultLabel: "Unknown",
    bgClass: "bg-[var(--cd-sunken)]",
    textClass: "text-[var(--cd-ink-faint)]",
    borderClass: "border-[var(--cd-border)]",
    icon: HelpCircle,
  },
  not_analyzed: {
    defaultLabel: "Not analyzed",
    bgClass: "bg-[var(--cd-sunken)]",
    textClass: "text-[var(--cd-ink-soft)]",
    borderClass: "border-[var(--cd-border)]",
    icon: CircleDot,
  },
};

export function StatusBadge({
  status,
  label,
  showIcon = true,
  size = "md",
  className,
  children,
}: StatusBadgeProps) {
  const config = statusConfig[status] ?? statusConfig.unknown;
  const displayLabel = label ?? children ?? config.defaultLabel;
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[4px] border font-medium leading-none select-none",
        config.bgClass,
        config.textClass,
        config.borderClass,
        size === "sm" ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1 text-[11px]",
        className,
      )}
    >
      {showIcon && (
        <Icon
          aria-hidden="true"
          className={cn(
            "h-3 w-3 shrink-0",
            status === "analyzing" && "animate-spin",
          )}
        />
      )}
      <span>{displayLabel}</span>
    </span>
  );
}

const provenanceConfig: Record<
  ProvenanceType,
  {
    bgClass: string;
    textClass: string;
    borderClass: string;
    icon: typeof Code2;
  }
> = {
  STATIC: {
    bgClass: "bg-[var(--cd-ai-bg)]",
    textClass: "text-[var(--cd-ai)]",
    borderClass: "border-[var(--cd-ai)]/25",
    icon: Code2,
  },
  OBSERVED: {
    bgClass: "bg-[var(--cd-info-bg)]",
    textClass: "text-[var(--cd-info)]",
    borderClass: "border-[var(--cd-info)]/25",
    icon: Radio,
  },
  MEASURED: {
    bgClass: "bg-[var(--cd-good-bg)]",
    textClass: "text-[var(--cd-good)]",
    borderClass: "border-[var(--cd-good)]/25",
    icon: Activity,
  },
  MODELED: {
    bgClass: "bg-[var(--cd-warn-bg)]",
    textClass: "text-[var(--cd-warn)]",
    borderClass: "border-[var(--cd-warn)]/25",
    icon: Layers,
  },
  PROJECTED: {
    bgClass: "bg-[var(--cd-sunken)]",
    textClass: "text-[var(--cd-ink-soft)]",
    borderClass: "border-dashed border-[var(--cd-border-strong)]",
    icon: TrendingUp,
  },
};

export interface ProvenanceBadgeProps {
  category: ProvenanceType;
  label?: string;
  showIcon?: boolean;
  className?: string;
}

/**
 * Canonical epistemic provenance badge.
 * Strict taxonomy shared across Architecture Lab, Findings, Economics, and Reports.
 */
export function ProvenanceBadge({
  category,
  label,
  showIcon = true,
  className,
}: ProvenanceBadgeProps) {
  const config = provenanceConfig[category];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none tracking-tight select-none",
        config.bgClass,
        config.textClass,
        config.borderClass,
        className,
      )}
    >
      {showIcon && <Icon aria-hidden="true" className="h-3 w-3 shrink-0" />}
      <span>{label ?? category}</span>
    </span>
  );
}
