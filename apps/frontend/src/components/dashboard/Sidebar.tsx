import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutGrid,
  Building2,
  GitBranch,
  Network,
  AlertTriangle,
  FlaskConical,
  Code2,
  MessageSquare,
  History,
  FileText,
  Plug,
  Users,
  ChevronDown,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from "lucide-react";

import { Logo } from "@/components/common/Logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CreateOrganizationModal } from "@/components/dashboard/CreateOrganizationModal";
import { useAuthContext } from "@/context/AuthContext";
import { useOptionalDashboardActionContext } from "@/context/DashboardActionContext";
import { useProject } from "@/context/ProjectContext";
import { useDashboardOverview } from "@/hooks/useDashboardOverview";

interface SidebarProps {
  isMobileOpen: boolean;
  onClose: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutGrid;
  count?: number;
  badgeVariant?: "default" | "risk";
  matchExact?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function Sidebar({
  isMobileOpen,
  onClose,
  isCollapsed: controlledCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const location = useLocation();
  const { user } = useAuthContext();
  const { organizations, activeProject, setActiveProject, loading: orgsLoading } = useProject();
  const actionContext = useOptionalDashboardActionContext();
  const dashboardData = useDashboardOverview();

  const [internalCollapsed, setInternalCollapsed] = useState(() => {
    try {
      return localStorage.getItem("coodara_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const isCollapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;

  function toggleCollapse() {
    if (onToggleCollapse) {
      onToggleCollapse();
    } else {
      setInternalCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem("coodara_sidebar_collapsed", String(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    }
  }

  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const [fallbackCreateOrgOpen, setFallbackCreateOrgOpen] = useState(false);
  const orgMenuRef = useRef<HTMLDivElement>(null);
  const orgTriggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);

  // Close menus when route changes
  useEffect(() => {
    setIsProjectMenuOpen(false);
  }, [location.pathname]);

  // Close mobile sidebar on Escape and move focus inside on open
  useEffect(() => {
    if (!isMobileOpen) return;
    mobileCloseRef.current?.focus();

    function handleMobileKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleMobileKeyDown);
    return () => window.removeEventListener("keydown", handleMobileKeyDown);
  }, [isMobileOpen, onClose]);

  // Close organization dropdown on outside click or Escape (with focus return)
  useEffect(() => {
    if (!isProjectMenuOpen) {
      return;
    }

    function handleMouseDown(event: MouseEvent) {
      if (orgMenuRef.current && !orgMenuRef.current.contains(event.target as Node)) {
        setIsProjectMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsProjectMenuOpen(false);
        orgTriggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProjectMenuOpen]);

  function handleOrgKeyDown(event: React.KeyboardEvent, index: number) {
    const count = organizations.length;
    if (count === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      optionRefs.current[(index + 1) % count]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      optionRefs.current[(index - 1 + count) % count]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      optionRefs.current[count - 1]?.focus();
    }
  }

  function handleOpenCreateOrganization() {
    setIsProjectMenuOpen(false);
    onClose();
    if (actionContext) {
      actionContext.openCreateOrganization();
    } else {
      setFallbackCreateOrgOpen(true);
    }
  }

  const displayName = user?.username || user?.email?.split("@")[0] || "Account";
  const initials = displayName.slice(0, 2).toUpperCase();
  const avatarUrl = user?.avatar_url || undefined;
  const userEmail = user?.email || "";

  const repoCount = dashboardData.totalRepos ?? 0;
  const riskCount =
    (dashboardData.criticalFindingsCount ?? 0) + (dashboardData.warningFindingsCount ?? 0);
  const analyzedCount = dashboardData.analyzedReposCount ?? 0;

  const sections: NavSection[] = [
    {
      title: "Core",
      items: [
        {
          label: "Dashboard",
          href: "/dashboard",
          icon: LayoutGrid,
          matchExact: true,
        },
        {
          label: "Repositories",
          href: "/repositories",
          icon: GitBranch,
          count: repoCount > 0 ? repoCount : undefined,
        },
        {
          label: "Architecture",
          href: "/architecture",
          icon: Network,
        },
        {
          label: "Findings",
          href: "/findings",
          icon: AlertTriangle,
          count: riskCount > 0 ? riskCount : undefined,
          badgeVariant: riskCount > 0 ? "risk" : "default",
        },
        {
          label: "Architecture Lab",
          href: "/lab",
          icon: FlaskConical,
        },
      ],
    },
    {
      title: "Engineering",
      items: [
        {
          label: "Explorer",
          href: "/explorer",
          icon: Code2,
        },
        {
          label: "Chat",
          href: "/chat",
          icon: MessageSquare,
        },
        {
          label: "Reports",
          href: "/reports",
          icon: FileText,
        },
        {
          label: "Activity",
          href: "/activity",
          icon: History,
        },
      ],
    },
    {
      title: "Configuration",
      items: [
        {
          label: "Integrations",
          href: "/integrations",
          icon: Plug,
        },
        {
          label: "Workspace Settings",
          href: "/settings/workspace",
          icon: Users,
        },
        {
          label: "Project Settings",
          href: "/settings/project",
          icon: Building2,
        },
      ],
    },
  ];

  function isItemActive(item: NavItem): boolean {
    if (item.matchExact) {
      return location.pathname === item.href;
    }
    if (item.label === "Repositories") {
      return location.pathname.includes("/repositories");
    }
    if (item.label === "Architecture") {
      return location.pathname.includes("/architecture");
    }
    if (item.label === "Findings") {
      return location.pathname.includes("/findings") || location.pathname.includes("/risks");
    }
    if (item.label === "Architecture Lab") {
      return location.pathname.includes("/lab");
    }
    if (item.label === "Explorer") {
      return location.pathname.includes("/explorer");
    }
    if (item.label === "Chat") {
      return location.pathname.includes("/chat") || location.pathname.includes("/ai-assistant");
    }
    if (item.label === "Reports") {
      return location.pathname.includes("/reports");
    }
    if (item.label === "Activity") {
      return (
        location.pathname.includes("/activity") ||
        location.pathname.includes("/history") ||
        location.pathname.includes("/memory")
      );
    }
    if (item.label === "Integrations") {
      return location.pathname.includes("/integrations");
    }
    if (item.label === "Workspace Settings") {
      return location.pathname.includes("/settings/workspace");
    }
    if (item.label === "Project Settings") {
      return location.pathname.includes("/settings/project");
    }
    return location.pathname.startsWith(item.href);
  }

  return (
    <TooltipProvider delay={200}>
      {/* Mobile Backdrop (solid scrim, no decorative blur) */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 dark:bg-black/65 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Aside */}
      <aside
        className={`fixed z-50 flex h-screen shrink-0 flex-col border-r border-[var(--cd-border)] bg-[var(--cd-sidebar)] transition-[width,transform] duration-180 ease-out md:sticky md:top-0 ${
          isMobileOpen ? "translate-x-0 w-[248px]" : "-translate-x-full md:translate-x-0"
        } ${isCollapsed ? "md:w-[60px]" : "md:w-[240px]"}`}
        aria-label="Application Navigation"
      >
        {/* Header: Logo & Collapse Button */}
        <div
          className={`flex h-[52px] shrink-0 items-center border-b border-[var(--cd-border-soft)] ${
            isCollapsed ? "justify-center px-2" : "justify-between px-3"
          }`}
        >
          <Link
            to="/dashboard"
            onClick={onClose}
            className="flex items-center overflow-hidden rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
          >
            <Logo collapsed={isCollapsed} />
          </Link>

          {/* Desktop collapse toggle */}
          {!isCollapsed && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleCollapse}
              className="hidden md:inline-flex text-[var(--cd-ink-soft)]"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}

          {/* Mobile close button */}
          <Button
            ref={mobileCloseRef}
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="inline-flex md:hidden text-[var(--cd-ink-soft)]"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Expand button when collapsed (desktop) */}
        {isCollapsed && (
          <div className="hidden justify-center pt-2 md:flex">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggleCollapse}
                    aria-label="Expand sidebar"
                    className="text-[var(--cd-ink-soft)]"
                  />
                }
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Workspace / Organization Switcher */}
        <div ref={orgMenuRef} className="relative mx-2 my-2">
          {isCollapsed ? (
            <div className="flex justify-center py-0.5">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={toggleCollapse}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--cd-border)] bg-[var(--cd-surface)] text-[12px] font-semibold text-[var(--cd-ink)] transition-colors hover:border-[var(--cd-border-strong)] hover:bg-[var(--cd-sunken)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
                      aria-label="Select organization"
                    />
                  }
                >
                  {(activeProject?.name || "O").charAt(0).toUpperCase()}
                </TooltipTrigger>
                <TooltipContent side="right">
                  {activeProject?.name ?? "Select organization"}
                </TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <div>
              <button
                ref={orgTriggerRef}
                type="button"
                onClick={() => setIsProjectMenuOpen((v) => !v)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" && !isProjectMenuOpen) {
                    e.preventDefault();
                    setIsProjectMenuOpen(true);
                    requestAnimationFrame(() => optionRefs.current[0]?.focus());
                  }
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-[6px] border border-[var(--cd-border)] bg-[var(--cd-surface)] px-2.5 py-1.5 text-left transition-colors hover:border-[var(--cd-border-strong)] hover:bg-[var(--cd-sunken)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
                aria-expanded={isProjectMenuOpen}
                aria-haspopup="listbox"
                aria-label="Select organization"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border border-[var(--cd-border)] bg-[var(--cd-sunken)] text-[11px] font-semibold text-[var(--cd-ink)]">
                    {(activeProject?.name || "O").charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate text-[13px] font-medium text-[var(--cd-ink)]">
                    {activeProject?.name ?? "Select organization"}
                  </span>
                </div>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 text-[var(--cd-ink-faint)] transition-transform duration-150 ${
                    isProjectMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Workspace dropdown menu */}
              {isProjectMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Organizations"
                  className="absolute left-0 top-full z-40 mt-1 w-full rounded-[8px] border border-[var(--cd-border)] bg-[var(--cd-surface-elevated)] p-1 shadow-[var(--cd-shadow-md)] animate-in fade-in-0 duration-100"
                >
                  <div className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--cd-ink-faint)]">
                    Organizations
                  </div>
                  {orgsLoading ? (
                    <div className="px-2 py-1.5 text-[12px] text-[var(--cd-ink-faint)]">
                      Loading...
                    </div>
                  ) : organizations.length === 0 ? (
                    <div className="px-2 py-1.5 text-[12px] text-[var(--cd-ink-faint)]">
                      No organizations yet.
                    </div>
                  ) : (
                    <div className="max-h-48 space-y-0.5 overflow-y-auto">
                      {organizations.map((org, idx) => {
                        const isSelected = String(org.id) === String(activeProject?.id);
                        return (
                          <button
                            key={org.id}
                            ref={(el) => {
                              optionRefs.current[idx] = el;
                            }}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onKeyDown={(e) => handleOrgKeyDown(e, idx)}
                            onClick={() => {
                              setActiveProject(org);
                              setIsProjectMenuOpen(false);
                              orgTriggerRef.current?.focus();
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-[6px] px-2 py-1.5 text-left text-[12px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)] ${
                              isSelected
                                ? "bg-[var(--cd-accent-soft)] font-medium text-[var(--cd-accent)]"
                                : "text-[var(--cd-ink)] hover:bg-[var(--cd-sunken)]"
                            }`}
                          >
                            <span className="truncate">{org.name}</span>
                            {isSelected && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-[var(--cd-accent)]"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="mt-1 border-t border-[var(--cd-border-soft)] pt-1">
                    <button
                      type="button"
                      onClick={handleOpenCreateOrganization}
                      className="flex w-full cursor-pointer items-center gap-1.5 rounded-[6px] px-2 py-1.5 text-left text-[12px] font-medium text-[var(--cd-accent)] transition-colors hover:bg-[var(--cd-accent-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Create Organization</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation Sections */}
        <nav
          aria-label="Primary sections"
          className="flex-1 space-y-4 overflow-y-auto px-2 py-1"
        >
          {sections.map((section) => (
            <div key={section.title}>
              {!isCollapsed && (
                <div className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--cd-ink-faint)] select-none">
                  {section.title}
                </div>
              )}

              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isItemActive(item);
                  const Icon = item.icon;

                  const linkEl = (
                    <Link
                      to={item.href}
                      onClick={onClose}
                      aria-label={isCollapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center rounded-[6px] text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)] ${
                        isCollapsed
                          ? "mx-auto h-8 w-8 justify-center"
                          : "gap-2.5 px-2.5 py-1.5"
                      } ${
                        active
                          ? "bg-[var(--cd-accent-soft)] font-medium text-[var(--cd-accent)]"
                          : "text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)] hover:text-[var(--cd-ink)]"
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[var(--cd-accent)]" : "text-[var(--cd-ink-faint)]"
                        }`}
                      />

                      {!isCollapsed && (
                        <>
                          <span className="truncate">{item.label}</span>

                          {item.count !== undefined && (
                            <span
                              data-tabular="true"
                              className={`ml-auto rounded-[4px] px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none ${
                                item.badgeVariant === "risk"
                                  ? "bg-[var(--cd-risk-bg)] text-[var(--cd-risk)]"
                                  : "bg-[var(--cd-sunken)] text-[var(--cd-ink-faint)]"
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  );

                  if (isCollapsed) {
                    return (
                      <Tooltip key={item.label}>
                        <TooltipTrigger render={linkEl} />
                        <TooltipContent side="right">
                          <div className="flex items-center gap-1.5">
                            <span>{item.label}</span>
                            {item.count !== undefined && (
                              <span
                                data-tabular="true"
                                className="rounded-[4px] bg-[var(--cd-surface)]/15 px-1 font-mono text-[11px]"
                              >
                                {item.count}
                              </span>
                            )}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    );
                  }

                  return <div key={item.label}>{linkEl}</div>;
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: Analysis Usage & User Account */}
        <div className="mt-auto shrink-0 border-t border-[var(--cd-border-soft)] p-2">
          {!isCollapsed && analyzedCount > 0 && (
            <div className="mb-2 flex items-center justify-between rounded-[6px] border border-[var(--cd-border-soft)] bg-[var(--cd-sunken)] px-2.5 py-1.5 text-[11px] text-[var(--cd-ink-soft)]">
              <span className="font-medium">Analyzed Repositories</span>
              <span
                data-tabular="true"
                className="font-mono text-[11px] font-semibold text-[var(--cd-ink)]"
              >
                {analyzedCount}
              </span>
            </div>
          )}

          <div
            className={`flex items-center rounded-[6px] p-1.5 text-left ${
              isCollapsed ? "justify-center" : "gap-2.5"
            }`}
          >
            <Avatar className="h-7 w-7 shrink-0">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
              <AvatarFallback delay={0}>{initials}</AvatarFallback>
            </Avatar>

            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-medium leading-tight text-[var(--cd-ink)]">
                  {displayName}
                </div>
                {userEmail && (
                  <div className="truncate text-[11px] leading-tight text-[var(--cd-ink-faint)]">
                    {userEmail}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>

      {!actionContext && (
        <CreateOrganizationModal
          isOpen={fallbackCreateOrgOpen}
          onClose={() => setFallbackCreateOrgOpen(false)}
        />
      )}
    </TooltipProvider>
  );
}
