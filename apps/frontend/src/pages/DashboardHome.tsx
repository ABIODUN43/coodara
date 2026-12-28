import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useProject } from "@/context/ProjectContext";
import { useDashboardActionContext } from "@/context/DashboardActionContext";
import { useDashboardOverviewContext } from "@/context/DashboardOverviewContext";
import { PageContainer } from "@/components/common/PageContainer";
import { ArchitectureWorkspace } from "@/components/dashboard/ArchitectureWorkspace";
import { WorkspaceOverviewSections } from "@/components/dashboard/WorkspaceOverviewSections";
import { EmptyOverviewState } from "@/components/dashboard/EmptyOverviewState";
import { EmptyOrganizationState } from "@/components/dashboard/EmptyOrganizationState";
import { ErrorBanner } from "@/components/ui/error-banner";
import { Skeleton } from "@/components/ui/skeleton";

const ArchitectureIntelligenceModal = lazy(() =>
  import("@/components/architecture/ArchitectureIntelligenceModal").then((m) => ({
    default: m.ArchitectureIntelligenceModal,
  })),
);

export function DashboardHome() {
  const { activeProject, loading: orgsLoading } = useProject();
  const dashboardData = useDashboardOverviewContext();
  const { openRepositoryImport } = useDashboardActionContext();
  const navigate = useNavigate();
  const [selectedRepoId, setSelectedRepoId] = useState<number | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  useEffect(() => {
    setSelectedRepoId(null);
  }, [activeProject?.id]);

  // Refresh on return to the overview after an import or analysis.
  useEffect(() => {
    if (
      activeProject?.id &&
      dashboardData.rawOverview?.organization_id === activeProject.id
    ) {
      void dashboardData.refreshOverview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.id]);

  const overview = dashboardData.rawOverview?.organization_id === activeProject?.id
    ? dashboardData.rawOverview : null;
  const activeRepo = useMemo(() => {
    if (!overview) return null;
    return overview.repos.find((repo) => repo.id === selectedRepoId) ??
      overview.repos.find((repo) => repo.id === dashboardData.mostAtRiskRepo?.repoId) ??
      overview.repos[0] ?? null;
  }, [overview, selectedRepoId, dashboardData.mostAtRiskRepo?.repoId]);

  if (orgsLoading || (activeProject && dashboardData.loading && !overview)) {
    return <PageContainer variant="wide"><div role="status" aria-label="Loading workspace overview" className="space-y-4"><Skeleton className="h-8 w-56" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((n) => <Skeleton key={n} className="h-28" />)}</div><Skeleton className="h-48" /></div></PageContainer>;
  }

  if (!activeProject) {
    return <PageContainer variant="wide"><EmptyOrganizationState message="No organization selected. Create or select an organization to get started." /></PageContainer>;
  }

  if (!overview) {
    return (
      <PageContainer variant="wide">
        <ErrorBanner title="Workspace overview unavailable"
          message={dashboardData.error || "The workspace overview could not be loaded."}
          onRetry={() => void dashboardData.refreshOverview()} />
      </PageContainer>
    );
  }

  return (
    <PageContainer variant="wide">
      {dashboardData.error && <ErrorBanner className="mb-4" title="Overview refresh failed"
        message="Showing the last available workspace snapshot." onRetry={() => void dashboardData.refreshOverview()} />}
      <WorkspaceOverviewSections overview={overview} organizationName={activeProject.name}
        selectedRepo={activeRepo} onSelectRepo={(repo) => setSelectedRepoId(repo.id)}
        onImport={openRepositoryImport} onAbout={() => setIsCategoryModalOpen(true)}
        onRefresh={() => void dashboardData.refreshOverview()} />

      {overview.repos.length === 0 ? (
        <EmptyOverviewState onOpenImport={openRepositoryImport} organizationName={activeProject.name} />
      ) : activeRepo && (
        <section id="architecture-map" className="mt-6 scroll-mt-4">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-[var(--cd-ink)]">Architecture map</h2>
            <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Explore dependencies for the selected repository.</p>
          </div>
          <ArchitectureWorkspace organizationId={activeProject.id} activeRepo={activeRepo}
            repos={overview.repos} onSelectRepo={(repo) => setSelectedRepoId(repo.id)}
            onAnalyze={() => navigate("/repositories/" + activeRepo.id)} />
        </section>
      )}

      {isCategoryModalOpen && (
        <Suspense fallback={null}>
          <ArchitectureIntelligenceModal isOpen={isCategoryModalOpen}
            onClose={() => setIsCategoryModalOpen(false)}
            onNavigateToStudio={() => {
              setIsCategoryModalOpen(false);
              navigate(activeRepo ? "/architecture?repoId=" + activeRepo.id + "&tab=studio" : "/architecture");
            }} />
        </Suspense>
      )}
    </PageContainer>
  );
}
