import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, Link } from "react-router-dom";

import * as analysesApi from "@/api/analyses";
import * as labApi from "@/api/lab";
import * as architectureApi from "@/api/architecture";
import * as organizationsApi from "@/api/organizations";
import * as overviewApi from "@/api/overview";
import * as repositoriesApi from "@/api/repositories";
import { DashboardActionProvider, useDashboardActionContext } from "@/context/DashboardActionContext";
import { DashboardOverviewProvider } from "@/context/DashboardOverviewContext";
import { ProjectProvider } from "@/context/ProjectContext";
import { AnalysisPage } from "@/pages/AnalysisPage";
import { DashboardHome } from "@/pages/DashboardHome";
import type { OrganizationOverviewResponse } from "@/types/overview";

vi.mock("@/context/AuthContext", async () => {
  const actual = await vi.importActual<typeof import("@/context/AuthContext")>(
    "@/context/AuthContext",
  );
  return {
    ...actual,
    useAuthContext: () => ({
      user: {
        id: 7,
        username: "alice",
        email: "alice@example.com",
        avatar_url: null,
      },
      isAuthenticated: true,
      loading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    }),
  };
});

vi.mock("@/components/architecture/ArchitectureGraph", () => ({
  ArchitectureGraph: () => <div data-testid="architecture-graph">Graph</div>,
  resolveSubsystemInfo: () => ({ name: "Core", color: "#3b82f6" }),
}));

function makeOverview(overrides: Partial<OrganizationOverviewResponse> = {}): OrganizationOverviewResponse {
  return {
    organization_id: 1,
    total_repos: 0,
    analyzed_repos_count: 0,
    total_loc: 0,
    total_files: 0,
    total_classes: 0,
    total_functions: 0,
    health_score: 100,
    health_label: "Healthy",
    risk_level: "Low",
    critical_findings_count: 0,
    warning_findings_count: 0,
    last_snapshot_iso: null,
    health_breakdown: {
      maintainability: 0,
      complexity: 0,
      coupling: 0,
      modularity: 0,
    },
    repos: [],
    all_issues: [],
    all_recommendations: [],
    recent_activities: [],
    technologies: [],
    ...overrides,
  };
}

function ImportTriggerButton() {
  const { notifyRepositoryImported } = useDashboardActionContext();
  return (
    <button type="button" onClick={notifyRepositoryImported}>
      Simulate Import
    </button>
  );
}

