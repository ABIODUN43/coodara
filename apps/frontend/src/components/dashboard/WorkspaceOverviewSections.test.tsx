import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { WorkspaceOverviewSections } from "./WorkspaceOverviewSections";
import { WorkspaceLabActivity } from "./WorkspaceLabActivity";
import { getLabOverview, listExperiments } from "@/api/lab";
import type { OrganizationOverviewResponse, OverviewRepositoryItem } from "@/types/overview";

vi.mock("@/api/lab", () => ({
  getLabOverview: vi.fn(),
  listExperiments: vi.fn(),
}));

const repo: OverviewRepositoryItem = {
  id: 7, name: "service", full_name: "team/service", description: null,
  default_branch: "main", primary_language: "TypeScript",
  latest_analysis_status: null, latest_analysis_id: null, loc: 0, files: 0, health_score: null,
};

function overview(overrides: Partial<OrganizationOverviewResponse> = {}): OrganizationOverviewResponse {
  return {
    organization_id: 1, total_repos: 1, analyzed_repos_count: 0,
    total_loc: 0, total_files: 0, total_classes: 0, total_functions: 0,
    health_score: 100, health_label: "Healthy", risk_level: "Low",
    critical_findings_count: 0, warning_findings_count: 0, last_snapshot_iso: null,
    health_breakdown: { maintainability: 0, complexity: 0, coupling: 0, modularity: 0 },
    repos: [repo], all_issues: [], all_recommendations: [], recent_activities: [], technologies: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getLabOverview).mockRejectedValue(new Error("Unavailable"));
  vi.mocked(listExperiments).mockRejectedValue(new Error("Unavailable"));
});

describe("Workspace overview", () => {
  it("does not display default health scores for an unanalysed repository", async () => {
    const select = vi.fn();
    render(
      <MemoryRouter>
        <WorkspaceOverviewSections overview={overview()} organizationName="Team" selectedRepo={repo}
          onSelectRepo={select} onImport={vi.fn()} onAbout={vi.fn()} onRefresh={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Workspace overview" })).toBeDefined();
    expect(screen.getByText("Not analyzed")).toBeDefined();
    expect(screen.getByLabelText("Repository health score").textContent).toBe("—");
    expect(screen.queryByText("100/100")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /team\/service/ }));
    expect(select).toHaveBeenCalledWith(repo);
    expect(await screen.findAllByText("Unavailable")).toHaveLength(3);
  });

  it("shows real snapshot values and filters closed findings", () => {
    render(
      <MemoryRouter>
        <WorkspaceOverviewSections overview={overview({
          analyzed_repos_count: 1, health_score: 72, last_snapshot_iso: "2026-01-01T12:00:00Z",
          repos: [{ ...repo, latest_analysis_status: "completed", latest_analysis_id: 9, health_score: 72 }],
          all_issues: [
            { id: 1, repo_id: 7, repo_name: "service", title: "Open cycle", description: "", severity: "critical", type: "circular_dependency", status: "open" },
            { id: 2, repo_id: 7, repo_name: "service", title: "Closed issue", description: "", severity: "warning", type: "high_coupling", status: "resolved" },
          ],
          recent_activities: [{ timestamp: "2026-01-01T12:00:00Z", text: "Analysis completed", tag: "good" }],
        })} organizationName="Team" selectedRepo={null}
          onSelectRepo={vi.fn()} onImport={vi.fn()} onAbout={vi.fn()} onRefresh={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText("72")).toBeDefined();
    expect(screen.getByText("Analysis completed")).toBeDefined();
    expect(screen.getByRole("link", { name: /Open cycle/ }).getAttribute("href")).toBe("/findings/1");
    expect(screen.queryByText("Closed issue")).toBeNull();
  });

  it("distinguishes a completed analysis without a score from a genuine 100", () => {
    const completedRepo = { ...repo, latest_analysis_status: "completed", latest_analysis_id: 9 };
    const props = {
      organizationName: "Team", selectedRepo: completedRepo, onSelectRepo: vi.fn(),
      onImport: vi.fn(), onAbout: vi.fn(), onRefresh: vi.fn(),
    };
    const { rerender } = render(<MemoryRouter><WorkspaceOverviewSections {...props}
      overview={overview({ analyzed_repos_count: 1, health_score: null, health_label: null, repos: [completedRepo] })} />
    </MemoryRouter>);
    expect(screen.getByText("Score unavailable")).toBeDefined();
    expect(screen.queryByText("100/100")).toBeNull();
    rerender(<MemoryRouter><WorkspaceOverviewSections {...props}
      overview={overview({ analyzed_repos_count: 1, health_score: 100, repos: [{ ...completedRepo, health_score: 100 }] })} />
    </MemoryRouter>);
    expect(screen.getByText("100")).toBeDefined();
    expect(screen.getByText("100/100")).toBeDefined();
  });

  it("allows retrying unavailable Lab data", async () => {
    render(<MemoryRouter><WorkspaceLabActivity orgId={1} repoId={7} repoName="service" /></MemoryRouter>);
    const retry = await screen.findByRole("button", { name: "Retry" });
    fireEvent.click(retry);
    await waitFor(() => expect(getLabOverview).toHaveBeenCalledTimes(2));
    expect(listExperiments).toHaveBeenCalledWith(1, 7);
  });
});

