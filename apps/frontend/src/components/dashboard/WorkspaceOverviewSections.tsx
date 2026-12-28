import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, GitBranch, MessageSquare, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetricCard } from "@/components/ui/metric-card";
import { StatusBadge, type StatusType } from "@/components/ui/status-badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { OrganizationOverviewResponse, OverviewRepositoryItem } from "@/types/overview";
import { WorkspaceLabActivity } from "./WorkspaceLabActivity";

interface WorkspaceOverviewSectionsProps {
  overview: OrganizationOverviewResponse;
  organizationName: string;
  selectedRepo: OverviewRepositoryItem | null;
  onSelectRepo: (repo: OverviewRepositoryItem) => void;
  onImport: () => void;
  onAbout: () => void;
  onRefresh: () => void;
}

function formatTime(value: string | null) {
  if (!value) return "No snapshot recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString(undefined, {
    dateStyle: "medium", timeStyle: "short",
  });
}

function analysisStatus(status: string | null): { label: string; status: StatusType } {
  switch (status?.toLowerCase()) {
    case "completed": return { label: "Completed", status: "ready" };
    case "pending":
    case "queued":
    case "running": return { label: status[0].toUpperCase() + status.slice(1), status: "analyzing" };
    case "failed": return { label: "Failed", status: "critical" };
    default: return status ? { label: status, status: "unknown" } : { label: "Not analyzed", status: "not_analyzed" };
  }
}

