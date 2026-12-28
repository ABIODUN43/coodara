import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { getLabOverview, listExperiments } from "@/api/lab";
import { ProvenanceBadge } from "@/components/ui/status-badge";
import type { Experiment, LabOverviewResponse } from "@/types/lab";

interface LabActivityState {
  key: string;
  overview: LabOverviewResponse | null;
  experiments: Experiment[] | null;
  loading: boolean;
}

export function WorkspaceLabActivity({ orgId, repoId, repoName }: {
  orgId: number;
  repoId: number;
  repoName: string;
}) {
  const key = orgId + ":" + repoId;
  const [state, setState] = useState<LabActivityState | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ key, overview: null, experiments: null, loading: true });
    void Promise.allSettled([
      getLabOverview(orgId, repoId),
      listExperiments(orgId, repoId),
    ]).then(([overview, experiments]) => {
      if (cancelled) return;
      setState({
        key,
        overview: overview.status === "fulfilled" ? overview.value : null,
        experiments: experiments.status === "fulfilled" ? experiments.value : null,
        loading: false,
      });
    });
    return () => { cancelled = true; };
  }, [key, orgId, repoId, attempt]);

  const current = state?.key === key ? state : null;
  const base = "/lab?repoId=" + repoId + "&tab=";
  const experiment = current?.experiments?.slice().sort(
    (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at),
  )[0];
  const evidence = current?.overview?.recent_evidence?.[0];
  const decision = current?.overview?.recent_decisions?.[0];

  return (
    <section className="min-w-0 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[var(--cd-ink)]">Architecture Lab</h2>
          <p className="mt-1 text-sm text-[var(--cd-ink-soft)]">Recent work for {repoName}</p>
        </div>
        <Link className="inline-flex items-center gap-1 text-sm font-medium text-[var(--cd-accent)] hover:underline" to={base + "overview"}>
          Open Lab <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      {!current || current.loading ? (
        <p role="status" className="mt-4 text-sm text-[var(--cd-ink-soft)]">Loading Lab activity…</p>
      ) : (
        <>
          {(!current.overview || !current.experiments) && (
            <div role="status" className="mt-3 text-sm text-[var(--cd-ink-soft)]">
              Some Lab activity is unavailable.{" "}
              <button type="button" className="font-medium text-[var(--cd-accent)] hover:underline" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
            </div>
          )}
          <div className="mt-4 divide-y divide-[var(--cd-border-soft)]">
            <LabRow label="Experiment" to={base + "experiments"} value={current.experiments ? experiment?.name ?? "No experiments yet" : "Unavailable"} />
            <LabRow label="Evidence" to={base + "evidence"} value={current.overview ? evidence?.subject ?? "No evidence recorded" : "Unavailable"}
              badge={evidence && <ProvenanceBadge category={evidence.category} />} />
            <LabRow label="Decision" to={base + "decisions"} value={current.overview ? decision?.rationale ?? "No decisions recorded" : "Unavailable"} />
          </div>
        </>
      )}
    </section>
  );
}

function LabRow({ label, value, to, badge }: {
  label: string;
  value: string;
  to: string;
  badge?: React.ReactNode;
}) {
  return (
    <Link to={to} className="flex items-start justify-between gap-3 rounded-sm py-3 text-sm hover:text-[var(--cd-accent)] focus-visible:outline-2 focus-visible:outline-[var(--cd-accent)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--cd-ink-faint)]">{label}{badge}</div>
        <p className="mt-1 break-words text-[var(--cd-ink)]">{value}</p>
      </div>
      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[var(--cd-ink-faint)]" aria-hidden="true" />
    </Link>
  );
}

