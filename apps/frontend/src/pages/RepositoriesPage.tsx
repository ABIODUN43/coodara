import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, GitBranch, Plus, Search } from "lucide-react";
import { useProject } from "@/context/ProjectContext";
import { useOptionalDashboardActionContext } from "@/context/DashboardActionContext";
import { useDashboardOverviewContext } from "@/context/DashboardOverviewContext";
import { EmptyOrganizationState } from "@/components/dashboard/EmptyOrganizationState";
import { listRepositories } from "@/api/repositories";
import { repositoryDate, repositoryStatus } from "@/components/repositories/repositoryPresentation";
import type { Repository } from "@/types/repository";

const statuses = ["pending", "queued", "running", "completed", "failed", "cancelled"] as const;
const control = "rounded-md border border-[var(--cd-border)] bg-[var(--cd-surface)] px-3 py-2 text-sm text-[var(--cd-ink)] focus-visible:outline-2 focus-visible:outline-[var(--cd-accent)]";

export function RepositoriesPage() {
  const { activeProject, organizations, loading: orgsLoading } = useProject();
  const { orgId } = useParams<{ orgId: string }>();
  const actions = useOptionalDashboardActionContext();
  const overview = useDashboardOverviewContext();
  const parsedOrg = Number(orgId);
  const organizationId = orgId && Number.isInteger(parsedOrg) && parsedOrg > 0 ? parsedOrg : activeProject?.id;
  const organization = activeProject?.id === organizationId
    ? activeProject : organizations?.find((org) => org.id === organizationId);
  const [request, setRequest] = useState<{ key: number; items: Repository[]; error: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("name");

  useEffect(() => {
    if (!organizationId) return;
    let cancelled = false;
    const org = organizationId;
    setRequest(null);
    void (async () => {
      try {
        const first = await listRepositories(org, 1, 100);
        const items = [...first.items];
        for (let page = 2; page <= first.pages && !cancelled; page++) {
          const next = await listRepositories(org, page, 100);
          items.push(...next.items);
        }
        if (!cancelled) setRequest({ key: org, items, error: false });
      } catch {
        if (!cancelled) setRequest({ key: org, items: [], error: true });
      }
    })();
    return () => { cancelled = true; };
  }, [organizationId, actions?.repositoryImportVersion, attempt]);

  const current = request?.key === organizationId ? request : null;
  const metrics = useMemo(() => new Map(
    overview.rawOverview && overview.rawOverview.organization_id === organizationId
      ? overview.rawOverview.repos.map((repo) => [repo.id, repo] as const) : [],
  ), [overview.rawOverview, organizationId]);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return (current?.items ?? []).filter((repo) => {
      const matches = [repo.name, repo.full_name, repo.primary_language ?? ""]
        .some((value) => value.toLowerCase().includes(search));
      const analysis = metrics.get(repo.id)?.latest_analysis_status;
      const summary = metrics.get(repo.id);
      return matches && (status === "all" ||
        (status === "none" ? Boolean(summary && summary.latest_analysis_id == null && !analysis)
          : status === "unavailable" ? !summary : analysis === status));
    }).sort((a, b) => {
      if (sort !== "name") {
        const x = metrics.get(a.id)?.health_score;
        const y = metrics.get(b.id)?.health_score;
        if (x == null && y != null) return 1;
        if (y == null && x != null) return -1;
        if (x != null && y != null && x !== y) return sort === "health-high" ? y - x : x - y;
      }
      return a.full_name.localeCompare(b.full_name);
    });
  }, [current, query, status, sort, metrics]);

  if (!organizationId) return orgsLoading
    ? <p role="status" className="p-6 text-[var(--cd-ink-soft)]">Loading organization…</p>
    : <EmptyOrganizationState message="Select or create an organization first." />;

  return (
    <main className="mx-auto max-w-[1500px] space-y-5 px-4 pb-10 pt-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--cd-ink-soft)]">{organization?.name ?? "Organization"} / Repositories</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--cd-ink)]">Repositories</h1>
          <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Discover connected repositories and review their technical status.</p>
        </div>
        {actions && <button type="button" onClick={actions.openRepositoryImport}
          className="inline-flex items-center gap-2 rounded-md bg-[var(--cd-accent)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--cd-accent-hover)]">
          <Plus size={16} aria-hidden="true" /> Import repository
        </button>}
      </header>
      <section aria-label="Repository directory" className="overflow-hidden rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)]">
        <div className="flex flex-wrap items-end gap-3 border-b border-[var(--cd-border)] p-4">
          <label className="min-w-[180px] flex-1 text-xs font-medium text-[var(--cd-ink-soft)]">
            Search repositories
            <span className="mt-1 flex items-center gap-2 rounded-md border border-[var(--cd-border)] px-3 focus-within:outline-2 focus-within:outline-[var(--cd-accent)]">
              <Search size={16} aria-hidden="true" />
              <input className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--cd-ink)] outline-none" value={query}
                onChange={(e) => setQuery(e.target.value)} placeholder="Name or language" />
            </span>
          </label>
          <label className="text-xs font-medium text-[var(--cd-ink-soft)]">Analysis status
            <select className={control + " mt-1 block w-full"} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {statuses.map((s) => <option key={s} value={s}>{repositoryStatus(s)}</option>)}
              <option value="none">No analysis</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </label>
          <label className="text-xs font-medium text-[var(--cd-ink-soft)]">Sort by
            <select className={control + " mt-1 block w-full"} value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name">Name</option><option value="health-high">Health: high to low</option>
              <option value="health-low">Health: low to high</option>
            </select>
          </label>
        </div>
        {!current ? <p role="status" className="p-6 text-sm text-[var(--cd-ink-soft)]">Loading repositories…</p>
          : current.error ? <div role="alert" className="p-6 text-sm text-[var(--cd-risk)]">Couldn't load repositories.{" "}
            <button type="button" className="underline" onClick={() => setAttempt((n) => n + 1)}>Retry</button></div>
          : current.items.length === 0 ? <div className="space-y-1 p-6 text-sm text-[var(--cd-ink-soft)]">
            <p className="font-medium text-[var(--cd-ink)]">No repositories connected yet.</p>
            <p>Import a repository to get started.</p>
          </div>
          : filtered.length === 0 ? <div className="p-6 text-sm text-[var(--cd-ink-soft)]">No repositories match these filters.{" "}
            <button type="button" className="text-[var(--cd-accent)] underline" onClick={() => { setQuery(""); setStatus("all"); }}>Clear filters</button></div>
          : <>
            <p className="border-b border-[var(--cd-border-soft)] px-4 py-2 text-xs text-[var(--cd-ink-soft)]">
              {filtered.length} of {current.items.length} repositories
            </p>
            <ul className="divide-y divide-[var(--cd-border-soft)]">
              {filtered.map((repo) => {
                const data = metrics.get(repo.id);
                return <li key={repo.id}>
                  <Link to={`/repositories/${repo.id}`} className="grid gap-3 p-4 hover:bg-[var(--cd-sunken)] focus-visible:outline-2 focus-visible:outline-[var(--cd-accent)] md:grid-cols-[minmax(0,1fr)_minmax(100px,0.3fr)_minmax(100px,0.3fr)_20px] md:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[var(--cd-ink)]"><GitBranch size={17} className="shrink-0 text-[var(--cd-accent)]" aria-hidden="true" />
                        <span className="break-all font-mono text-sm font-semibold">{repo.full_name}</span></div>
                      {repo.description && <p className="mt-1 break-words text-sm text-[var(--cd-ink-soft)]">{repo.description}</p>}
                      <p className="mt-1 text-xs text-[var(--cd-ink-soft)]">{[repo.primary_language, repo.visibility, repo.default_branch].filter(Boolean).join(" · ")}</p>
                      <p className="mt-1 text-xs text-[var(--cd-ink-soft)]">Last synced {repositoryDate(repo.last_synced_at)}</p>
                    </div>
                    <div><span className="block text-xs text-[var(--cd-ink-soft)]">Analysis</span>
                      <span className="text-sm font-medium text-[var(--cd-ink)]">{data && data.latest_analysis_id == null && !data.latest_analysis_status
                        ? "No analysis" : !data && overview.loading ? "Loading…" : repositoryStatus(data?.latest_analysis_status)}</span></div>
                    <div><span className="block text-xs text-[var(--cd-ink-soft)]">Health score</span>
                      <span className="font-mono text-sm text-[var(--cd-ink)]">{data?.health_score == null ? "Unavailable" : `${data.health_score}/100`}</span></div>
                    <ArrowRight size={16} aria-hidden="true" className="hidden text-[var(--cd-ink-faint)] md:block" />
                  </Link>
                </li>;
              })}
            </ul>
          </>}
        {overview.error && <p role="status" className="border-t border-[var(--cd-border)] p-4 text-sm text-[var(--cd-ink-soft)]">Analysis summaries are unavailable. Repository details remain accessible.</p>}
      </section>
    </main>
  );
}
