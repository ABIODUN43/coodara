import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  mono?: boolean;
}

function Input({ className, type, mono = false, ...props }: InputProps) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-[6px] border border-[var(--cd-border)] bg-[var(--cd-surface)] px-2.5 py-1 text-[13px] text-[var(--cd-ink)] placeholder:text-[var(--cd-ink-faint)] transition-colors outline-none",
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

export { Input };
