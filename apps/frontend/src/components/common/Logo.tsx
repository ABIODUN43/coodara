import logo from "@/assets/images/coodara-logo.jpeg";

export function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <img
        src={logo}
        alt={collapsed ? "Coodara" : ""}
        aria-hidden={collapsed ? undefined : true}
        className="h-6 w-6 shrink-0 rounded-[4px] border border-[var(--cd-border)] object-cover"
      />

      {!collapsed && (
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--cd-ink)] select-none">
          Coodara
        </span>
      )}
    </div>
  );
}
