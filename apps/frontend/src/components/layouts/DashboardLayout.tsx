import { useState, Suspense } from "react";
import { Outlet } from "react-router-dom";

import { Sidebar } from "../dashboard/Sidebar";
import { TopNavbar } from "../dashboard/TopNavbar";
import { CreateOrganizationModal } from "../dashboard/CreateOrganizationModal";
import { RepositoryImportModal } from "../dashboard/RepositoryImportModal";
import { RouteLoadingFallback } from "@/components/common/RouteLoadingFallback";

import { ProjectProvider } from "@/context/ProjectContext";
import { DashboardActionProvider } from "@/context/DashboardActionContext";
import { DashboardOverviewProvider } from "@/context/DashboardOverviewContext";

export function DashboardLayout() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("coodara_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("coodara_sidebar_collapsed", String(next));
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return next;
    });
  };

  return (
    <ProjectProvider>
      <DashboardActionProvider>
        <DashboardOverviewProvider>
          <div className="flex min-h-screen bg-[var(--cd-bg)] text-[var(--cd-ink)] font-sans antialiased selection:bg-[var(--cd-accent-soft)] selection:text-[var(--cd-accent)]">
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-[6px] focus:border focus:border-[var(--cd-accent)] focus:bg-[var(--cd-surface-elevated)] focus:px-3 focus:py-1.5 focus:text-[12px] focus:font-medium focus:text-[var(--cd-ink)] focus:shadow-[var(--cd-shadow-md)] focus:outline-none"
            >
              Skip to main content
            </a>

            <Sidebar
              isMobileOpen={isMobileSidebarOpen}
              onClose={() => setIsMobileSidebarOpen(false)}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={toggleSidebarCollapse}
            />

            <div className="flex min-w-0 flex-1 flex-col bg-[var(--cd-bg)]">
              <TopNavbar onOpenSidebar={() => setIsMobileSidebarOpen(true)} />

              <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
                <Suspense fallback={<RouteLoadingFallback />}>
                  <Outlet />
                </Suspense>
              </main>
            </div>

            <CreateOrganizationModal />
            <RepositoryImportModal />
          </div>
        </DashboardOverviewProvider>
      </DashboardActionProvider>
    </ProjectProvider>
  );
}
