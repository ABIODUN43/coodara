import { useEffect, useState } from "react";
import { AlertCircle, FlaskConical, Plus, Sliders, Sparkles, X } from "lucide-react";
import type { HypothesisCreateRequest, HypothesisStatus } from "@/types/lab";

export interface HypothesisPrefillData {
  findingId?: string;
  findingTitle?: string;
  findingCategory?: string;
  primaryComponent?: string;
  severity?: string;
  // What-If Simulation Handoff Fields
  source?: "finding" | "what-if";
  simulationId?: string;
  proposedChange?: string;
  interventionType?: string;
  simulationSummary?: string;
  directImpactCount?: number;
  indirectImpactCount?: number;
  boundariesCount?: number;
  instabilityDelta?: number;
  recommendedPattern?: string;
}

interface HypothesisModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: HypothesisCreateRequest) => Promise<void>;
  prefillData?: HypothesisPrefillData | null;
}

export function HypothesisModal({
  isOpen,
  onClose,
  onSubmit,
  prefillData,
}: HypothesisModalProps) {
  const [title, setTitle] = useState("");
  const [question, setQuestion] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<HypothesisStatus>("DRAFT");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prefillData?.source === "what-if" || prefillData?.simulationId) {
      const comp = prefillData.primaryComponent || "target component";
      const intervention = prefillData.interventionType
        ? prefillData.interventionType.replace(/_/g, " ")
        : prefillData.proposedChange || "architectural intervention";
      setTitle(`Evaluate ${intervention}: ${comp}`);
      setQuestion(
        `Will applying '${intervention}' to ${comp} contain downstream dependencies (${
          prefillData.directImpactCount ?? 0
        } direct, ${prefillData.indirectImpactCount ?? 0} transitive) without exceeding acceptable coupling limits?`
      );
      setDescription(
        `Formulated from deterministic What-If simulation (${prefillData.simulationId || "ephemeral"}).\n` +
        `Target Component: ${comp}\n` +
        `Simulated Impact: ${prefillData.directImpactCount ?? 0} direct, ${prefillData.indirectImpactCount ?? 0} transitive components, ${
          prefillData.boundariesCount ?? 0
        } boundaries crossed.\n` +
        `Instability Delta: ${
          prefillData.instabilityDelta !== undefined
            ? prefillData.instabilityDelta > 0
              ? `+${prefillData.instabilityDelta}`
              : `${prefillData.instabilityDelta}`
            : "0"
        }.\n` +
        `Recommended Pattern: ${prefillData.recommendedPattern || "Port/Adapter decoupling"}.\n` +
        `Static AST call-graph simulation results carried as baseline empirical evidence.`
      );
      setStatus("READY");
    } else if (prefillData?.findingTitle) {
      setTitle(`Remediate finding: ${prefillData.findingTitle}`);
      setQuestion(
        `Will addressing ${prefillData.findingCategory || "structural risk"} in ${
          prefillData.primaryComponent || "target component"
        } reduce coupling without increasing latency?`
      );
      setDescription(
        `Investigating architectural violation detected in finding ${prefillData.findingId || ""}. Severity: ${
          prefillData.severity || "medium"
        }. Grounded in static AST analysis.`
      );
      setStatus("READY");
    } else {
      setTitle("");
      setQuestion("");
      setDescription("");
      setStatus("DRAFT");
    }
  }, [prefillData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please provide a hypothesis title.");
      return;
    }
    if (!question.trim()) {
      setError("Please provide a falsifiable engineering question.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        title: title.trim(),
        question: question.trim(),
        description: description.trim() || undefined,
        status,
      });
      onClose();
    } catch (err: unknown) {
      const msg = (err as Error)?.message || "Failed to create hypothesis.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl rounded-2xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer absolute top-4 right-4 rounded-lg p-1.5 text-[var(--cd-ink-faint)] hover:text-[var(--cd-ink)] hover:bg-[var(--cd-sunken)] transition-colors"
          aria-label="Close dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-1 mb-5">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[var(--cd-accent)]" />
            <h2 className="text-base font-bold text-[var(--cd-ink)]">
              Formulate Architectural Hypothesis
            </h2>
          </div>
          <p className="text-xs text-[var(--cd-ink-soft)]">
            State a falsifiable engineering proposition to evaluate trade-offs before executing code changes.
          </p>
        </div>

        {prefillData?.source === "what-if" || prefillData?.simulationId ? (
          <div className="mb-4 rounded-lg border border-purple-500/30 bg-purple-500/10 p-3 text-xs text-purple-900 dark:text-purple-200 flex items-start gap-2.5">
            <FlaskConical className="h-4 w-4 text-purple-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold">Context from What-If Simulation:</span>
                <span className="font-mono text-[11px] font-bold text-purple-700 dark:text-purple-300">
                  {prefillData.simulationId || "Deterministic AST Run"}
                </span>
              </div>
              <div className="text-[11px] text-[var(--cd-ink-soft)] font-sans">
                {prefillData.simulationSummary || prefillData.findingTitle}
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] pt-1">
                <span className="rounded bg-[var(--cd-surface)] px-1.5 py-0.5 border border-[var(--cd-border-soft)]">
                  Target: <strong>{prefillData.primaryComponent || "Component"}</strong>
                </span>
                <span className="rounded bg-[var(--cd-surface)] px-1.5 py-0.5 border border-[var(--cd-border-soft)] text-rose-600">
                  {prefillData.directImpactCount ?? 0} Direct Deps
                </span>
                <span className="rounded bg-[var(--cd-surface)] px-1.5 py-0.5 border border-[var(--cd-border-soft)] text-amber-600">
                  {prefillData.indirectImpactCount ?? 0} Transitive Deps
                </span>
                {prefillData.boundariesCount !== undefined && (
                  <span className="rounded bg-[var(--cd-surface)] px-1.5 py-0.5 border border-[var(--cd-border-soft)] text-purple-600">
                    {prefillData.boundariesCount} Boundaries
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : prefillData?.findingTitle ? (
          <div className="mb-4 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3 text-xs text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Context from Finding: {prefillData.findingTitle}</span>
              {prefillData.primaryComponent && (
                <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 mt-0.5">
                  Target component: {prefillData.primaryComponent}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--cd-ink)]">
              Hypothesis Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Decouple billing module from authentication layer"
              className="w-full rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-2 text-xs text-[var(--cd-ink)] focus:outline-none focus:border-[var(--cd-accent)]"
              required
            />
          </div>

          {/* Falsifiable Question */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--cd-ink)]">
                Falsifiable Engineering Question <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] text-[var(--cd-ink-faint)]">
                Must be testable against baseline
              </span>
            </div>
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Will splitting the shared authentication component reduce coupling between the API and frontend without introducing additional critical dependencies?"
              className="w-full rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-2 font-mono text-xs text-[var(--cd-ink)] focus:outline-none focus:border-[var(--cd-accent)]"
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--cd-ink)]">
              Background & Architectural Rationale
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the current architectural bottleneck, affected boundaries, and why this hypothesis was raised..."
              className="w-full rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-2 text-xs text-[var(--cd-ink)] focus:outline-none focus:border-[var(--cd-accent)]"
            />
          </div>

          {/* Initial Status */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--cd-ink)]">
              Initial Lifecycle State
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as HypothesisStatus)}
              className="w-full rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-2 text-xs text-[var(--cd-ink)] focus:outline-none focus:border-[var(--cd-accent)]"
            >
              <option value="DRAFT">DRAFT (Formulating problem and boundaries)</option>
              <option value="READY">READY (Ready for intervention design and experiments)</option>
            </select>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--cd-border-soft)]">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg px-4 py-2 text-xs font-medium text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-[var(--cd-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--cd-accent-hover)] transition-colors shadow-xs disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>{isSubmitting ? "Creating..." : "Save Hypothesis"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
