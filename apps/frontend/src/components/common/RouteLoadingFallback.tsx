interface RouteLoadingFallbackProps {
  label?: string;
}

export function RouteLoadingFallback({ label = "Loading view..." }: RouteLoadingFallbackProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[360px] w-full flex-col items-center justify-center gap-2.5 bg-[var(--cd-bg)] p-8 text-center"
    >
      <div
        className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--cd-accent)] border-t-transparent"
        aria-hidden="true"
      />
      <div className="text-[13px] font-medium text-[var(--cd-ink)]">{label}</div>
      <div className="text-[12px] text-[var(--cd-ink-faint)]">Resolving view components</div>
    </div>
  );
}
