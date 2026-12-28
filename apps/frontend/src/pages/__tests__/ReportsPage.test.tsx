import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ReportsPage } from "@/pages/ReportsPage";
import * as architectureApi from "@/api/architecture";
import * as analysesApi from "@/api/analyses";
import type { Analysis } from "@/types/analysis";
import type { ArchitectureReportResponse } from "@/types/architecture";

vi.mock("@/context/ProjectContext", () => ({
  useProject: () => ({
    activeProject: { id: 1, name: "Engineering Org" },
    loading: false,
  }),
}));

const mockOverview = {
  loading: false,
  repos: [
    { id: 10, organization_id: 1, name: "billing-service", primary_language: "Python" },
    { id: 20, organization_id: 1, name: "auth-gateway", primary_language: "TypeScript" },
  ],
  repoData: [],
  totalRepos: 2,
  analyzedReposCount: 2,
  totalLoc: 12500,
  totalFiles: 45,
  totalClasses: 30,
  totalFunctions: 120,
  healthScore: 88,
  healthLabel: "Healthy",
  healthBreakdown: {
    maintainability: 85,
    complexity: 70,
    coupling: 65,
    modularity: 88,
  },
  allIssues: [],
  allRecommendations: [],
  technologies: [
    { name: "FastAPI", count: 1, confidence: 0.95 },
    { name: "PostgreSQL", count: 1, confidence: 0.98 },
  ],
  refreshOverview: vi.fn().mockResolvedValue(undefined),
  criticalFindingsCount: 0,
  warningFindingsCount: 0,
};

vi.mock("@/hooks/useDashboardOverview", () => ({
  useDashboardOverview: () => mockOverview,
}));

const sampleReport: ArchitectureReportResponse = {
  meta: {
    repository_id: 10,
    repository_name: "billing-service",
    organization_id: 1,
    primary_language: "Python",
    commit_sha: "a1b2c3d4e5f6",
    branch: "main",
    analyzed_at: "2026-10-02T12:00:00Z",
    analysis_job_id: 101,
    analyzer_version: "2.0.0",
    total_loc: 4500,
    total_files: 32,
    total_classes: 18,
    total_functions: 95,
  },
  executive_summary: {
    detected_pattern: "Layered (N-Tier) & Clean Domain Architecture",
    pattern_category: "layered",
    alignment_score: 92.0,
    health_score: 86.5,
    health_label: "Healthy",
    maintainability: 84.0,
    modularity: 88.0,
    coupling: 72.0,
    complexity: 68.0,
    summary_text: "Separation of concerns between presentation and persistence layers.",
    key_architecture_rules: [
      "Controllers must delegate to services",
      "No direct database access from controllers",
    ],
    anti_patterns_detected: ["layer_violation"],
  },
  technology_stack: [
    { name: "FastAPI", version: "0.115.0", confidence_score: 0.98 },
  ],
  components: [
    {
      id: "app.controllers.billing",
      name: "BillingController",
      type: "controller",
      subsystem: "Presentation",
      file_path: "app/controllers/billing.py",
      responsibilities: ["Process invoices"],
      efferent_coupling: 2,
      afferent_coupling: 4,
      instability_index: 0.33,
      is_increasingly_coupled: false,
      issue_count: 1,
    },
  ],
  diagram: {
    mermaid_code: "flowchart TD\nBillingController-->BillingService",
    node_count: 2,
    edge_count: 1,
    subsystems: ["Presentation", "Domain Services"],
  },
  dependency_hotspots: [
    {
      source: "BillingController",
      target: "BillingModel",
      kind: "dependency",
      is_intentional: false,
      boundary_status: "violates_boundary",
      rationale: "Controller directly imports model",
    },
  ],
  findings: [
    {
      id: 1,
      category: "layer_violation",
      severity: "warning",
      description: "Direct import of BillingModel from BillingController",
      status: "open",
      evidence: [
        {
          source_type: "source_code",
          file_path: "app/controllers/billing.py",
          line_number: 14,
          snippet: "from app.models.billing import BillingModel",
          description: "Direct ORM import",
        },
      ],
      affected_components: ["BillingController", "BillingModel"],
      consequence: "Bypasses business validation logic",
    },
  ],
  recommendations: [
    {
      id: 1,
      priority: "medium",
      summary: "Route model calls through BillingService",
      action_plan: "Refactor BillingController to invoke BillingService.invoice()",
      related_finding_ids: [1],
    },
  ],
  adrs: [],
  methodology: {
    static_analysis_scope: "Full deterministic AST parsing and dependency analysis",
    limitations: [
      "Dynamic runtime reflection not captured in static pass",
    ],
    confidence_rationale: "Grounded directly in repository AST symbols and validated commit artifacts",
    generated_at: "2026-10-02T12:00:00Z",
  },
  markdown_content: "# Software Architecture Intelligence Report: billing-service\n\nFull Markdown Content",
};

