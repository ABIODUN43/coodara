import type { ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive";

export type ButtonSize =
  | "sm"
  | "md"
  | "lg"
  | "icon-sm"
  | "icon";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { ref?: import("react").Ref<HTMLButtonElement> } & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium transition-colors select-none cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--cd-bg)]",
        "disabled:pointer-events-none disabled:opacity-50",

        variant === "primary" &&
          "bg-[var(--cd-accent-solid)] text-[var(--cd-accent-foreground)] hover:bg-[var(--cd-accent-solid-hover)] active:bg-[var(--cd-accent-solid-hover)]",

        variant === "secondary" &&
          "border border-[var(--cd-border)] bg-[var(--cd-surface)] text-[var(--cd-ink)] hover:border-[var(--cd-border-strong)] hover:bg-[var(--cd-sunken)]",

        variant === "outline" &&
          "border border-[var(--cd-border)] bg-transparent text-[var(--cd-ink)] hover:border-[var(--cd-border-strong)] hover:bg-[var(--cd-sunken)]",

        variant === "ghost" &&
          "bg-transparent text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)] hover:text-[var(--cd-ink)]",

        variant === "destructive" &&
          "bg-[#b91c1c] text-white hover:bg-[#991b1b] active:bg-[#991b1b]",

        size === "sm" &&
          "h-7 rounded-[6px] px-2.5 text-[12px] gap-1.5",

        size === "md" &&
          "h-8 rounded-[6px] px-3 text-[13px] gap-1.5",

        size === "lg" &&
          "h-9 rounded-[6px] px-4 text-[13px] gap-2",

        size === "icon-sm" &&
          "h-7 w-7 rounded-[6px] p-0",

        size === "icon" &&
          "h-8 w-8 rounded-[6px] p-0",

        className,
      )}
      {...props}
    >
      {loading && (
        <Loader2
          className={cn(
            "animate-spin shrink-0",
            size === "sm" || size === "icon-sm" ? "h-3.5 w-3.5" : "h-4 w-4",
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
