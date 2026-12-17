import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import * as organizationsApi from "@/api/organizations";
import * as repositoriesApi from "@/api/repositories";
import { CreateOrganizationModal } from "@/components/dashboard/CreateOrganizationModal";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { DashboardActionProvider } from "@/context/DashboardActionContext";
import { ProjectProvider, SAVED_ORG_KEY } from "@/context/ProjectContext";
import { RepositoriesPage } from "@/pages/RepositoriesPage";
import type { Organization } from "@/types/organization";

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

vi.mock("@/hooks/useDashboardOverview", () => ({
  useDashboardOverview: () => ({
    totalRepos: 0,
    criticalFindingsCount: 0,
    warningFindingsCount: 0,
    analyzedReposCount: 0,
  }),
}));

function makeOrg(id: number, name: string, slug: string): Organization {
  return {
    id,
    name,
    slug,
    description: null,
    logo_url: null,
    owner_id: 7,
    created_at: "2026-12-17T00:00:00Z",
    updated_at: "2026-12-17T00:00:00Z",
  };
}

function renderOrgWorkspace(initialRoute = "/repositories") {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <ProjectProvider>
        <DashboardActionProvider>
          <Sidebar isMobileOpen={false} onClose={vi.fn()} isCollapsed={false} />
          <Routes>
            <Route path="/repositories" element={<RepositoriesPage />} />
            <Route path="/dashboard" element={<div>Dashboard Route</div>} />
          </Routes>
          <CreateOrganizationModal />
        </DashboardActionProvider>
      </ProjectProvider>
    </MemoryRouter>,
  );
}

describe("Organization Creation and Selection Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("allows a new user on /repositories to create an organization and immediately load Repositories", async () => {
    const createdOrg = makeOrg(101, "Acme Engineering", "acme-engineering-123abc");

    vi.spyOn(organizationsApi, "listOrganizations")
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([createdOrg]);
    const createSpy = vi
      .spyOn(organizationsApi, "createOrganization")
      .mockResolvedValueOnce(createdOrg);
    const listReposSpy = vi
      .spyOn(repositoriesApi, "listRepositories")
      .mockResolvedValue({ items: [], total: 0, page: 1, per_page: 100, pages: 1 });

    renderOrgWorkspace("/repositories");

    await waitFor(() => {
      expect(screen.getByText("Select or create an organization first.")).toBeDefined();
    });

    fireEvent.click(screen.getByRole("button", { name: /create organization/i }));

    const nameInput = await screen.findByLabelText(/organization name/i);
    fireEvent.change(nameInput, { target: { value: " " } });
    fireEvent.click(screen.getByRole("dialog").querySelector('button[type="submit"]')!);

    expect(
      await screen.findByText(/organization name must be at least 2 characters/i),
    ).toBeDefined();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "Acme Engineering" } });
    fireEvent.click(screen.getByRole("dialog").querySelector('button[type="submit"]')!);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({ name: "Acme Engineering" });
    });

    await waitFor(() => {
      expect(listReposSpy).toHaveBeenCalledWith(101, 1, 100);
    });

    expect(localStorage.getItem(SAVED_ORG_KEY)).toBe("101");
    expect(await screen.findByText("No repositories connected yet.")).toBeDefined();
  });

  it("displays backend conflict errors when creating an organization with a duplicate slug", async () => {
    const existingOrg = makeOrg(1, "Alpha Org", "alpha-org");

    vi.spyOn(organizationsApi, "listOrganizations").mockResolvedValue([existingOrg]);
    vi.spyOn(organizationsApi, "createOrganization").mockRejectedValueOnce({
      response: {
        status: 409,
        data: { detail: "Organization slug already exists." },
      },
    });
    vi.spyOn(repositoriesApi, "listRepositories").mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      per_page: 100,
      pages: 1,
    });

    renderOrgWorkspace("/repositories");

    await waitFor(() => {
      expect(screen.getAllByText("Alpha Org").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: /select organization/i }));
    fireEvent.click(screen.getByRole("button", { name: /create organization/i }));

    fireEvent.change(await screen.findByLabelText(/organization name/i), {
      target: { value: "Beta Org" },
    });
    fireEvent.change(screen.getByLabelText(/^slug/i), {
      target: { value: "beta-org" },
    });
    fireEvent.click(screen.getByRole("dialog").querySelector('button[type="submit"]')!);

    expect(await screen.findByRole("alert")).toBeDefined();
    expect(screen.getByText("Organization slug already exists.")).toBeDefined();
  });

  it("restores saved organization on refresh and switches organizations cleanly", async () => {
    const orgA = makeOrg(1, "Org Alpha", "org-alpha");
    const orgB = makeOrg(2, "Org Beta", "org-beta");

    localStorage.setItem(SAVED_ORG_KEY, "2");
    vi.spyOn(organizationsApi, "listOrganizations").mockResolvedValue([orgA, orgB]);
    const listReposSpy = vi
      .spyOn(repositoriesApi, "listRepositories")
      .mockResolvedValue({ items: [], total: 0, page: 1, per_page: 100, pages: 1 });

    renderOrgWorkspace("/repositories");

    await waitFor(() => {
      expect(listReposSpy).toHaveBeenCalledWith(2, 1, 100);
    });

    const selectorBtn = screen.getByRole("button", { name: /select organization/i });
    expect(selectorBtn.textContent).toContain("Org Beta");

    fireEvent.click(selectorBtn);
    fireEvent.click(screen.getByRole("option", { name: "Org Alpha" }));

    await waitFor(() => {
      expect(listReposSpy).toHaveBeenCalledWith(1, 1, 100);
    });
    expect(localStorage.getItem(SAVED_ORG_KEY)).toBe("1");
  });
});
