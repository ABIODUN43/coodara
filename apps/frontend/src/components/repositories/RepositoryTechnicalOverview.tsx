import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { getArchitecture, getArchitectureInsights } from "@/api/architecture";
import { WorkspaceLabActivity } from "@/components/dashboard/WorkspaceLabActivity";
import { boundaryClassification } from "@/lib/architectureBoundary";
import type { ArchitectureIssue, ArchitectureResponse } from "@/types/architecture";
import type { Analysis } from "@/types/analysis";
import { repositoryDate, repositoryStatus, severityGroup } from "./repositoryPresentation";

interface Props {
  orgId: string;
  repoId: string;
  repoName: string;
  history: Analysis[];
  historyUnavailable?: boolean;
}

interface Snapshot {
  key: string;
  architecture: ArchitectureResponse | null;
  findings: ArchitectureIssue[] | null;
}

const panel = "min-w-0 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] p-5";
const link = "inline-flex items-center gap-1 text-sm font-medium text-[var(--cd-accent)] hover:underline";

export function RepositoryTechnicalOverview({ orgId, repoId, repoName, history, historyUnavailable }: Props) {
  const latestCompleted = history.find((a) => a.status === "completed");
  const key = [orgId, repoId, history[0]?.id, history[0]?.status].join(":");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      getArchitecture(orgId, repoId),
      getArchitectureInsights(orgId, repoId),
    ]).then(([architecture, findings]) => {
      if (!cancelled) setSnapshot({
        key,
        architecture: architecture.status === "fulfilled" ? architecture.value : null,
        findings: findings.status === "fulfilled" ? findings.value.items : null,
      });
    });
    return () => { cancelled = true; };
  }, [orgId, repoId, key, attempt]);

  const current = snapshot?.key === key ? snapshot : null;
  const architecture = current?.architecture;
  const edges = architecture?.graph?.edges;
  const nodes = architecture?.graph?.nodes;
  const counts = edges?.reduce((acc, edge) => {
    acc[boundaryClassification(edge)]++;
    return acc;
  }, { violation: 0, intentional: 0, untracked: 0, unknown: 0, inferred: 0 });
  const findings = current?.findings?.slice().sort((a, b) => {
    const rank = { risk: 0, warning: 1, info: 2, unknown: 3 };
    return rank[severityGroup(a.severity)] - rank[severityGroup(b.severity)];
  });
  const architectureUrl = `/architecture?orgId=${encodeURIComponent(orgId)}&repoId=${encodeURIComponent(repoId)}`;

  return <div className="mb-5 space-y-4">
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h2 className="text-base font-semibold text-[var(--cd-ink)]">Architecture overview</h2>
            <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Latest available repository snapshot</p></div>
          <Link to={architectureUrl} className={link}>Open map <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        {!current ? <p role="status" className="mt-4 text-sm text-[var(--cd-ink-soft)]">Loading architecture…</p>
          : !architecture ? <p role="status" className="mt-4 text-sm text-[var(--cd-ink-soft)]">Architecture unavailable.{" "}
            <button type="button" className="text-[var(--cd-accent)] underline" onClick={() => setAttempt((n) => n + 1)}>Retry</button></p>
          : <>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[["Components", nodes?.length], ["Dependencies", edges?.length],
                ["Health score", architecture.summary?.health_score]].map(([label, value]) =>
                <div key={label} className="rounded-md border border-[var(--cd-border-soft)] bg-[var(--cd-sunken)] p-3">
                  <dt className="text-xs text-[var(--cd-ink-soft)]">{label}</dt>
                  <dd className="mt-1 font-mono text-lg font-semibold text-[var(--cd-ink)]">{value == null ? "Unavailable" : label === "Health score" ? `${value}/100` : value.toLocaleString()}</dd>
                </div>)}
            </dl>
            {counts && <div className="mt-4">
              <h3 className="text-xs font-semibold text-[var(--cd-ink-soft)]">Boundary classification</h3>
              <p className="mt-1 text-sm text-[var(--cd-ink)]">{counts.violation} violating · {counts.intentional} intentional · {counts.untracked} untracked · {counts.unknown} unknown{counts.inferred > 0 && ` · ${counts.inferred} inferred`}</p>
            </div>}
            {counts && counts.violation > 0 && <ul className="mt-3 space-y-2">
              {edges?.filter((edge) => boundaryClassification(edge) === "violation").slice(0, 3).map((edge) =>
                <li key={edge.id} className="break-all text-xs text-[var(--cd-ink-soft)]">
                  <span className="font-mono">{edge.source} → {edge.target}</span>{edge.rationale && <p className="mt-1 break-words">{edge.rationale}</p>}
                </li>)}
            </ul>}
          </>}
      </section>
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h2 className="text-base font-semibold text-[var(--cd-ink)]">Architecture findings</h2>
            <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Reported insights, highest severity first</p></div>
          <Link className={link} to={architectureUrl}>Explore <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        {!current ? <p role="status" className="mt-4 text-sm text-[var(--cd-ink-soft)]">Loading findings…</p>
          : !findings || (!architecture && findings.length === 0) ? <p role="status" className="mt-4 text-sm text-[var(--cd-ink-soft)]">Findings unavailable.{" "}
            <button type="button" className="text-[var(--cd-accent)] underline" onClick={() => setAttempt((n) => n + 1)}>Retry</button></p>
          : findings.length === 0 ? <p className="mt-4 text-sm text-[var(--cd-ink-soft)]">No architecture insights reported.</p>
          : <ul className="mt-3 divide-y divide-[var(--cd-border-soft)]">
            {findings.slice(0, 5).map((finding) => <li key={finding.id} className="py-3">
              <span className={`text-xs font-semibold ${severityGroup(finding.severity) === "risk" ? "text-[var(--cd-risk)]" : severityGroup(finding.severity) === "warning" ? "text-[var(--cd-warn)]" : "text-[var(--cd-ink-soft)]"}`}>{finding.severity}</span>
              <p className="mt-1 break-words text-sm font-medium text-[var(--cd-ink)]">{finding.title}</p>
              {finding.description && <p className="mt-1 break-words text-xs text-[var(--cd-ink-soft)]">{finding.description}</p>}
            </li>)}
          </ul>}
      </section>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <h2 className="text-base font-semibold text-[var(--cd-ink)]">Recent analysis activity</h2>
        <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Latest completed analysis</p>
        <p className="mt-2 font-mono text-sm text-[var(--cd-ink)]">{latestCompleted ? repositoryDate(latestCompleted.completed_at) : "Unavailable in recent history"}</p>
        {history.length > 0 ? <ul className="mt-3 divide-y divide-[var(--cd-border-soft)]">
          {history.slice(0, 4).map((analysis) => <li key={analysis.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm text-[var(--cd-ink-soft)]">
            <span>Analysis #{analysis.id} · {repositoryStatus(analysis.status)}</span>
            <span className="font-mono text-xs">{repositoryDate(analysis.status === "completed" ? analysis.completed_at : analysis.updated_at)}</span>
          </li>)}
        </ul> : <p className="mt-3 text-sm text-[var(--cd-ink-soft)]">{historyUnavailable ? "Analysis history unavailable." : "No analyses recorded."}</p>}
        <Link className={link + " mt-3"} to={`/reports?repoId=${encodeURIComponent(repoId)}`}>Repository reports <ArrowRight size={14} aria-hidden="true" /></Link>
      </section>
      <WorkspaceLabActivity orgId={Number(orgId)} repoId={Number(repoId)} repoName={repoName} />
    </div>
  </div>;
}
