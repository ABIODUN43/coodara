interface RouteLoadingFallbackProps {
  label?: string;
}

export function RouteLoadingFallback({ label = "Loading view..." }: RouteLoadingFallbackProps) {
  return (
    <div className="flex min-h-[400px] w-full flex-col items-center justify-center gap-3 p-8 text-center animate-in fade-in duration-200">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--cd-accent)] border-t-transparent" />
      <div className="text-[12.5px] font-medium text-[var(--cd-ink)]">{label}</div>
      <div className="text-[11px] text-[var(--cd-ink-faint)]">Resolving architectural components</div>
    </div>
  );
}
