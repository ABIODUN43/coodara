import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { api } from "@/api/client";
import { getArchitecture } from "@/api/architecture";
import { aggregateToSubsystems } from "@/components/architecture/ArchitectureGraph";
import { ArchitectureWorkspace } from "@/components/dashboard/ArchitectureWorkspace";
import { boundaryClassification } from "@/lib/architectureBoundary";
import type { ArchitectureNode } from "@/types/architecture";

vi.mock("@/api/client", () => ({ api: { get: vi.fn() } }));
vi.mock("@/components/architecture/ArchitectureGraph", async (load) => {
  const actual = await load<typeof import("@/components/architecture/ArchitectureGraph")>();
  return { ...actual, ArchitectureGraph: () => <div>Graph</div> };
});

const payload = {
  repository_id: 7,
  score: { score: 100 },
  graph: {
    nodes: [{ id: "api/a", name: "A" }, { id: "db/b", name: "B" }],
    edges: [
      { source: "api/a", target: "db/b", boundary_status: "violates_boundary", boundary_source: "authoritative", is_intentional: false, rationale: "Recorded rule breach" },
      { source: "db/b", target: "api/a", boundary_status: "untracked", is_intentional: false },
    ],
  },
};

beforeEach(() => vi.resetAllMocks());

describe("architecture data integrity", () => {
  it("preserves boundary evidence and genuine scores through the HTTP adapter", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: payload });
    const result = await getArchitecture(1, 7);
    expect(result.summary.health_score).toBe(100);
    expect(result.graph.edges[0]).toMatchObject({ boundary_status: "violates_boundary", boundary_source: "authoritative", is_intentional: false, rationale: "Recorded rule breach" });
    expect(boundaryClassification(result.graph.edges[0])).toBe("violation");
    expect(boundaryClassification(result.graph.edges[1])).toBe("untracked");
    expect(boundaryClassification({ boundary_status: "intentional" })).toBe("unknown");
    expect(boundaryClassification({ boundary_status: "violates_boundary" })).toBe("unknown");
    expect(boundaryClassification({ boundary_status: null })).toBe("unknown");
    expect(result.graph.nodes[0].health_score).toBeNull();
  });

  it("keeps missing scores unavailable in the adapter and dashboard", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { ...payload, score: null } });
    const result = await getArchitecture(1, 7);
    expect(result.summary.health_score).toBeNull();
    const repo = { id: 7, name: "service", full_name: "team/service", description: null,
      default_branch: "main", primary_language: null, latest_analysis_status: "completed",
      latest_analysis_id: 2, loc: 0, files: 0, health_score: null };
    render(<MemoryRouter><ArchitectureWorkspace organizationId={1} activeRepo={repo} repos={[repo]}
      onSelectRepo={vi.fn()} onAnalyze={vi.fn()} /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText("Graph")).toBeDefined());
    expect(screen.getByText("Layer Violations").parentElement?.textContent).toContain("1");
    expect(screen.getByText("1 boundaries unclassified")).toBeDefined();
    expect(screen.getByText("System Health").parentElement?.textContent).toContain("Unavailable");
  });

  it("does not invent a subsystem score from missing or partial inputs", () => {
    const nodes: ArchitectureNode[] = Array.from({ length: 16 }, (_, i) => ({
      id: `src/file${i}`, name: `file${i}`, type: "module", dependency_count: 0,
      dependent_count: 0, issue_count: 0, health_score: i === 0 ? 100 : null,
    }));
    const grouped = aggregateToSubsystems({ nodes, edges: [] });
    expect(grouped.nodes.length).toBeGreaterThan(0);
    expect(grouped.nodes.every((node) => node.health_score === null)).toBe(true);
    const complete = aggregateToSubsystems({ nodes: nodes.map((node) => ({ ...node, health_score: 100 })), edges: [] });
    expect(complete.nodes.every((node) => node.health_score === 100)).toBe(true);
  });
  it("distinguishes inferred and absent evidence through the adapter", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { ...payload, graph: { ...payload.graph, edges: [
      { source: "a", target: "b", boundary_status: "violates_boundary", boundary_source: "heuristic", rationale: "Filename inference" },
      { source: "b", target: "c" },
      { source: "c", target: "d", boundary_status: "unknown" },
    ] } } });
    const result = await getArchitecture(1, 7);
    expect(result.graph.edges[0]).toMatchObject({ boundary_source: "heuristic", rationale: "Filename inference" });
    expect(result.graph.edges.map(boundaryClassification)).toEqual(["inferred", "unknown", "unknown"]);
  });

});