export function WorkspaceOverviewSections({
  overview, organizationName, selectedRepo, onSelectRepo, onImport, onAbout, onRefresh,
}: WorkspaceOverviewSectionsProps) {
  const [healthOpen, setHealthOpen] = useState(false);
  const analyzed = overview.analyzed_repos_count > 0;
  const hasHealth = overview.health_score != null;
  const openIssues = overview.all_issues.filter((issue) =>
    !["resolved", "dismissed", "closed"].includes(issue.status?.toLowerCase() ?? "open"),
  ).sort((a, b) => {
    const rank = (severity: string) => ({ critical: 0, warning: 1, info: 2 }[severity.toLowerCase()] ?? 3);
    return rank(a.severity) - rank(b.severity);
  });
  const recommendations = overview.all_recommendations.filter((item) => !item.status || item.status === "open");
  const activities = [...overview.recent_activities].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  const breakdown = [
    ["Maintainability", overview.health_breakdown.maintainability],
    ["Modularity", overview.health_breakdown.modularity],
    ["Coupling", overview.health_breakdown.coupling],
    ["Complexity", overview.health_breakdown.complexity],
  ] as const;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-[var(--cd-border)] pb-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[var(--cd-ink-soft)]">{organizationName}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--cd-ink)]">Workspace overview</h1>
          <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Repository health, analysis activity and architectural decisions.</p>
          <p className="mt-2 text-xs text-[var(--cd-ink-faint)]">Latest workspace snapshot · {formatTime(overview.last_snapshot_iso)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="md" onClick={onRefresh} aria-label="Refresh overview"><RefreshCw className="h-4 w-4" /></Button>
          <Link to={"/chat" + (selectedRepo ? "?repoId=" + selectedRepo.id : "")}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--cd-border)] bg-[var(--cd-surface)] px-3 text-sm font-medium text-[var(--cd-ink)] hover:bg-[var(--cd-sunken)]">
            <MessageSquare className="h-4 w-4" aria-hidden="true" /> Ask Coodara
          </Link>
          <Button onClick={onImport}><Plus className="h-4 w-4" aria-hidden="true" /> Import repository</Button>
        </div>
      </header>

      <section aria-label="Workspace metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Architecture health" value={hasHealth ? overview.health_score : "Unavailable"}
          unit={hasHealth ? "/ 100" : undefined} meta={hasHealth ? overview.health_label : "Score unavailable"}
          icon={ShieldCheck} onClick={hasHealth ? () => setHealthOpen(true) : undefined} />
        <MetricCard label="Repositories" value={overview.total_repos} meta="Connected to workspace" icon={GitBranch} />
        <MetricCard label="Analyzed" value={overview.analyzed_repos_count} unit={"/ " + overview.total_repos}
          meta="Repositories with analysis" icon={Activity} />
        <MetricCard label="Critical findings" value={analyzed ? overview.critical_findings_count : "—"}
          meta={analyzed ? overview.warning_findings_count + " warnings reported" : "No analysis available"}
          className={overview.critical_findings_count > 0 && analyzed ? "border-[var(--cd-risk)]/40" : undefined} />
      </section>

      {overview.repos.length > 0 && (
        <section className="rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)]">
          <div className="flex flex-wrap items-start justify-between gap-2 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--cd-ink)]">Repositories</h2>
              <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Select a repository to inspect its architecture and Lab activity.</p>
            </div>
            <Link to="/repositories" className="inline-flex items-center gap-1 text-sm font-medium text-[var(--cd-accent)] hover:underline">
              View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--cd-border-soft)] border-t border-[var(--cd-border-soft)]">
            {overview.repos.map((repo) => {
              const status = analysisStatus(repo.latest_analysis_status);
              const hasScore = repo.health_score != null;
              return (
                <div key={repo.id} className={"flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3" + (selectedRepo?.id === repo.id ? " bg-[var(--cd-accent-soft)]/40" : "")}>
                  <button type="button" onClick={() => onSelectRepo(repo)} aria-pressed={selectedRepo?.id === repo.id}
                    className="min-w-0 flex-1 cursor-pointer rounded-md text-left focus-visible:outline-2 focus-visible:outline-[var(--cd-accent)]">
                    <span className="block break-words text-sm font-semibold text-[var(--cd-ink)]">{repo.name}{selectedRepo?.id === repo.id && <span className="ml-2 text-xs font-medium text-[var(--cd-accent)]">Selected</span>}</span>
                    <span className="mt-0.5 block break-all font-mono text-xs text-[var(--cd-ink-faint)]">{repo.full_name}</span>
                  </button>
                  <StatusBadge status={status.status} label={status.label} />
                  <span className="w-16 text-right font-mono text-sm text-[var(--cd-ink-soft)]" aria-label="Repository health score">
                    {hasScore ? repo.health_score + "/100" : <span title="Health score unavailable">—</span>}
                  </span>
                  <Link to={"/repositories/" + repo.id} className="rounded-md px-1 text-sm font-medium text-[var(--cd-accent)] hover:underline">
                    {repo.latest_analysis_status === "completed" ? "Open" : "Analysis"} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section className="min-w-0 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--cd-ink)]">Recent activity</h2>
            <Link to="/activity" className="text-sm font-medium text-[var(--cd-accent)] hover:underline">View activity</Link>
          </div>
          {activities.length ? (
            <ul className="mt-3 divide-y divide-[var(--cd-border-soft)]">
              {activities.slice(0, 5).map((item, index) => (
                <li key={item.timestamp + ":" + index} className="py-3">
                  <p className="break-words text-sm text-[var(--cd-ink)]">{item.text}</p>
                  <time dateTime={item.timestamp} className="mt-1 block font-mono text-xs text-[var(--cd-ink-faint)]">{formatTime(item.timestamp)}</time>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-[var(--cd-ink-soft)]">No recent workspace activity reported.</p>}
        </section>

        <section className="min-w-0 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--cd-ink)]">Findings &amp; recommendations</h2>
            <Link to="/findings" className="text-sm font-medium text-[var(--cd-accent)] hover:underline">View findings</Link>
          </div>
          {openIssues.length ? (
            <ul className="mt-3 divide-y divide-[var(--cd-border-soft)]">
              {openIssues.slice(0, 3).map((issue) => (
                <li key={issue.id}>
                  <Link to={"/findings/" + issue.id} className="block py-3 hover:text-[var(--cd-accent)]">
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={issue.severity === "critical" ? "critical" : issue.severity === "warning" ? "warning" : "info"} label={issue.severity} />
                      <span className="text-xs text-[var(--cd-ink-faint)]">{issue.repo_name}</span>
                    </span>
                    <span className="mt-1 block break-words text-sm font-medium text-[var(--cd-ink)]">{issue.title || issue.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-[var(--cd-ink-soft)]">{analyzed ? "No open findings reported." : "Findings will appear after analysis."}</p>}
          {recommendations.length > 0 && (
            <div className="mt-3 border-t border-[var(--cd-border-soft)] pt-3">
              <p className="text-xs font-medium text-[var(--cd-ink-faint)]">Recommendation · {recommendations[0].repo_name}</p>
              <p className="mt-1 break-words text-sm text-[var(--cd-ink)]">{recommendations[0].recommendation}</p>
            </div>
          )}
        </section>
        {selectedRepo && <WorkspaceLabActivity orgId={overview.organization_id} repoId={selectedRepo.id} repoName={selectedRepo.name} />}
        <section className="min-w-0 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2 className="text-base font-semibold text-[var(--cd-ink)]">Health breakdown</h2><p className="mt-1 text-xs text-[var(--cd-ink-faint)]">Overview estimates from the workspace snapshot</p></div>
            {hasHealth && <button type="button" onClick={() => setHealthOpen(true)} className="cursor-pointer text-sm font-medium text-[var(--cd-accent)] hover:underline">Inspect metrics</button>}
          </div>
          {hasHealth ? (
            <dl className="mt-4 space-y-3">
              {breakdown.map(([label, value]) => (
                <div key={label}>
                  <div className="flex justify-between gap-2 text-sm">
                    <dt className="text-[var(--cd-ink-soft)]">{label}</dt>
                    <dd className="font-mono text-[var(--cd-ink)]">{value == null ? "Unavailable" : value + "/100"}</dd>
                  </div>
                  {value != null && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--cd-sunken)]" aria-hidden="true">
                    <div className="h-full rounded-full bg-[var(--cd-accent)]" style={{ width: Math.max(0, Math.min(100, value)) + "%" }} />
                  </div>}
                </div>
              ))}
            </dl>
          ) : <p className="mt-4 text-sm text-[var(--cd-ink-soft)]">Health metrics unavailable.</p>}
          <button type="button" onClick={onAbout} className="mt-4 cursor-pointer text-sm font-medium text-[var(--cd-accent)] hover:underline">About architecture intelligence</button>
        </section>
      </div>

      <Dialog open={healthOpen} onOpenChange={setHealthOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Workspace health metrics</DialogTitle>
            <DialogDescription>Values and estimates from the latest organization overview.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 p-5">
            <p className="font-mono text-2xl font-semibold text-[var(--cd-ink)]">{overview.health_score}/100</p>
            <dl className="divide-y divide-[var(--cd-border-soft)]">
              {breakdown.map(([label, value]) => (
                <div key={label} className="flex justify-between py-2 text-sm text-[var(--cd-ink-soft)]">
                  <dt>{label}</dt><dd className="font-mono text-[var(--cd-ink)]">{value == null ? "Unavailable" : value + "/100"}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-[var(--cd-ink-faint)]">{formatTime(overview.last_snapshot_iso)}</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

