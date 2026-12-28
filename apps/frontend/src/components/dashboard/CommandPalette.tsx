import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import {
  Search,
  LayoutGrid,
  Building2,
  GitBranch,
  Network,
  AlertTriangle,
  FlaskConical,
  Code2,
  Plug,
  Users,
  MessageSquare,
  History,
  FileText,
  Plus,
  Sun,
  Moon,
  ArrowRight,
  Command,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProject } from "@/context/ProjectContext";
import { useDashboardActionContext } from "@/context/DashboardActionContext";

interface CommandItem {
  id: string;
  category: "Workspace" | "Architecture" | "Engineering" | "Actions" | "Organizations";
  label: string;
  description?: string;
  icon: typeof Search;
  shortcut?: string;
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { resolvedTheme, setTheme } = useTheme();
  const { organizations, setActiveProject } = useProject();
  const { openRepositoryImport, openCreateOrganization } = useDashboardActionContext();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Clear query when closing
  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const isDark = resolvedTheme === "dark";

  const items: CommandItem[] = useMemo(() => {
    const list: CommandItem[] = [
      // Actions
      {
        id: "action-create-organization",
        category: "Actions",
        label: "Create Organization",
        description: "Create a new organization workspace",
        icon: Building2,
        action: () => {
          onClose();
          openCreateOrganization();
        },
      },
      {
        id: "action-import-repo",
        category: "Actions",
        label: "Import GitHub repository",
        description: "Connect a repository from GitHub to analyze",
        icon: Plus,
        shortcut: "I",
        action: () => {
          onClose();
          openRepositoryImport();
        },
      },
      {
        id: "action-toggle-theme",
        category: "Actions",
        label: `Switch to ${isDark ? "light" : "dark"} mode`,
        description: "Toggle interface appearance",
        icon: isDark ? Sun : Moon,
        shortcut: "T",
        action: () => {
          setTheme(isDark ? "light" : "dark");
          onClose();
        },
      },

      // Workspace
      {
        id: "nav-overview",
        category: "Workspace",
        label: "Overview",
        description: "Dashboard health overview & key metrics",
        icon: LayoutGrid,
        action: () => {
          navigate("/dashboard");
          onClose();
        },
      },
      {
        id: "nav-repositories",
        category: "Workspace",
        label: "Repositories",
        description: "View connected repositories and analyses",
        icon: GitBranch,
        action: () => {
          navigate("/repositories");
          onClose();
        },
      },
      {
        id: "nav-organizations",
        category: "Workspace",
        label: "Create Organization",
        description: "Create a new organization workspace",
        icon: Building2,
        action: () => {
          onClose();
          openCreateOrganization();
        },
      },

      // Architecture
      {
        id: "nav-architecture",
        category: "Architecture",
        label: "Architecture Map",
        description: "Explore modules, dependencies & graph topology",
        icon: Network,
        action: () => {
          navigate("/architecture");
          onClose();
        },
      },
      {
        id: "nav-findings",
        category: "Architecture",
        label: "Architectural Findings",
        description: "Inspect circular dependencies, hotspots & coupling",
        icon: AlertTriangle,
        action: () => {
          navigate("/findings");
          onClose();
        },
      },
      {
        id: "nav-lab",
        category: "Architecture",
        label: "Architecture Lab",
        description: "Formulate hypotheses and run controlled experiments",
        icon: FlaskConical,
        action: () => {
          navigate("/lab");
          onClose();
        },
      },

      // Engineering
      {
        id: "nav-explorer",
        category: "Engineering",
        label: "Codebase Explorer",
        description: "Inspect file trees, symbols and component couplings",
        icon: Code2,
        action: () => {
          navigate("/explorer");
          onClose();
        },
      },
      {
        id: "nav-chat",
        category: "Engineering",
        label: "Architecture Chat",
        description: "Query codebase architecture with grounded AI assistant",
        icon: MessageSquare,
        action: () => {
          navigate("/chat");
          onClose();
        },
      },
      {
        id: "nav-activity",
        category: "Engineering",
        label: "Activity & Decisions",
        description: "View timeline of changes, ADRs, and decision records",
        icon: History,
        action: () => {
          navigate("/activity");
          onClose();
        },
      },
      {
        id: "nav-reports",
        category: "Engineering",
        label: "Reports",
        description: "Export executive summaries and compliance reports",
        icon: FileText,
        action: () => {
          navigate("/reports");
          onClose();
        },
      },
      {
        id: "nav-integrations",
        category: "Engineering",
        label: "Integrations",
        description: "Telemetry, cloud pricing snapshots, and repo connectors",
        icon: Plug,
        action: () => {
          navigate("/integrations");
          onClose();
        },
      },
      {
        id: "nav-settings-workspace",
        category: "Engineering",
        label: "Workspace Settings",
        description: "Configure workspace members, roles, and policies",
        icon: Users,
        action: () => {
          navigate("/settings/workspace");
          onClose();
        },
      },
      {
        id: "nav-settings-project",
        category: "Engineering",
        label: "Project Settings",
        description: "Configure quality gates, CI/CD, and pricing catalogs",
        icon: Building2,
        action: () => {
          navigate("/settings/project");
          onClose();
        },
      },
    ];

    if (organizations && organizations.length > 0) {
      organizations.forEach((org) => {
        list.push({
          id: `switch-org-${org.id}`,
          category: "Organizations",
          label: `Switch to ${org.name}`,
          description: org.description ?? "Organization workspace",
          icon: Building2,
          action: () => {
            setActiveProject(org);
            onClose();
          },
        });
      });
    }

    return list;
  }, [
    organizations,
    navigate,
    onClose,
    openCreateOrganization,
    openRepositoryImport,
    setActiveProject,
    setTheme,
    isDark,
  ]);

