import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { RepositoriesPage } from "../RepositoriesPage";
import { listRepositories } from "@/api/repositories";

const context = vi.hoisted(() => ({
  overview: { rawOverview: { organization_id: 1, repos: [
    { id: 1, latest_analysis_status: "completed", health_score: 100 },
    { id: 2, latest_analysis_status: null, health_score: null },
  ] }, error: null },
}));
vi.mock("@/context/ProjectContext", () => ({
  useProject: () => ({ activeProject: { id: 1, name: "Acme" }, organizations: [], loading: false }),
}));
vi.mock("@/context/DashboardActionContext", () => ({ useOptionalDashboardActionContext: () => null }));
vi.mock("@/context/DashboardOverviewContext", () => ({ useDashboardOverviewContext: () => context.overview }));
vi.mock("@/api/repositories", () => ({ listRepositories: vi.fn() }));

function repo(id: number, name: string) {
  return { id, organization_id: 1, name, full_name: "acme/" + name, description: null,
    primary_language: "TypeScript", visibility: "private", default_branch: "main",
    last_synced_at: null, github_id: id, clone_url: "", html_url: "", created_at: "", updated_at: "" };
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listRepositories).mockResolvedValueOnce({ items: [repo(1, "api")], total: 2, page: 1, per_page: 100, pages: 2 })
    .mockResolvedValueOnce({ items: [repo(2, "web")], total: 2, page: 2, per_page: 100, pages: 2 });
});

describe("repository directory", () => {
  it("loads all pages and preserves real and unavailable scores", async () => {
    render(<MemoryRouter><RepositoriesPage /></MemoryRouter>);
    const api = await screen.findByRole("link", { name: /acme\/api/ });
    const web = screen.getByRole("link", { name: /acme\/web/ });
    expect(api.getAttribute("href")).toBe("/repositories/1");
    expect(within(api).getByText("100/100")).toBeDefined();
    expect(within(web).getByText("Unavailable", { selector: "span.font-mono" })).toBeDefined();
    expect(listRepositories).toHaveBeenCalledWith(1, 2, 100);
    fireEvent.change(screen.getByLabelText("Analysis status"), { target: { value: "completed" } });
    expect(screen.queryByRole("link", { name: /acme\/web/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Search repositories"), { target: { value: "missing" } });
    expect(screen.getByText(/No repositories match/)).toBeDefined();
    fireEvent.click(screen.getByText("Clear filters"));
    expect(screen.getByRole("link", { name: /acme\/web/ })).toBeDefined();
  });

  it("shows a retry on request failure", async () => {
    vi.mocked(listRepositories).mockReset().mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, per_page: 100, pages: 0 });
    render(<MemoryRouter><RepositoriesPage /></MemoryRouter>);
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByText(/No repositories connected/)).toBeDefined());
  });
});
