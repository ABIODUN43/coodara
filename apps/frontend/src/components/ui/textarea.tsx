import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps extends React.ComponentProps<"textarea"> {
  mono?: boolean;
}

function Textarea({ className, mono = false, ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-[84px] w-full min-w-0 rounded-[6px] border border-[var(--cd-border)] bg-[var(--cd-surface)] px-2.5 py-2 text-[13px] leading-relaxed text-[var(--cd-ink)] placeholder:text-[var(--cd-ink-faint)] transition-colors outline-none",
        "hover:border-[var(--cd-border-strong)]",
        "focus-visible:border-[var(--cd-accent)] focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]/20",
        "aria-invalid:border-[var(--cd-risk)] aria-invalid:focus-visible:ring-[var(--cd-risk)]/20",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-[var(--cd-sunken)] disabled:opacity-60",
        mono && "font-mono text-[12px]",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