describe("ReportsPage - Architecture Intelligence Report UX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders report header and fetches repository architecture report", async () => {
    vi.spyOn(architectureApi, "fetchArchitectureReport").mockResolvedValue(sampleReport);

    render(
      <MemoryRouter>
        <ReportsPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Architecture Intelligence Reports")).toBeDefined();

    // Verify report data renders
    await waitFor(() => {
      expect(
        screen.getByText("Software Architecture Intelligence Report: billing-service")
      ).toBeDefined();
    });

    expect(
      screen.getByText("Layered (N-Tier) & Clean Domain Architecture")
    ).toBeDefined();
    expect(screen.getByText("86.5")).toBeDefined();
    expect(screen.getAllByText("BillingController").length).toBeGreaterThan(0);
    expect(screen.getByText("FastAPI")).toBeDefined();
    expect(
      screen.getByText("Direct import of BillingModel from BillingController")
    ).toBeDefined();
  });

  it("allows switching between Repository Report and Portfolio Overview", async () => {
    vi.spyOn(architectureApi, "fetchArchitectureReport").mockResolvedValue(sampleReport);

    render(
      <MemoryRouter>
        <ReportsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByText("Software Architecture Intelligence Report: billing-service")
      ).toBeDefined();
    });

    // Switch to Portfolio Overview
    const portfolioBtn = screen.getByRole("button", { name: "Portfolio Overview" });
    fireEvent.click(portfolioBtn);

    expect(screen.getByText("Executive Architecture Health Audit")).toBeDefined();
    expect(screen.getByText("Repository Health Scorecard")).toBeDefined();

    // Switch back to Repository Report
    const repoBtn = screen.getByRole("button", { name: "Repository Architecture Report" });
    fireEvent.click(repoBtn);

    await waitFor(
      () => {
        expect(
          screen.getByText("Software Architecture Intelligence Report: billing-service")
        ).toBeDefined();
      },
      { timeout: 5000 }
    );
  }, 15000);

  it("triggers markdown download when button is clicked", async () => {
    vi.spyOn(architectureApi, "fetchArchitectureReport").mockResolvedValue(sampleReport);
    const downloadSpy = vi
      .spyOn(architectureApi, "downloadArchitectureReportMarkdown")
      .mockResolvedValue();

    render(
      <MemoryRouter>
        <ReportsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByText("Software Architecture Intelligence Report: billing-service")
      ).toBeDefined();
    });

    const downloadBtn = screen.getByRole("button", { name: "Download Markdown (.md)" });
    await act(async () => {
      fireEvent.click(downloadBtn);
    });

    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(1, 10, "billing-service");
    });
  });

  it("gracefully renders when backend report has undefined adrs and dependency_hotspots (Bug 5 regression)", async () => {
    // Simulate legacy or incomplete backend payload where adrs and dependency_hotspots are undefined
    const incompleteReport = {
      ...sampleReport,
      dependency_hotspots: undefined as any,
      adrs: undefined as any,
      technology_stack: undefined as any,
    };
    vi.spyOn(architectureApi, "fetchArchitectureReport").mockResolvedValue(incompleteReport as any);

    render(
      <MemoryRouter>
        <ReportsPage />
      </MemoryRouter>
    );

    // Should render successfully without throwing "Cannot read properties of undefined (reading 'length')"
    await waitFor(() => {
      expect(
        screen.getByText("Software Architecture Intelligence Report: billing-service")
      ).toBeDefined();
    });

    expect(screen.getByText(/8\. Architecture Decision Records \(ADRs\)/)).toBeDefined();
    expect(screen.getByText(/5\. Dependency Hotspots & Boundary Violations/)).toBeDefined();
  });
  it("renders unavailable breakdowns without replacing them with zero", async () => {
    const missing = { ...sampleReport, executive_summary: { ...sampleReport.executive_summary,
      maintainability: null, complexity: null, coupling: null, modularity: null } };
    vi.spyOn(architectureApi, "fetchArchitectureReport").mockResolvedValue(missing);
    render(<MemoryRouter><ReportsPage /></MemoryRouter>);
    await screen.findByText("Software Architecture Intelligence Report: billing-service");
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
  });

  it.each(["completed", "failed", "cancelled"] as const)(
    "polls the created job and handles %s", async (status) => {
      const job: Analysis = { id: 701, repository_id: 10, status: "queued", progress: 0,
        started_at: null, completed_at: null, error_message: null, created_at: "", updated_at: "" };
      const fetch = vi.spyOn(architectureApi, "fetchArchitectureReport").mockReset()
        .mockRejectedValueOnce(new Error("No report"))
        .mockResolvedValue({ ...sampleReport, meta: { ...sampleReport.meta, analysis_job_id: 701 } });
      vi.spyOn(analysesApi, "startAnalysis").mockResolvedValue(job);
      const poll = vi.spyOn(analysesApi, "getAnalysis").mockResolvedValue({ ...job, status });
      const view = render(<MemoryRouter><ReportsPage /></MemoryRouter>);
      const button = await screen.findByRole("button", { name: "Analyze & Generate Report" });
      vi.useFakeTimers();
      try {
        await act(async () => { fireEvent.click(button); });
        await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
        expect(poll).toHaveBeenCalledWith(1, 10, 701, expect.any(AbortSignal));
        if (status === "completed") {
          expect(screen.getByText("Software Architecture Intelligence Report: billing-service")).toBeDefined();
          expect(fetch).toHaveBeenCalledTimes(2);
        } else {
          expect(screen.getByText(status === "cancelled" ? "Analysis was cancelled." :
            "Analysis failed. Please check repository settings and retry.")).toBeDefined();
        }
        expect(screen.queryByText("Analyzing Codebase & Compiling Report")).toBeNull();
      } finally {
        view.unmount();
        vi.useRealTimers();
      }
    }
  );

  it("ignores a delayed old-repository poll after switching and aborts on unmount", async () => {
    const job: Analysis = { id: 702, repository_id: 10, status: "running", progress: 30,
      started_at: null, completed_at: null, error_message: null, created_at: "", updated_at: "" };
    let resolve!: (value: Analysis) => void;
    const delayed = new Promise<Analysis>((res) => { resolve = res; });
    const fetch = vi.spyOn(architectureApi, "fetchArchitectureReport").mockReset()
      .mockRejectedValue(new Error("No report"));
    vi.spyOn(analysesApi, "startAnalysis").mockResolvedValue(job);
    const poll = vi.spyOn(analysesApi, "getAnalysis").mockReturnValue(delayed);
    const view = render(<MemoryRouter><ReportsPage /></MemoryRouter>);
    const button = await screen.findByRole("button", { name: "Analyze & Generate Report" });
    vi.useFakeTimers();
    try {
      await act(async () => { fireEvent.click(button); });
      await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
      const signal = poll.mock.calls[0][3] as AbortSignal;
      await act(async () => { fireEvent.change(screen.getByRole("combobox"), { target: { value: "20" } }); });
      expect(signal.aborted).toBe(true);
      await act(async () => { resolve({ ...job, status: "completed" }); });
      expect(fetch).not.toHaveBeenCalledWith(1, 10, expect.anything());
      expect(screen.queryByText("Analyzing Codebase & Compiling Report")).toBeNull();
      view.unmount();
      await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
      expect(poll).toHaveBeenCalledTimes(1);
    } finally {
      view.unmount();
      vi.useRealTimers();
    }
  });

});