describe("Dashboard Overview Refresh After Import & Analysis", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(labApi, "getLabOverview").mockRejectedValue(new Error("Lab unavailable"));
    vi.spyOn(labApi, "listExperiments").mockRejectedValue(new Error("Lab unavailable"));
    localStorage.clear();
    vi.spyOn(organizationsApi, "listOrganizations").mockResolvedValue([
      {
        id: 1,
        name: "Acme Org",
        slug: "acme-org",
        description: null,
        logo_url: null,
        owner_id: 7,
        created_at: "2026-12-17T00:00:00Z",
        updated_at: "2026-12-17T00:00:00Z",
      },
    ]);
  });

  it("refreshes Dashboard metrics after repository import and completed analysis on /repositories/:id", async () => {
    const emptyOverview = makeOverview();
    const importedOverview = makeOverview({
      total_repos: 1,
      repos: [
        {
          id: 55,
          name: "coodara-api",
          full_name: "acme/coodara-api",
          description: "API repo",
          default_branch: "main",
          primary_language: "Python",
          latest_analysis_status: null,
          latest_analysis_id: null,
          loc: 0,
          files: 0,
          health_score: 100,
        },
      ],
    });
    const completedOverview = makeOverview({
      total_repos: 1,
      analyzed_repos_count: 1,
      total_loc: 4200,
      total_files: 35,
      total_classes: 18,
      total_functions: 90,
      health_score: 84,
      health_label: "Healthy",
      risk_level: "Medium",
      critical_findings_count: 1,
      warning_findings_count: 2,
      last_snapshot_iso: "2026-12-17T12:00:00Z",
      health_breakdown: {
        maintainability: 80,
        complexity: 92,
        coupling: 71,
        modularity: 84,
      },
      repos: [
        {
          id: 55,
          name: "coodara-api",
          full_name: "acme/coodara-api",
          description: "API repo",
          default_branch: "main",
          primary_language: "Python",
          latest_analysis_status: "completed",
          latest_analysis_id: 99,
          loc: 4200,
          files: 35,
          health_score: 84,
        },
      ],
      all_issues: [
        {
          id: 701,
          repo_name: "coodara-api",
          repo_id: 55,
          title: "Circular dependency Issue",
          description: "Cycle between auth and users services.",
          severity: "critical",
          type: "circular_dependency",
          status: "open",
        },
      ],
      all_recommendations: [
        {
          id: 801,
          repo_name: "coodara-api",
          repo_id: 55,
          recommendation: "Introduce an auth interface boundary.",
          priority: "high",
          status: "open",
        },
      ],
      recent_activities: [
        {
          timestamp: "2026-12-17T12:00:00Z",
          text: "Completed architectural analysis for coodara-api",
          tag: "good",
        },
      ],
    });

    const overviewSpy = vi
      .spyOn(overviewApi, "getOrganizationOverview")
      .mockResolvedValueOnce(emptyOverview)
      .mockResolvedValueOnce(importedOverview)
      .mockResolvedValue(completedOverview);

    vi.spyOn(repositoriesApi, "getRepository").mockResolvedValue({
      id: 55,
      organization_id: 1,
      github_id: 555,
      name: "coodara-api",
      full_name: "acme/coodara-api",
      description: "API repo",
      visibility: "private",
      default_branch: "main",
      primary_language: "Python",
      clone_url: "https://github.com/acme/coodara-api.git",
      html_url: "https://github.com/acme/coodara-api",
      last_synced_at: null,
      created_at: "2026-12-17T00:00:00Z",
      updated_at: "2026-12-17T00:00:00Z",
    });
    vi.spyOn(analysesApi, "listAnalyses").mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      per_page: 20,
      pages: 1,
    });
    const startSpy = vi.spyOn(analysesApi, "startAnalysis").mockResolvedValue({
      id: 99,
      repository_id: 55,
      status: "pending",
      progress: 0,
      created_at: "2026-12-17T11:59:00Z",
      started_at: null,
      completed_at: null,
      updated_at: "2026-12-17T11:59:00Z",
      error_message: null,
    });
    vi.spyOn(analysesApi, "getAnalysis").mockResolvedValue({
      id: 99,
      repository_id: 55,
      status: "completed",
      progress: 100,
      created_at: "2026-12-17T11:59:00Z",
      started_at: "2026-12-17T11:59:10Z",
      completed_at: "2026-12-17T12:00:00Z",
      updated_at: "2026-12-17T12:00:00Z",
      error_message: null,
    });
    vi.spyOn(analysesApi, "getAnalysisResult").mockResolvedValue({
      id: 199,
      analysis_job_id: 99,
      summary: "Analyzed Python service.",
      created_at: "2026-12-17T12:00:00Z",
      metrics: {
        id: 299,
        analysis_result_id: 199,
        loc: 4200,
        files: 35,
        classes: 18,
        functions: 90,
        complexity: 12,
        maintainability: 840,
      },
      technologies: [],
      dependency_graph: null,
    });
    vi.spyOn(architectureApi, "getArchitecture").mockResolvedValue({
      repository_id: "55",
      status: "completed",
      summary: {
        health_score: 84,
        components: 4,
        dependencies: 3,
        issues: 1,
      },
      graph: {
        nodes: [],
        edges: [],
      },
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <ProjectProvider>
          <DashboardActionProvider>
            <DashboardOverviewProvider>
              <nav>
                <Link to="/dashboard">Go Dashboard</Link>
                <Link to="/repositories/55">Go Analysis</Link>
                <ImportTriggerButton />
              </nav>
              <Routes>
                <Route path="/dashboard" element={<DashboardHome />} />
                <Route path="/repositories/:id" element={<AnalysisPage />} />
              </Routes>
            </DashboardOverviewProvider>
          </DashboardActionProvider>
        </ProjectProvider>
      </MemoryRouter>,
    );

    // 1. Initial empty overview
    expect(await screen.findByText("Your Architecture Starts Here")).toBeDefined();

    // 2. Simulate importing a repo -> overview refreshes automatically
    fireEvent.click(screen.getByRole("button", { name: "Simulate Import" }));
    await waitFor(() => {
      expect(overviewSpy).toHaveBeenCalledTimes(2);
    });

    // 3. Navigate to /repositories/55 and run analysis -> uses safeOrgId/safeRepoId
    fireEvent.click(screen.getByRole("link", { name: "Go Analysis" }));
    const runButtons = await screen.findAllByRole("button", { name: /run first analysis/i });
    fireEvent.click(runButtons[0]);

    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith("1", "55");
    });

    await waitFor(() => {
      expect(analysesApi.getAnalysisResult).toHaveBeenCalledWith("1", "55", 99);
    });

    // 4. Navigate back to /dashboard -> shows completed analysis telemetry
    fireEvent.click(screen.getByRole("link", { name: "Go Dashboard" }));

    expect(await screen.findByText("Workspace overview")).toBeDefined();
    expect(await screen.findByText("84")).toBeDefined();
    expect((await screen.findByLabelText("Repository health score")).textContent).toBe("84/100");
    expect(
      (await screen.findAllByText("Completed architectural analysis for coodara-api")).length,
    ).toBeGreaterThanOrEqual(1);
  });
});
