import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { getArchitecture, getArchitectureInsights } from "@/api/architecture";
import { RepositoryTechnicalOverview } from "./RepositoryTechnicalOverview";
import type { ArchitectureResponse } from "@/types/architecture";

vi.mock("@/api/architecture", () => ({ getArchitecture: vi.fn(), getArchitectureInsights: vi.fn() }));
vi.mock("@/components/dashboard/WorkspaceLabActivity", () => ({
  WorkspaceLabActivity: ({ repoId }: { repoId: number }) => <div>Lab repository {repoId}</div>,
}));

const architecture: ArchitectureResponse = {
  repository_id: "7", status: "completed",
  summary: { health_score: 100, components: 2, dependencies: 4, issues: 0 },
  graph: {
    nodes: [],
    edges: ["violates_boundary", "intentional", "untracked", null].map((status, i) => ({
      id: String(i), source: "a", target: "b", type: "dependency", boundary_status: status,
      boundary_source: status === "violates_boundary" || status === "intentional" ? "authoritative" : null,
      rationale: i === 0 ? "Reported rule breach" : null,
    })),
  },
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getArchitecture).mockResolvedValue(architecture);
  vi.mocked(getArchitectureInsights).mockResolvedValue({ items: [] });
});

function overview() {
  return <MemoryRouter><RepositoryTechnicalOverview orgId="1" repoId="7" repoName="service" history={[]} /></MemoryRouter>;
}

describe("repository technical overview", () => {
  it("shows the supplied score, boundary evidence and scoped navigation", async () => {
    render(overview());
    await screen.findByText("100/100");
    expect(screen.getByText("1 violating · 1 intentional · 1 untracked · 1 unknown")).toBeDefined();
    expect(screen.getByText("Reported rule breach")).toBeDefined();
    expect(screen.getByRole("link", { name: /Open map/ }).getAttribute("href")).toContain("repoId=7");
    expect(screen.getByRole("link", { name: /Repository reports/ }).getAttribute("href")).toBe("/reports?repoId=7");
    expect(getArchitecture).toHaveBeenCalledWith("1", "7");
    expect(screen.getByText("Lab repository 7")).toBeDefined();
  });

  it("keeps missing scores unavailable and handles independent request failures", async () => {
    vi.mocked(getArchitecture).mockResolvedValue({ ...architecture, summary: { ...architecture.summary, health_score: null } });
    vi.mocked(getArchitectureInsights).mockRejectedValue(new Error("offline"));
    render(overview());
    await screen.findByText("Findings unavailable.");
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
    expect(screen.queryByText("0/100")).toBeNull();
    expect(screen.queryByText("100/100")).toBeNull();
  });
});