  const filteredItems = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.toLowerCase();
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q)) ||
        item.category.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keep highlighted option visible when navigating via keyboard
  useEffect(() => {
    itemRefs.current[selectedIndex]?.scrollIntoView?.({ block: "nearest" });
  }, [selectedIndex]);

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + Math.max(1, filteredItems.length)) % Math.max(1, filteredItems.length),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      filteredItems[selectedIndex]?.action();
    }
  }

  const activeOptionId = filteredItems[selectedIndex]
    ? `cmd-option-${filteredItems[selectedIndex].id}`
    : undefined;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        size="lg"
        showCloseButton={false}
        initialFocus={inputRef}
        className="top-[18%] -translate-y-0 sm:max-w-xl p-0"
      >
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search pages, organizations, or quick actions. Use arrow keys to navigate and Enter to run.
        </DialogDescription>

        {/* Search header */}
        <div className="flex items-center gap-2.5 border-b border-[var(--cd-border-soft)] px-4 py-3">
          <Search
            className="h-4 w-4 shrink-0 text-[var(--cd-ink-faint)]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={true}
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Type a command, jump to a page, or switch workspace..."
            className="w-full bg-transparent text-[13px] text-[var(--cd-ink)] placeholder:text-[var(--cd-ink-faint)] outline-none"
          />
          <kbd className="hidden shrink-0 rounded-[4px] border border-[var(--cd-border)] bg-[var(--cd-sunken)] px-1.5 py-0.5 font-mono text-[11px] leading-none text-[var(--cd-ink-faint)] sm:inline-flex">
            ESC
          </kbd>
        </div>

        {/* Command list */}
        <div
          id="command-palette-listbox"
          role="listbox"
          aria-label="Commands"
          className="max-h-[340px] overflow-y-auto p-1.5"
        >
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[var(--cd-ink-faint)]">
              No matching commands or pages found.
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  id={`cmd-option-${item.id}`}
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2.5 py-2 text-left transition-colors ${
                    isSelected
                      ? "bg-[var(--cd-accent-soft)] text-[var(--cd-ink)]"
                      : "text-[var(--cd-ink)] hover:bg-[var(--cd-sunken)]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] ${
                        isSelected
                          ? "bg-[var(--cd-accent-solid)] text-[var(--cd-accent-foreground)]"
                          : "bg-[var(--cd-sunken)] text-[var(--cd-ink-soft)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium leading-tight">
                        {item.label}
                      </div>
                      {item.description && (
                        <div className="mt-0.5 truncate text-[12px] text-[var(--cd-ink-soft)]">
                          {item.description}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="ml-2 flex shrink-0 items-center gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--cd-ink-faint)]">
                      {item.category}
                    </span>
                    {isSelected && (
                      <ArrowRight
                        className="h-3.5 w-3.5 text-[var(--cd-accent)]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center justify-between border-t border-[var(--cd-border-soft)] bg-[var(--cd-sidebar)] px-4 py-2 text-[11px] text-[var(--cd-ink-faint)]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="mr-1 rounded-[4px] border border-[var(--cd-border)] bg-[var(--cd-sunken)] px-1 py-0.5 font-mono">
                ↑
              </kbd>
              <kbd className="mr-1 rounded-[4px] border border-[var(--cd-border)] bg-[var(--cd-sunken)] px-1 py-0.5 font-mono">
                ↓
              </kbd>
              navigate
            </span>
            <span>
              <kbd className="mr-1 rounded-[4px] border border-[var(--cd-border)] bg-[var(--cd-sunken)] px-1 py-0.5 font-mono">
                ↵
              </kbd>
              select
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px]">
            <Command className="h-3 w-3" aria-hidden="true" />
            <span>K</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
