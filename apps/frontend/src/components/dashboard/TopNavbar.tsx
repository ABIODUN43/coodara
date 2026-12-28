import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  Search,
  HelpCircle,
  Bell,
  Plus,
  LogOut,
  Settings,
  ArrowLeft,
  Check,
  Building2,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardActionContext } from "@/context/DashboardActionContext";
import { useProject } from "@/context/ProjectContext";
import { useDashboardOverview } from "@/hooks/useDashboardOverview";
import { ThemeToggle } from "./ThemeToggle";
import { CommandPalette } from "./CommandPalette";

interface Notification {
  id: string;
  title: string;
  detail: string;
  time: string;
  tag: "good" | "warn" | "risk";
  read: boolean;
}

const tagColor: Record<Notification["tag"], string> = {
  good: "var(--cd-good)",
  warn: "var(--cd-warn)",
  risk: "var(--cd-risk)",
};

interface TopNavbarProps {
  onOpenSidebar: () => void;
}

function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

export function TopNavbar({ onOpenSidebar }: TopNavbarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { activeProject } = useProject();
  const dashboardData = useDashboardOverview();
  const { action, openRepositoryImport } = useDashboardActionContext();

  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<Notification | null>(null);
  const [isCommandOpen, setIsCommandOpen] = useState(false);

  // Global Cmd+K / Ctrl+K shortcut to open or toggle CommandPalette
  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch {
      navigate("/login");
    }
  };

  const notifications: Notification[] = (dashboardData.allIssues || []).slice(0, 6).map((item, idx) => ({
    id: `notif-${item.issue.id || idx}`,
    title: item.issue.title || "Architectural Risk Detected",
    detail: `${item.repoName}: ${item.issue.description}`,
    time: "Live telemetry",
    tag: (item.issue.severity === "critical" ? "risk" : "warn") as Notification["tag"],
    read: readIds.has(`notif-${item.issue.id || idx}`),
  }));

  const hasUnread = notifications.some((n) => !n.read);

  function openNotification(notification: Notification) {
    setSelectedNotif(notification);
    setReadIds((prev) => new Set([...prev, notification.id]));
  }

  function markAllRead() {
    setReadIds(new Set(notifications.map((n) => n.id)));
  }

  function handleNotifOpenChange(open: boolean) {
    setIsNotifOpen(open);
    if (!open) {
      setSelectedNotif(null);
    }
  }

  const displayName = user?.username || user?.email?.split("@")[0] || "Account";
  const initials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "AC";
  const avatarUrl = user?.avatar_url || undefined;

  // Dynamic context breadcrumb calculation
  const path = location.pathname;
  let currentSection = "Dashboard";
  if (path.startsWith("/lab")) currentSection = "Architecture Lab";
  else if (
    path.startsWith("/findings") ||
    path.startsWith("/risks") ||
    path.startsWith("/recommendations")
  )
    currentSection = "Findings";
  else if (path.startsWith("/repositories")) currentSection = "Repositories";
  else if (path.startsWith("/architecture")) currentSection = "Architecture Map";
  else if (path.startsWith("/explorer")) currentSection = "Codebase Explorer";
  else if (path.startsWith("/chat") || path.startsWith("/ai-assistant"))
    currentSection = "Architecture Chat";
  else if (
    path.startsWith("/activity") ||
    path.startsWith("/history") ||
    path.startsWith("/memory")
  )
    currentSection = "Activity & Decisions";
  else if (path.startsWith("/reports")) currentSection = "Reports";
  else if (path.startsWith("/integrations")) currentSection = "Integrations";
  else if (path.startsWith("/settings/workspace")) currentSection = "Workspace Settings";
  else if (path.startsWith("/settings/project")) currentSection = "Project Settings";
  else if (path.startsWith("/settings")) currentSection = "Settings";
  else if (path === "/dashboard") currentSection = "Overview";

  const ActionIcon = action?.icon ?? Plus;
  const shortcutLabel = isApplePlatform() ? "⌘K" : "Ctrl K";

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[var(--cd-border)] bg-[var(--cd-surface)] px-3 sm:px-4">
        {/* Left: Mobile trigger & Context Breadcrumb */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenSidebar}
            className="h-8 w-8 md:hidden text-[var(--cd-ink-soft)]"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </Button>

          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-[12px] text-[var(--cd-ink-soft)]"
          >
            {activeProject ? (
              <Link
                to="/repositories"
                className="flex max-w-[120px] items-center gap-1.5 truncate rounded-[4px] font-medium text-[var(--cd-ink)] transition-colors hover:text-[var(--cd-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)] sm:max-w-[180px]"
              >
                <Building2
                  className="h-3.5 w-3.5 shrink-0 text-[var(--cd-ink-faint)]"
                  aria-hidden="true"
                />
                <span className="truncate">{activeProject.name}</span>
              </Link>
            ) : (
              <span className="font-medium text-[var(--cd-ink)]">Coodara</span>
            )}
            <ChevronRight
              className="h-3.5 w-3.5 shrink-0 text-[var(--cd-ink-faint)]"
              aria-hidden="true"
            />
            <span className="truncate font-medium text-[var(--cd-ink-soft)] select-none">
              {currentSection}
            </span>
          </nav>
        </div>

        {/* Center: Global Command Search Trigger */}
        <div className="mx-2 hidden max-w-[360px] flex-1 sm:block lg:mx-4">
          <button
            type="button"
            onClick={() => setIsCommandOpen(true)}
            className="group flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] border border-[var(--cd-border)] bg-[var(--cd-sunken)] px-2.5 text-left text-[12px] text-[var(--cd-ink-faint)] transition-colors hover:border-[var(--cd-border-strong)] hover:bg-[var(--cd-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
            aria-label="Search or run command"
            aria-keyshortcuts="Control+K Meta+K"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Search
                className="h-3.5 w-3.5 shrink-0 text-[var(--cd-ink-faint)] transition-colors group-hover:text-[var(--cd-ink-soft)]"
                aria-hidden="true"
              />
              <span className="truncate transition-colors group-hover:text-[var(--cd-ink-soft)]">
                Search repositories, findings, or commands...
              </span>
            </div>
            <kbd className="shrink-0 rounded-[4px] border border-[var(--cd-border)] bg-[var(--cd-surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none text-[var(--cd-ink-faint)]">
              {shortcutLabel}
            </kbd>
          </button>
        </div>

        {/* Right: Utility Controls & User Actions */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Mobile search button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsCommandOpen(true)}
            className="h-8 w-8 sm:hidden text-[var(--cd-ink-soft)]"
            aria-label="Open search"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </Button>

          {/* Documentation link */}
          <a
            href="https://github.com/ABIODUN43/coodara"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--cd-ink-soft)] transition-colors hover:bg-[var(--cd-sunken)] hover:text-[var(--cd-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
            aria-label="Documentation and help"
            title="Documentation & help"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </a>

          {/* Theme toggle */}
          <ThemeToggle />

          {/* Notifications button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsNotifOpen(true)}
            className="relative h-8 w-8 text-[var(--cd-ink-soft)]"
            aria-label={hasUnread ? "Notifications (unread)" : "Notifications"}
            title="Notifications"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {hasUnread && (
              <span
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border border-[var(--cd-surface)] bg-[var(--cd-risk)]"
                aria-hidden="true"
              />
            )}
          </Button>

          {/* Primary Action Button */}
          {action ? (
            <Button
              variant={action.variant === "outline" ? "secondary" : "primary"}
              size="md"
              onClick={action.onClick}
              aria-label={action.label}
              className="px-2.5 md:px-3"
            >
              <ActionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{action.label}</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={openRepositoryImport}
              aria-label="Import repository"
              className="px-2.5 md:px-3"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Import repository</span>
            </Button>
          )}

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account menu"
              className="ml-0.5 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--cd-surface)]"
            >
              <Avatar className="h-7 w-7">
                {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
                <AvatarFallback delay={0}>{initials}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-[224px]">
              <div className="border-b border-[var(--cd-border-soft)] px-2.5 py-2">
                <div className="flex items-center gap-2">
                  <Avatar size="sm" className="h-7 w-7">
                    {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
                    <AvatarFallback delay={0}>{initials}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold leading-tight text-[var(--cd-ink)]">
                      {displayName}
                    </p>
                    {user?.email && (
                      <p className="mt-0.5 truncate text-[11px] leading-tight text-[var(--cd-ink-faint)]">
                        {user.email}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-1">
                <DropdownMenuItem onClick={() => navigate("/settings/workspace")}>
                  <Settings className="h-3.5 w-3.5 text-[var(--cd-ink-faint)]" aria-hidden="true" />
                  <span>Workspace Settings</span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={() =>
                    window.open("https://github.com/ABIODUN43/coodara", "_blank", "noopener,noreferrer")
                  }
                >
                  <ExternalLink
                    className="h-3.5 w-3.5 text-[var(--cd-ink-faint)]"
                    aria-hidden="true"
                  />
                  <span>Coodara GitHub</span>
                </DropdownMenuItem>
              </div>

              <DropdownMenuSeparator />

              <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Notifications Drawer (Base UI accessible dialog/drawer) */}
      <Drawer open={isNotifOpen} onOpenChange={handleNotifOpenChange}>
        <DrawerContent side="right" size="sm">
          <DrawerHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                {selectedNotif && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSelectedNotif(null)}
                    aria-label="Back to notifications"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
                <DrawerTitle className="truncate">
                  {selectedNotif ? "Notification Details" : "Notifications"}
                </DrawerTitle>
              </div>

              {!selectedNotif && notifications.length > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[6px] px-2 py-1 text-[11px] font-medium text-[var(--cd-accent)] transition-colors hover:bg-[var(--cd-accent-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
            <DrawerDescription className="sr-only">
              Recent architectural findings and telemetry alerts for your active organization.
            </DrawerDescription>
          </DrawerHeader>

          <DrawerBody className="space-y-1 p-2">
            {selectedNotif ? (
              <div className="p-2">
                <span
                  className="mb-2 inline-block h-2 w-2 rounded-full"
                  style={{ background: tagColor[selectedNotif.tag] }}
                  aria-hidden="true"
                />
                <h3 className="text-[14px] font-semibold text-[var(--cd-ink)]">
                  {selectedNotif.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--cd-ink-soft)]">
                  {selectedNotif.detail}
                </p>
                <div className="mt-3 font-mono text-[11px] text-[var(--cd-ink-faint)]">
                  {selectedNotif.time}
                </div>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 text-center text-[12px] text-[var(--cd-ink-faint)]">
                No new notifications.
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => openNotification(notification)}
                  className="flex w-full cursor-pointer gap-2.5 rounded-[6px] p-2.5 text-left transition-colors hover:bg-[var(--cd-sunken)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-accent)]"
                >
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{
                      background: notification.read
                        ? "var(--cd-border-strong)"
                        : tagColor[notification.tag],
                    }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-[var(--cd-ink)]">
                      {notification.title}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[12px] text-[var(--cd-ink-soft)]">
                      {notification.detail}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[var(--cd-ink-faint)]">
                      {notification.time}
                    </div>
                  </div>
                </button>
              ))
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {/* Global Command Palette (Cmd+K / Ctrl+K) */}
      <CommandPalette isOpen={isCommandOpen} onClose={() => setIsCommandOpen(false)} />
    </>
  );
}
