import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import { AppLayout } from "@/components/common/AppLayout";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { RouteErrorBoundary } from "@/components/common/RouteErrorBoundary";

import { DashboardLayout } from "@/components/layouts/DashboardLayout";
import {
  LegacyRepoAnalysisRedirect,
  LegacyArchitectureRedirect,
  ExplorerRedirect,
} from "@/routes/redirects";

// Lazy-loaded feature pages for intelligent route-level code splitting
const LandingPage = lazy(() =>
  import("@/pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const AuthCallbackPage = lazy(() =>
  import("@/features/auth/pages/AuthCallbackPage")
);

const DashboardHome = lazy(() =>
  import("@/pages/DashboardHome").then((m) => ({ default: m.DashboardHome }))
);
const RepositoriesPage = lazy(() =>
  import("@/pages/RepositoriesPage").then((m) => ({ default: m.RepositoriesPage }))
);
const AnalysisPage = lazy(() =>
  import("@/pages/AnalysisPage").then((m) => ({ default: m.AnalysisPage }))
);
const ArchitecturePage = lazy(() =>
  import("@/pages/ArchitecturePage").then((m) => ({ default: m.ArchitecturePage }))
);
const FindingsPage = lazy(() =>
  import("@/pages/FindingsPage").then((m) => ({ default: m.FindingsPage }))
);
const ArchitectureLabPage = lazy(() =>
  import("@/pages/ArchitectureLabPage").then((m) => ({ default: m.ArchitectureLabPage }))
);
const AIAssistantPage = lazy(() =>
  import("@/pages/AIAssistantPage").then((m) => ({ default: m.AIAssistantPage }))
);
const ReportsPage = lazy(() =>
  import("@/pages/ReportsPage").then((m) => ({ default: m.ReportsPage }))
);
const ActivityPage = lazy(() =>
  import("@/pages/ActivityPage").then((m) => ({ default: m.ActivityPage }))
);
const IntegrationsPage = lazy(() =>
  import("@/pages/IntegrationsPage").then((m) => ({ default: m.IntegrationsPage }))
);
const WorkspaceSettingsPage = lazy(() =>
  import("@/pages/WorkspaceSettingsPage").then((m) => ({ default: m.WorkspaceSettingsPage }))
);
const ProjectSettingsPage = lazy(() =>
  import("@/pages/ProjectSettingsPage").then((m) => ({ default: m.ProjectSettingsPage }))
);

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      // Surface 15: Public / Auth / Onboarding
      {
        path: "/",
        element: <LandingPage />,
      },
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/auth/callback",
        element: <AuthCallbackPage />,
      },

      // Authenticated Surfaces (DashboardLayout)
      {
        element: (
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        ),
        children: [
          // Surface 1: Dashboard Portfolio Overview
          {
            path: "/dashboard",
            element: <DashboardHome />,
          },

          // Surface 2: Repositories Inventory
          {
            path: "/repositories",
            element: <RepositoriesPage />,
          },

          // Surface 3: Repository Overview
          {
            path: "/repositories/:id",
            element: <AnalysisPage />,
          },

          // Surface 4: Architecture Map
          {
            path: "/architecture",
            element: <ArchitecturePage />,
          },

          // Surface 5: Architectural Findings
          {
            path: "/findings",
            element: <FindingsPage />,
          },

          // Surface 6: Finding Detail View
          {
            path: "/findings/:id",
            element: <FindingsPage />,
          },

          // Surface 7: Architecture Lab (Core Experimentation Workspace)
          {
            path: "/lab",
            element: <ArchitectureLabPage />,
          },

          // Surface 8: Codebase Explorer (Redirects to Code Studio preserving context)
          {
            path: "/explorer",
            element: <ExplorerRedirect />,
          },

          // Surface 9: Architecture Chat
          {
            path: "/chat",
            element: <AIAssistantPage />,
          },

          // Surface 10: Reports
          {
            path: "/reports",
            element: <ReportsPage />,
          },

          // Surface 11: Activity & Decisions
          {
            path: "/activity",
            element: <ActivityPage />,
          },

          // Surface 12: Integrations
          {
            path: "/integrations",
            element: <IntegrationsPage />,
          },

          // Surface 13: Workspace Settings
          {
            path: "/settings/workspace",
            element: <WorkspaceSettingsPage />,
          },

          // Surface 14: Project Settings
          {
            path: "/settings/project",
            element: <ProjectSettingsPage />,
          },

          // -------------------------------------------------------------------
          // Backward Compatibility & Deprecation Redirects
          // -------------------------------------------------------------------
          {
            path: "/settings",
            element: <Navigate to="/settings/workspace" replace />,
          },
          {
            path: "/risks",
            element: <Navigate to="/findings" replace />,
          },
          {
            path: "/recommendations",
            element: <Navigate to="/findings" replace />,
          },
          {
            path: "/memory",
            element: <Navigate to="/activity?tab=memory" replace />,
          },
          {
            path: "/history",
            element: <Navigate to="/activity?tab=timeline" replace />,
          },
          {
            path: "/ai-assistant",
            element: <Navigate to="/chat" replace />,
          },
          {
            path: "/analysis",
            element: <Navigate to="/repositories" replace />,
          },
          {
            path: "/organizations",
            element: <Navigate to="/repositories" replace />,
          },

          // Legacy /dashboard/* prefixes
          {
            path: "/dashboard/risks",
            element: <Navigate to="/findings" replace />,
          },
          {
            path: "/dashboard/recommendations",
            element: <Navigate to="/findings" replace />,
          },
          {
            path: "/dashboard/memory",
            element: <Navigate to="/activity?tab=memory" replace />,
          },
          {
            path: "/dashboard/history",
            element: <Navigate to="/activity?tab=timeline" replace />,
          },
          {
            path: "/dashboard/chat",
            element: <Navigate to="/chat" replace />,
          },
          {
            path: "/dashboard/ai-assistant",
            element: <Navigate to="/chat" replace />,
          },
          {
            path: "/dashboard/reports",
            element: <Navigate to="/reports" replace />,
          },
          {
            path: "/dashboard/settings",
            element: <Navigate to="/settings/workspace" replace />,
          },
          {
            path: "/dashboard/organizations",
            element: <Navigate to="/repositories" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId",
            element: <Navigate to="/repositories" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/repositories",
            element: <Navigate to="/repositories" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/repositories/:repoId/analysis",
            element: <LegacyRepoAnalysisRedirect />,
          },
          {
            path: "/dashboard/organizations/:orgId/repositories/:repoId/architecture",
            element: <LegacyArchitectureRedirect />,
          },
          {
            path: "/dashboard/organizations/:orgId/repositories/:repoId/memory",
            element: <Navigate to="/activity?tab=memory" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/repositories/:repoId/history",
            element: <Navigate to="/activity?tab=timeline" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/memory",
            element: <Navigate to="/activity?tab=memory" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/history",
            element: <Navigate to="/activity?tab=timeline" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/chat",
            element: <Navigate to="/chat" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/ai-assistant",
            element: <Navigate to="/chat" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/risks",
            element: <Navigate to="/findings" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/reports",
            element: <Navigate to="/reports" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/recommendations",
            element: <Navigate to="/findings" replace />,
          },
          {
            path: "/dashboard/organizations/:orgId/settings",
            element: <Navigate to="/settings/project" replace />,
          },
        ],
      },
    ],
  },
]);