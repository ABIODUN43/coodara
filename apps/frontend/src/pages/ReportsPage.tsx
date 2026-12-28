import { useState, useEffect, useMemo, useRef, useLayoutEffect, useCallback } from "react";
import {
  FileText,
  Printer,
  Download,
  Copy,
  Check,
  Building2,
  GitBranch,
  Layers,
  BarChart3,
  Calendar,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  ChevronRight,
  Info,
  ArrowRight,
  Code2,
  Play,
  RefreshCw,
} from "lucide-react";
import { useDashboardOverview } from "@/hooks/useDashboardOverview";

function formatOverviewScore(score: number | null) {
  return score == null ? "Unavailable" : `${score}/100`;
}

function formatReportPercent(score: number | null) {
  return score == null ? "Unavailable" : `${score}%`;
}
import { useProject } from "@/context/ProjectContext";
import { startAnalysis, getAnalysis } from "@/api/analyses";
import {
  fetchArchitectureReport,
  downloadArchitectureReportMarkdown,
} from "@/api/architecture";
import type { ArchitectureReportResponse } from "@/types/architecture";
import { Link, useSearchParams } from "react-router-dom";

export function ReportsPage() {
  const { activeProject } = useProject();
  const data = useDashboardOverview();
  const [searchParams] = useSearchParams();
  const requestedRepo = Number(searchParams.get("repoId")) || null;
  const appliedRequest = useRef<string | null>(null);

  // Mode switcher: "repository" (Canonical Architecture Report) or "portfolio" (Legacy Org Overview)
  const [reportMode, setReportMode] = useState<"repository" | "portfolio">("repository");

  // Repository-specific report state
  const [selectedRepoId, setSelectedRepoId] = useState<number | null>(null);
  const [rawReport, setRawReport] = useState<ArchitectureReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState<boolean>(false);
  const [reportError, setReportError] = useState<string | null>(null);

  // Analysis triggering and progress state
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [analysisStatusText, setAnalysisStatusText] = useState<string>("");

  // Portfolio view sub-tabs
  const [selectedPortfolioTab, setSelectedPortfolioTab] = useState<string>("executive");

  // Copy / Download state
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedMermaid, setCopiedMermaid] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);

  // Safe guarded data fallbacks
  const allIssues = useMemo(() => data.allIssues ?? [], [data.allIssues]);
  const repos = useMemo(() => (data.repos ?? []).filter(
    (repo) => String(repo.organization_id) === String(activeProject?.id)
  ), [data.repos, activeProject?.id]);
  const repoData = useMemo(() => data.repoData ?? [], [data.repoData]);
  const technologies = useMemo(() => data.technologies ?? [], [data.technologies]);

  // Canonical report normalization to guarantee all arrays and nested objects are defined
  const report = useMemo(() => {
    if (!rawReport) return null;
    return {
      ...rawReport,
      meta: {
        ...rawReport.meta,
        total_loc: rawReport.meta?.total_loc ?? 0,
        total_files: rawReport.meta?.total_files ?? 0,
        total_classes: rawReport.meta?.total_classes ?? 0,
        total_functions: rawReport.meta?.total_functions ?? 0,
      },
      executive_summary: {
        ...rawReport.executive_summary,
        anti_patterns_detected: rawReport.executive_summary?.anti_patterns_detected ?? [],
        key_architecture_rules: rawReport.executive_summary?.key_architecture_rules ?? [],
      },
      diagram: {
        ...rawReport.diagram,
        subsystems: rawReport.diagram?.subsystems ?? [],
      },
      technology_stack: rawReport.technology_stack ?? [],
      components: (rawReport.components ?? []).map((c) => ({
        ...c,
        responsibilities: c.responsibilities ?? [],
      })),
      dependency_hotspots: rawReport.dependency_hotspots ?? [],
      findings: (rawReport.findings ?? []).map((f) => ({
        ...f,
        affected_components: f.affected_components ?? [],
        evidence: (f.evidence ?? []).map((ev) => ({
          ...ev,
        })),
      })),
      recommendations: rawReport.recommendations ?? [],
      adrs: rawReport.adrs ?? [],
      methodology: {
        ...rawReport.methodology,
        limitations: rawReport.methodology?.limitations ?? [],
      },
    };
  }, [rawReport]);

  // Set default repo selection when repos arrive
  useEffect(() => {
    if (data.loading) return;
    const requestKey = `${activeProject?.id}:${requestedRepo}`;
    if (requestedRepo && appliedRequest.current !== requestKey && repos.some((repo) => repo.id === requestedRepo)) {
      appliedRequest.current = requestKey;
      setSelectedRepoId(requestedRepo);
    } else if (!repos.some((repo) => repo.id === selectedRepoId)) {
      setSelectedRepoId(repos[0]?.id ?? null);
    }
  }, [repos, selectedRepoId, requestedRepo, data.loading, activeProject?.id]);

  const scopeKey = JSON.stringify([activeProject?.id, selectedRepoId, reportMode]);
  const scope = useRef({ key: scopeKey, epoch: 0, active: true });
  if (scope.current.key !== scopeKey) {
    scope.current = { key: scopeKey, epoch: scope.current.epoch + 1, active: scope.current.active };
  }
  const epoch = scope.current.epoch;
  const generation = useRef(0);
  const reportFetchSequence = useRef(0);
  const invalidateGeneration = useCallback(() => { generation.current++; }, []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const polling = useRef<AbortController | null>(null);

  useLayoutEffect(() => {
    const currentScope = scope.current;
    currentScope.active = true;
    setRawReport(null);
    setReportError(null);
    setLoadingReport(false);
    setIsAnalyzing(false);
    setAnalysisProgress(0);
    setAnalysisStatusText("");
    return () => {
      currentScope.active = false;
      invalidateGeneration();
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      polling.current?.abort();
      polling.current = null;
    };
  }, [epoch, invalidateGeneration]);

  // Fetch the current repository report independently of a generation request.
  useEffect(() => {
    if (reportMode !== "repository" || !activeProject?.id || !selectedRepoId ||
      !repos.some((repo) => repo.id === selectedRepoId)) return;

    let active = true;
    const fetchGeneration = generation.current;
    const sequence = ++reportFetchSequence.current;
    const current = () => active && scope.current.active && scope.current.epoch === epoch && generation.current === fetchGeneration && reportFetchSequence.current === sequence;
    setLoadingReport(true);
    setReportError(null);
    fetchArchitectureReport(activeProject.id, selectedRepoId)
      .then((res) => {
        if (current()) {
          if (String(res.meta.repository_id) !== String(selectedRepoId) || String(res.meta.organization_id) !== String(activeProject.id))
            throw new Error("Report identity does not match this repository.");
          setRawReport(res);
        }
      })
      .catch((err) => {
        if (current()) {
          setRawReport(null);
          const detail = err?.response?.data?.detail;
          setReportError(typeof detail === "string" ? detail :
            detail?.message || (err instanceof Error ? err.message : "Architecture report unavailable."));
        }
      })
      .finally(() => { if (current()) setLoadingReport(false); });
    return () => { active = false; };
  }, [reportMode, activeProject?.id, selectedRepoId, repos, epoch]);

  const handleAnalyzeAndGenerate = async () => {
    const orgId = activeProject?.id;
    const repoId = selectedRepoId;
    if (!orgId || !repoId || !repos.some((repo) => repo.id === repoId) || isAnalyzing) return;
    const operation = ++generation.current;
    ++reportFetchSequence.current;
    setLoadingReport(false);
    const current = () => scope.current.active && scope.current.epoch === epoch && generation.current === operation;
    const controller = new AbortController();
    polling.current = controller;
    setIsAnalyzing(true);
    setReportError(null);
    setAnalysisProgress(0);
    setAnalysisStatusText("Triggering repository analysis…");
    const finish = () => {
      if (!current()) return;
      setIsAnalyzing(false);
      polling.current = null;
    };
    try {
      const job = await startAnalysis(orgId, repoId);
      if (!current()) return;
      if (!job.id || job.repository_id !== repoId) throw new Error("Analysis job identity is unavailable.");
      let attempts = 0;
      let reportAttempts = 0;
      const poll = async () => {
        if (!current()) return;
        try {
          const status = await getAnalysis(orgId, repoId, job.id, controller.signal);
          if (!current()) return;
          if (status.id !== job.id || status.repository_id !== repoId) {
            throw new Error("Analysis job identity does not match this repository.");
          }
          setAnalysisProgress(status.progress ?? 0);
          if (status.status === "completed") {
            setAnalysisStatusText("Compiling architecture report…");
            setLoadingReport(true);
            let result: ArchitectureReportResponse;
            try {
              result = await fetchArchitectureReport(orgId, repoId, job.id);
            } catch (err) {
              if (!current()) return;
              const response = (err as { response?: { status?: number } }).response;
              if (response?.status === 409 && ++reportAttempts < 30) {
                setAnalysisStatusText("Waiting for architecture snapshot…");
                timer.current = setTimeout(poll, 2000);
                return;
              }
              throw new Error(response?.status === 424 ? "Architecture snapshot generation failed." :
                response?.status === 409 ? "Timed out waiting for the architecture snapshot." :
                "Architecture report is unavailable.");
            }
            if (!current()) return;
            if (String(result.meta.repository_id) !== String(repoId) ||
              String(result.meta.organization_id) !== String(orgId) || result.meta.analysis_job_id !== job.id) {
              throw new Error("The latest report belongs to a different analysis. Refresh the report.");
            }
            ++reportFetchSequence.current;
            setRawReport(result);
            setLoadingReport(false);
            finish();
            void data.refreshOverview();
          } else if (status.status === "failed" || status.status === "cancelled") {
            setReportError(status.status === "cancelled" ? "Analysis was cancelled." :
              status.error_message || "Analysis failed. Please check repository settings and retry.");
            finish();
          } else if (["pending", "queued", "running"].includes(status.status)) {
            setAnalysisStatusText(`Analysis ${status.status} (${status.progress ?? 0}%)…`);
            if (++attempts >= 300) throw new Error("Timed out waiting for analysis completion.");
            timer.current = setTimeout(poll, 2000);
          } else {
            throw new Error("Unrecognized analysis status.");
          }
        } catch (err) {
          if (!current()) return;
          setLoadingReport(false);
          setReportError(err instanceof Error ? err.message : "Failed to retrieve analysis or report.");
          finish();
        }
      };
      timer.current = setTimeout(poll, 2000);
    } catch (err) {
      if (!current()) return;
      setReportError(err instanceof Error ? err.message : "Failed to initiate analysis.");
      finish();
    }
  };

  const reportDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadMarkdown = async () => {
    if (!activeProject?.id || !selectedRepoId || !report) return;
    try {
      setDownloading(true);
      await downloadArchitectureReportMarkdown(
        activeProject.id,
        selectedRepoId,
        report.meta.repository_name
      );
    } catch (err) {
      console.error("Failed to download markdown report", err);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyMarkdown = () => {
    if (reportMode === "repository" && report) {
      void navigator.clipboard.writeText(report.markdown_content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return;
    }

    // Portfolio copy fallback
    const md = `# Coodara Architecture Health Audit Report
**Organization**: ${activeProject?.name ?? "Coodara Organization"}
**Date**: ${reportDate}
**Overall Architecture Score**: ${data.healthScore == null ? "Unavailable" : `${data.healthScore}/100 (${data.healthLabel ?? "Label unavailable"})`}
**Monitored Repositories**: ${data.totalRepos} (${data.analyzedReposCount} analyzed)
**Codebase Volume**: ${data.totalLoc.toLocaleString()} LOC | ${data.totalFiles} files | ${data.totalClasses} classes | ${data.totalFunctions} functions

## Structural Metrics
- Maintainability Index: ${formatOverviewScore(data.healthBreakdown.maintainability)}
- Complexity Score: ${formatOverviewScore(data.healthBreakdown.complexity)}
- Coupling Factor: ${formatOverviewScore(data.healthBreakdown.coupling)}
- Modularity Score: ${formatOverviewScore(data.healthBreakdown.modularity)}

## Identified Risks (${allIssues.length} total)
${
  allIssues.length === 0
    ? "- No critical architectural risks or circular dependencies detected."
    : allIssues
        .map(
          (i) =>
            `- [${i.issue.severity.toUpperCase()}] ${i.repoName} (${i.issue.type}): ${
              i.issue.title || i.issue.description
            }`
        )
        .join("\n")
}

## Detected Technologies
${technologies
  .map((t) => `- ${t.name} (${t.count} repositories, ${Math.round(t.confidence * 100)}% conf)`)
  .join("\n")}

Generated by Coodara Architecture Intelligence.`;

    void navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyMermaid = () => {
    if (!report?.diagram?.mermaid_code) return;
    void navigator.clipboard.writeText(report.diagram.mermaid_code);
    setCopiedMermaid(true);
    setTimeout(() => setCopiedMermaid(false), 2000);
  };

  if (data.loading) {
    return (
      <div className="flex h-64 items-center justify-center text-[13px] text-[var(--cd-ink-soft)]">
        Compiling architecture reports...
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[var(--cd-bg)] p-4 sm:p-6 space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--cd-border-soft)] pb-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--cd-accent-soft)] text-[var(--cd-accent)]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[20px] font-semibold text-[var(--cd-ink)]">
                Architecture Intelligence Reports
              </h1>
              <span className="rounded-full bg-[var(--cd-sunken)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--cd-ink-soft)]">
                {activeProject?.name ?? "Organization"}
              </span>
            </div>
            <p className="text-[12px] text-[var(--cd-ink-faint)]">
              Durable engineering artifacts, dependency topology, grounded evidence, and refactoring scorecards.
            </p>
          </div>
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-2">
          {reportMode === "repository" && report && (
            <button
              onClick={handleDownloadMarkdown}
              disabled={downloading}
              className="cursor-pointer flex items-center gap-1.5 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] px-3 py-2 text-[12px] font-medium text-[var(--cd-ink)] shadow-sm hover:bg-[var(--cd-sunken)] transition-colors disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-[var(--cd-accent)]" />
              {downloading ? "Downloading..." : "Download Markdown (.md)"}
            </button>
          )}

          <button
            onClick={handleCopyMarkdown}
            className="cursor-pointer flex items-center gap-1.5 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] px-3 py-2 text-[12px] font-medium text-[var(--cd-ink)] shadow-sm hover:bg-[var(--cd-sunken)] transition-colors"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[var(--cd-good)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied Markdown" : "Copy Markdown"}
          </button>

          <button
            onClick={handlePrint}
            className="cursor-pointer flex items-center gap-1.5 rounded-lg bg-[var(--cd-accent)] px-3.5 py-2 text-[12px] font-medium text-white shadow-sm hover:bg-[var(--cd-accent-hover)] transition-colors"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Surface Mode Toggle & Repository Selector (Print Hidden) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--cd-surface)] border border-[var(--cd-border)] rounded-xl p-3 print:hidden">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setReportMode("repository")}
            className={`cursor-pointer px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-all ${
              reportMode === "repository"
                ? "bg-[var(--cd-accent)] text-white shadow-sm"
                : "text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)]"
            }`}
          >
            Repository Architecture Report
          </button>
          <button
            onClick={() => setReportMode("portfolio")}
            className={`cursor-pointer px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-all ${
              reportMode === "portfolio"
                ? "bg-[var(--cd-accent)] text-white shadow-sm"
                : "text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)]"
            }`}
          >
            Portfolio Overview
          </button>
        </div>

        {reportMode === "repository" && (
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-[var(--cd-ink-soft)]">Target Repository:</span>
            <select
              value={selectedRepoId ?? ""}
              onChange={(e) => setSelectedRepoId(Number(e.target.value))}
              className="rounded-lg border border-[var(--cd-border)] bg-[var(--cd-bg)] px-3 py-1.5 text-[12px] font-medium text-[var(--cd-ink)] shadow-sm focus:outline-none focus:ring-1 focus:ring-[var(--cd-accent)]"
            >
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODE 1: REPOSITORY ARCHITECTURE REPORT                                    */}
      {/* ========================================================================= */}
      {reportMode === "repository" && (
        <>
          {loadingReport && (
            <div className="rounded-2xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-12 text-center text-[13px] text-[var(--cd-ink-soft)] shadow-sm">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--cd-accent)] mb-3" />
              <div>Aggregating canonical architecture snapshot, metrics, and dependency graphs...</div>
            </div>
          )}

          {isAnalyzing && (
            <div className="rounded-2xl border border-[var(--cd-accent)] bg-[var(--cd-surface)] p-8 text-center shadow-sm space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cd-accent-soft)] text-[var(--cd-accent)] mx-auto">
                <RefreshCw className="h-6 w-6 animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--cd-ink)]">
                  Analyzing Codebase & Compiling Report
                </h3>
                <p className="text-[12.5px] text-[var(--cd-ink-soft)] max-w-md mx-auto">
                  {analysisStatusText || "Coodara is parsing codebase AST nodes, computing coupling metrics, and generating architecture snapshots..."}
                </p>
              </div>
              <div className="max-w-xs mx-auto w-full bg-[var(--cd-sunken)] rounded-full h-2 overflow-hidden border border-[var(--cd-border-soft)]">
                <div
                  className="bg-[var(--cd-accent)] h-full transition-all duration-500 rounded-full"
                  style={{ width: `${Math.max(15, analysisProgress)}%` }}
                />
              </div>
            </div>
          )}

          {reportError && !loadingReport && !isAnalyzing && (
            <div className="rounded-2xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-8 text-center shadow-sm space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cd-sunken)] text-[var(--cd-ink-soft)] mx-auto border border-[var(--cd-border)]">
                <FileText className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--cd-ink)]">
                  No Completed Architecture Analysis Yet
                </h3>
                <p className="text-[13px] text-[var(--cd-ink-soft)] max-w-lg mx-auto">
                  {reportError}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void handleAnalyzeAndGenerate()}
                  className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-[var(--cd-accent)] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[var(--cd-accent-hover)] transition-colors shadow-xs"
                >
                  <Play className="h-3.5 w-3.5" />
                  Analyze & Generate Report
                </button>
                {selectedRepoId && (
                  <Link
                    to={`/repositories/${selectedRepoId}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cd-border)] bg-[var(--cd-surface)] px-3.5 py-2 text-[12px] font-medium text-[var(--cd-ink)] hover:bg-[var(--cd-sunken)] transition-colors"
                  >
                    View Repository Details
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--cd-ink-faint)]" />
                  </Link>
                )}
              </div>
            </div>
          )}

          {report && !loadingReport && (
            <div className="rounded-2xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-6 sm:p-10 shadow-sm print:border-none print:p-0 print:shadow-none space-y-8">
              {/* 1. Header & Metadata */}
              <div className="border-b border-[var(--cd-border-soft)] pb-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--cd-accent)]">
                      Coodara Architecture Intelligence
                    </span>
                    <h2 className="text-2xl font-bold text-[var(--cd-ink)] mt-1">
                      Software Architecture Intelligence Report: {report.meta.repository_name}
                    </h2>
                  </div>

                  <div className="flex flex-col items-end">
                    <span className="text-[11px] font-semibold text-[var(--cd-ink-faint)] uppercase">
                      Overall Health Score
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-3xl font-bold font-mono text-[var(--cd-ink)]">
                        {report.executive_summary.health_score ?? "Unavailable"}
                      </span>
                      {report.executive_summary.health_score != null && <span className="text-sm font-semibold text-[var(--cd-ink-faint)]">/100</span>}
                    </div>
                    <span
                      className={`mt-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase ${
                        report.executive_summary.health_label === "Healthy"
                          ? "bg-[var(--cd-good-soft)] text-[var(--cd-good)]"
                          : "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                      }`}
                    >
                      {report.executive_summary.health_label ?? "Score unavailable"}
                    </span>
                  </div>
                </div>

                {/* Metadata Pills */}
                <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--cd-ink-faint)] pt-2">
                  <span className="flex items-center gap-1 font-medium text-[var(--cd-ink)]">
                    <Building2 className="h-3.5 w-3.5 text-[var(--cd-ink-soft)]" />
                    Organization ID: {report.meta.organization_id}
                  </span>
                  <span>•</span>
                  {report.meta.primary_language && (
                    <>
                      <span className="font-medium text-[var(--cd-ink)]">
                        Language: {report.meta.primary_language}
                      </span>
                      <span>•</span>
                    </>
                  )}
                  {report.meta.commit_sha && (
                    <>
                      <span className="font-mono text-[var(--cd-ink-soft)]">
                        Commit: {report.meta.commit_sha.slice(0, 7)}
                      </span>
                      <span>•</span>
                    </>
                  )}
                  <span>Branch: {report.meta.branch || "main"}</span>
                  <span>•</span>
                  <span>
                    Analyzed: {new Date(report.meta.analyzed_at).toLocaleDateString()}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
                  <div className="rounded-xl bg-[var(--cd-sunken)] p-3">
                    <div className="text-[11px] text-[var(--cd-ink-faint)]">Total Code Volume</div>
                    <div className="text-lg font-bold font-mono text-[var(--cd-ink)]">
                      {report.meta.total_loc.toLocaleString()} LOC
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--cd-sunken)] p-3">
                    <div className="text-[11px] text-[var(--cd-ink-faint)]">Parsed Files</div>
                    <div className="text-lg font-bold font-mono text-[var(--cd-ink)]">
                      {report.meta.total_files} files
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--cd-sunken)] p-3">
                    <div className="text-[11px] text-[var(--cd-ink-faint)]">Classes & Types</div>
                    <div className="text-lg font-bold font-mono text-[var(--cd-ink)]">
                      {report.meta.total_classes} classes
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--cd-sunken)] p-3">
                    <div className="text-[11px] text-[var(--cd-ink-faint)]">Functions & Methods</div>
                    <div className="text-lg font-bold font-mono text-[var(--cd-ink)]">
                      {report.meta.total_functions} fn
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Executive Summary & Architectural Pattern */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-[var(--cd-accent)]" />
                  <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                    1. Executive Architecture Summary & Pattern Classification
                  </h3>
                </div>

                <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cd-border-soft)] pb-3">
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--cd-ink-faint)] uppercase">
                        Detected Architectural Pattern
                      </div>
                      <div className="text-base font-bold text-[var(--cd-ink)]">
                        {report.executive_summary.detected_pattern}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--cd-accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--cd-accent)]">
                        Category: {report.executive_summary.pattern_category}
                      </span>
                      <span className="rounded-full bg-[var(--cd-surface)] border border-[var(--cd-border)] px-3 py-1 text-[11px] font-mono font-bold text-[var(--cd-ink)]">
                        {report.executive_summary.alignment_score}% Alignment
                      </span>
                    </div>
                  </div>

                  <p className="text-[13px] text-[var(--cd-ink-soft)] leading-relaxed">
                    {report.executive_summary.summary_text}
                  </p>

                  {/* Health Breakdown meters */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                    <div>
                      <div className="flex justify-between text-[11px] font-medium text-[var(--cd-ink-faint)] mb-1">
                        <span>Maintainability</span>
                        <span className="font-mono">{formatReportPercent(report.executive_summary.maintainability)}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--cd-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--cd-good)] rounded-full"
                          style={{ width: `${Math.min(100, report.executive_summary.maintainability ?? 0)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-medium text-[var(--cd-ink-faint)] mb-1">
                        <span>Modularity (Cohesion)</span>
                        <span className="font-mono">{formatReportPercent(report.executive_summary.modularity)}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--cd-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--cd-accent)] rounded-full"
                          style={{ width: `${Math.min(100, report.executive_summary.modularity ?? 0)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-medium text-[var(--cd-ink-faint)] mb-1">
                        <span>Coupling Factor</span>
                        <span className="font-mono">{formatReportPercent(report.executive_summary.coupling)}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--cd-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--cd-warn)] rounded-full"
                          style={{ width: `${Math.min(100, report.executive_summary.coupling ?? 0)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-medium text-[var(--cd-ink-faint)] mb-1">
                        <span>Complexity</span>
                        <span className="font-mono">{formatReportPercent(report.executive_summary.complexity)}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--cd-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--cd-ink-soft)] rounded-full"
                          style={{ width: `${Math.min(100, report.executive_summary.complexity ?? 0)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Rules and Anti-patterns */}
                  <div className="pt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--cd-ink-faint)] uppercase mb-2">
                        Governing Architectural Invariants
                      </div>
                      <ul className="space-y-1.5 text-[12px] text-[var(--cd-ink)]">
                        {report.executive_summary.key_architecture_rules.map((rule, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-[var(--cd-accent)] font-bold">•</span>
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="text-[11px] font-semibold text-[var(--cd-ink-faint)] uppercase mb-2">
                        Detected Structural Anti-Patterns
                      </div>
                      {report.executive_summary.anti_patterns_detected.length === 0 ? (
                        <div className="text-[12px] text-[var(--cd-good)] flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>No structural anti-patterns detected.</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {report.executive_summary.anti_patterns_detected.map((ap, idx) => (
                            <span
                              key={idx}
                              className="rounded bg-[var(--cd-warn-soft)] text-[var(--cd-warn)] px-2.5 py-1 text-[11px] font-semibold font-mono"
                            >
                              {ap}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Technology Stack */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-[var(--cd-accent)]" />
                  <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                    2. Technology Stack & Frameworks
                  </h3>
                </div>

                {report.technology_stack.length === 0 ? (
                  <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-4 text-[12px] text-[var(--cd-ink-soft)]">
                    No frameworks or runtime dependencies identified.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {report.technology_stack.map((t, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-3 shadow-xs"
                      >
                        <div className="text-[13px] font-bold text-[var(--cd-ink)]">{t.name}</div>
                        <div className="text-[11px] font-mono text-[var(--cd-ink-faint)] mt-0.5">
                          {t.version ? `v${t.version}` : "version detected"}
                        </div>
                        <div className="mt-2 text-[10.5px] text-[var(--cd-ink-soft)]">
                          Confidence: {Math.round(t.confidence_score * 100)}%
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Architecture Diagram */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-[var(--cd-accent)]" />
                    <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                      3. System Architecture Diagram
                    </h3>
                  </div>
                  <button
                    onClick={handleCopyMermaid}
                    className="cursor-pointer flex items-center gap-1.5 rounded-md border border-[var(--cd-border)] bg-[var(--cd-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)] transition-colors print:hidden"
                  >
                    {copiedMermaid ? <Check className="h-3 w-3 text-[var(--cd-good)]" /> : <Code2 className="h-3 w-3" />}
                    {copiedMermaid ? "Copied Diagram Code" : "Copy Mermaid"}
                  </button>
                </div>

                <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-5 space-y-3">
                  <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-[var(--cd-ink-faint)]">
                    <span>Components: {report.diagram.node_count}</span>
                    <span>•</span>
                    <span>Dependencies: {report.diagram.edge_count}</span>
                    <span>•</span>
                    <span>Subsystems: {report.diagram.subsystems.join(", ") || "General"}</span>
                  </div>

                  <div className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-4 font-mono text-[12px] text-[var(--cd-ink)] overflow-x-auto max-h-72">
                    <pre>{report.diagram.mermaid_code}</pre>
                  </div>
                  <p className="text-[11px] text-[var(--cd-ink-faint)] italic">
                    *The Mermaid syntax above renders as a vector flowchart in the downloaded markdown report and all GitHub/GitLab markdown viewports.*
                  </p>
                </div>
              </div>

              {/* 5. Components & Coupling Topology */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-[var(--cd-accent)]" />
                  <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                    4. Components, Responsibilities & Coupling Topology
                  </h3>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--cd-border)]">
                  <table className="w-full text-left text-[12px]">
                    <thead className="bg-[var(--cd-sunken)] border-b border-[var(--cd-border)] text-[11px] font-bold uppercase text-[var(--cd-ink-faint)]">
                      <tr>
                        <th className="p-3">Component</th>
                        <th className="p-3">Subsystem</th>
                        <th className="p-3">Responsibilities</th>
                        <th className="p-3 text-center">Efferent (Ce)</th>
                        <th className="p-3 text-center">Afferent (Ca)</th>
                        <th className="p-3 text-center">Instability (I)</th>
                        <th className="p-3 text-center">Issues</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cd-border-soft)]">
                      {report.components.map((c) => (
                        <tr key={c.id} className="hover:bg-[var(--cd-sunken)]/50 transition-colors">
                          <td className="p-3 font-semibold text-[var(--cd-ink)]">
                            <div>{c.name}</div>
                            {c.file_path && (
                              <div className="text-[10px] font-mono text-[var(--cd-ink-faint)] truncate max-w-xs">
                                {c.file_path}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-[var(--cd-ink-soft)]">{c.subsystem || "—"}</td>
                          <td className="p-3 text-[var(--cd-ink-soft)] max-w-xs">
                            {c.responsibilities && c.responsibilities.length > 0 ? (
                              <ul className="list-disc list-inside space-y-0.5">
                                {c.responsibilities.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="p-3 text-center font-mono text-[var(--cd-ink)]">
                            {c.efferent_coupling}
                          </td>
                          <td className="p-3 text-center font-mono text-[var(--cd-ink)]">
                            {c.afferent_coupling}
                          </td>
                          <td className="p-3 text-center font-mono font-bold">
                            <span
                              className={`rounded px-1.5 py-0.5 ${
                                c.instability_index > 0.7
                                  ? "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                                  : c.instability_index < 0.3
                                  ? "bg-[var(--cd-good-soft)] text-[var(--cd-good)]"
                                  : "bg-[var(--cd-sunken)] text-[var(--cd-ink)]"
                              }`}
                            >
                              {c.instability_index}
                            </span>
                          </td>
                          <td className="p-3 text-center font-mono">
                            {c.issue_count > 0 ? (
                              <span className="rounded-full bg-[var(--cd-warn-soft)] text-[var(--cd-warn)] px-2 py-0.5 text-[10px] font-bold">
                                {c.issue_count}
                              </span>
                            ) : (
                              <span className="text-[var(--cd-ink-faint)]">0</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 6. Dependency Hotspots & Boundary Violations */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-[var(--cd-accent)]" />
                  <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                    5. Dependency Hotspots & Boundary Violations
                  </h3>
                </div>

                {report.dependency_hotspots.length === 0 ? (
                  <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-4 text-[12px] text-[var(--cd-good)] flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>No boundary violations or unstable dependency hotspots identified.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.dependency_hotspots.map((edge, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 text-[12px] ${
                          edge.boundary_status === "violates_boundary" && edge.boundary_source === "authoritative"
                            ? "border-[var(--cd-warn-soft)] bg-[var(--cd-warn-soft)]/20"
                            : "border-[var(--cd-border)] bg-[var(--cd-sunken)]"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-mono">
                          <span className="font-semibold text-[var(--cd-ink)]">{edge.source}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[var(--cd-ink-faint)]" />
                          <span className="font-semibold text-[var(--cd-ink)]">{edge.target}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          {edge.boundary_status === "violates_boundary" && edge.boundary_source === "authoritative" ? (
                            <span className="rounded bg-[var(--cd-warn)] text-white px-2 py-0.5 text-[10.5px] font-bold uppercase">
                              Boundary Violation
                            </span>
                          ) : (
                            <span className="rounded bg-[var(--cd-sunken)] text-[var(--cd-ink-soft)] px-2 py-0.5 text-[10.5px] font-bold uppercase">
                              {edge.boundary_source === "heuristic" ? `Inferred · ${edge.boundary_status || "unknown"}` :
                                edge.boundary_status === "intentional" ? "Intentional" :
                                edge.boundary_status === "untracked" ? "Untracked" : "Unknown"}
                            </span>
                          )}
                          {edge.rationale && (
                            <span className="text-[11px] text-[var(--cd-ink-soft)] max-w-md">
                              {edge.rationale}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 7. Findings & Evidence */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-[var(--cd-accent)]" />
                  <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                    6. Architectural Findings & Grounded Evidence ({report.findings.length})
                  </h3>
                </div>

                {report.findings.length === 0 ? (
                  <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-4 text-[12px] text-[var(--cd-good)] flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>No architectural findings or layer violations found. Codebase adheres strictly to canonical architectural contracts.</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {report.findings.map((f, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-4 space-y-2 shadow-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded px-2 py-0.5 text-[10.5px] font-bold uppercase ${
                                f.severity === "critical"
                                  ? "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                                  : f.severity === "warning"
                                  ? "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                                  : "bg-[var(--cd-sunken)] text-[var(--cd-ink)]"
                              }`}
                            >
                              {f.severity}
                            </span>
                            <span className="font-mono text-[12px] font-bold text-[var(--cd-ink)]">
                              {f.category}
                            </span>
                          </div>
                          <span className="text-[11px] text-[var(--cd-ink-faint)]">Status: {f.status}</span>
                        </div>

                        <p className="text-[13px] text-[var(--cd-ink)]">{f.description}</p>

                        {f.consequence && (
                          <div className="text-[12px] text-[var(--cd-warn)] font-medium">
                            Consequence: {f.consequence}
                          </div>
                        )}

                        {f.affected_components && f.affected_components.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--cd-ink-soft)]">
                            <span className="font-semibold">Affected:</span>
                            {f.affected_components.map((c, i) => (
                              <span key={i} className="rounded bg-[var(--cd-sunken)] px-1.5 py-0.5 font-mono">
                                {c}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Grounded Evidence Citations */}
                        {f.evidence && f.evidence.length > 0 && (
                          <div className="mt-2 rounded-lg bg-[var(--cd-sunken)] p-3 text-[11.5px] space-y-1">
                            <div className="font-semibold text-[var(--cd-ink-faint)] uppercase text-[10px]">
                              Grounded Evidence:
                            </div>
                            {f.evidence.map((ev, evIdx) => (
                              <div key={evIdx} className="space-y-0.5">
                                <div className="text-[var(--cd-ink)]">
                                  {ev.description}
                                  {ev.file_path && (
                                    <span className="font-mono font-medium ml-1">
                                      ({ev.file_path}{ev.line_number ? `:${ev.line_number}` : ""})
                                    </span>
                                  )}
                                </div>
                                {ev.snippet && (
                                  <pre className="mt-1 rounded bg-[var(--cd-surface)] border border-[var(--cd-border)] p-2 font-mono text-[11px] text-[var(--cd-ink)] overflow-x-auto">
                                    {ev.snippet}
                                  </pre>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 8. Recommendations */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-[var(--cd-accent)]" />
                  <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                    7. Actionable Refactoring Solutions ({report.recommendations.length})
                  </h3>
                </div>

                {report.recommendations.length === 0 ? (
                  <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-4 text-[12px] text-[var(--cd-ink-soft)]">
                    No immediate refactoring interventions required.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {report.recommendations.map((r, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-4 space-y-2 shadow-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[var(--cd-accent-soft)] text-[var(--cd-accent)] px-2 py-0.5 text-[10.5px] font-bold uppercase">
                            Priority: {r.priority}
                          </span>
                          <span className="text-[13px] font-bold text-[var(--cd-ink)]">
                            {r.summary}
                          </span>
                        </div>

                        {r.action_plan && (
                          <div className="rounded-lg bg-[var(--cd-sunken)] p-3 text-[12px] text-[var(--cd-ink-soft)]">
                            <span className="font-semibold text-[var(--cd-ink)]">Prescribed Action Plan: </span>
                            {r.action_plan}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 9. Architecture Decision Records */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-[var(--cd-accent)]" />
                  <h3 className="text-lg font-bold text-[var(--cd-ink)]">
                    8. Architecture Decision Records (ADRs) ({report.adrs.length})
                  </h3>
                </div>

                {report.adrs.length === 0 ? (
                  <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-4 text-[12px] text-[var(--cd-ink-faint)] italic">
                    No repository markdown ADR files found. Coodara only cites authentic records found in the repository.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {report.adrs.map((adr, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-3 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[13px] text-[var(--cd-ink)]">{adr.title}</span>
                          <span className="rounded bg-[var(--cd-sunken)] px-2 py-0.5 text-[10px] font-mono uppercase">
                            {adr.status}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] font-mono text-[var(--cd-ink-faint)] truncate">
                          {adr.path}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 10. Methodology & Limitations */}
              <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Info className="h-4 w-4 text-[var(--cd-accent)]" />
                  <h4 className="text-[13px] font-bold text-[var(--cd-ink)] uppercase">
                    9. Analysis Methodology & Known Limitations
                  </h4>
                </div>

                <div className="space-y-2 text-[12px] text-[var(--cd-ink-soft)] leading-relaxed">
                  <div>
                    <span className="font-semibold text-[var(--cd-ink)]">Scope: </span>
                    {report.methodology.static_analysis_scope}
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--cd-ink)]">Provenance & Grounding: </span>
                    {report.methodology.confidence_rationale}
                  </div>

                  <div>
                    <span className="font-semibold text-[var(--cd-ink)]">Known Limitations:</span>
                    <ul className="list-disc list-inside mt-1 space-y-0.5">
                      {report.methodology.limitations.map((lim, idx) => (
                        <li key={idx}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--cd-border-soft)] flex flex-wrap items-center justify-between text-[11px] text-[var(--cd-ink-faint)]">
                  <span>Generated by Coodara Architecture Intelligence Platform</span>
                  <span>Confidential Engineering Audit • {reportDate}</span>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* MODE 2: PORTFOLIO OVERVIEW                                                */}
      {/* ========================================================================= */}
      {reportMode === "portfolio" && (
        <div className="space-y-5">
          {/* Sub-tabs for Portfolio view */}
          <div className="flex flex-wrap gap-2 print:hidden">
            {[
              { id: "executive", label: "Executive Health Audit" },
              { id: "modularity", label: "Modularity & Coupling" },
              { id: "techstack", label: "Technology Inventory" },
              { id: "debt", label: "Technical Debt & Risks" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedPortfolioTab(item.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-medium transition-all ${
                  selectedPortfolioTab === item.id
                    ? "bg-[var(--cd-accent)] text-white shadow-sm"
                    : "border border-[var(--cd-border)] bg-[var(--cd-surface)] text-[var(--cd-ink-soft)] hover:bg-[var(--cd-sunken)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Portfolio Aggregation Notice */}
          <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-4 flex items-start gap-3 text-[12px] text-[var(--cd-ink-soft)]">
            <Info className="h-4 w-4 text-[var(--cd-accent)] mt-0.5 shrink-0" />
            <div>
              <span className="font-semibold text-[var(--cd-ink)]">Portfolio Aggregate View (Preview): </span>
              Multi-repository cross-architecture aggregation, portfolio health rollups, and unified dependency graphs are scheduled for formal implementation in Stage 8. Repository rows below display verified static analysis metrics where available; repositories without a completed analysis are marked as unanalyzed with no fabricated scores.
            </div>
          </div>

          {/* Printable Report Document Sheet */}
          <div className="rounded-2xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-6 sm:p-8 shadow-sm print:border-none print:p-0 space-y-6">
            {/* Document Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--cd-border-soft)] pb-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--cd-accent)]">
                    Coodara Architecture Intelligence
                  </span>
                </div>
                <h2 className="mt-1 text-2xl font-bold text-[var(--cd-ink)]">
                  {selectedPortfolioTab === "executive"
                    ? "Executive Architecture Health Audit"
                    : selectedPortfolioTab === "modularity"
                    ? "Modularity, Coupling & Cohesion Analysis"
                    : selectedPortfolioTab === "techstack"
                    ? "Organization Technology & Package Inventory"
                    : "Technical Debt & Architecture Risk Report"}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-[12px] text-[var(--cd-ink-faint)]">
                  <span className="flex items-center gap-1 font-medium text-[var(--cd-ink)]">
                    <Building2 className="h-3.5 w-3.5 text-[var(--cd-ink-soft)]" />
                    {activeProject?.name ?? "Organization Portfolio"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {reportDate}
                  </span>
                  <span>•</span>
                  <span>Scope: {data.totalRepos} Repositories</span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <div className="text-[11px] font-semibold text-[var(--cd-ink-faint)] uppercase tracking-wider">
                  Health Status
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-3xl font-bold font-mono text-[var(--cd-ink)]">
                    {data.healthScore ?? "Unavailable"}
                  </span>
                  {data.healthScore != null && <span className="text-sm font-semibold text-[var(--cd-ink-faint)]">/100</span>}
                </div>
                <span
                  className={`mt-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${
                    data.healthLabel === "Healthy"
                      ? "bg-[var(--cd-good-soft)] text-[var(--cd-good)]"
                      : "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                  }`}
                >
                  {data.healthLabel ?? "Score unavailable"}
                </span>
              </div>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[var(--cd-sunken)] p-3.5">
                <div className="text-[11px] font-medium text-[var(--cd-ink-faint)]">Total Code Volume</div>
                <div className="mt-1 text-xl font-bold font-mono text-[var(--cd-ink)]">
                  {data.totalLoc.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-[var(--cd-ink-faint)]">LOC</span>
                </div>
                <div className="text-[10.5px] text-[var(--cd-ink-faint)]">
                  {data.totalFiles} files across codebase
                </div>
              </div>

              <div className="rounded-xl bg-[var(--cd-sunken)] p-3.5">
                <div className="text-[11px] font-medium text-[var(--cd-ink-faint)]">AST Constructs</div>
                <div className="mt-1 text-xl font-bold font-mono text-[var(--cd-ink)]">
                  {data.totalFunctions.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-[var(--cd-ink-faint)]">fn</span>
                </div>
                <div className="text-[10.5px] text-[var(--cd-ink-faint)]">
                  {data.totalClasses} classes parsed
                </div>
              </div>

              <div className="rounded-xl bg-[var(--cd-sunken)] p-3.5">
                <div className="text-[11px] font-medium text-[var(--cd-ink-faint)]">Maintainability</div>
                <div className="mt-1 text-xl font-bold font-mono text-[var(--cd-good)]">
                  {formatOverviewScore(data.healthBreakdown.maintainability)}
                </div>
                <div className="text-[10.5px] text-[var(--cd-ink-faint)]">
                  Halstead & Cyclomatic balance
                </div>
              </div>

              <div className="rounded-xl bg-[var(--cd-sunken)] p-3.5">
                <div className="text-[11px] font-medium text-[var(--cd-ink-faint)]">Active Issues</div>
                <div className="mt-1 text-xl font-bold font-mono text-[var(--cd-warn)]">
                  {allIssues.length}
                </div>
                <div className="text-[10.5px] text-[var(--cd-ink-faint)]">
                  {data.criticalFindingsCount} critical severity
                </div>
              </div>
            </div>

            {/* TAB CONTENT: Executive Audit */}
            {selectedPortfolioTab === "executive" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-[var(--cd-ink)]">
                    Repository Health Scorecard
                  </h3>
                  <p className="text-[12px] text-[var(--cd-ink-soft)]">
                    Normalized architecture metrics derived from static AST decomposition and dependency
                    graph traversal.
                  </p>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--cd-border)]">
                  <table className="w-full text-left text-[12px]">
                    <thead className="bg-[var(--cd-sunken)] border-b border-[var(--cd-border)] text-[11px] font-bold uppercase text-[var(--cd-ink-faint)]">
                      <tr>
                        <th className="p-3">Repository</th>
                        <th className="p-3">Language</th>
                        <th className="p-3 text-right">LOC</th>
                        <th className="p-3 text-center">Score</th>
                        <th className="p-3 text-center">Maintainability</th>
                        <th className="p-3 text-center">Complexity</th>
                        <th className="p-3 text-center">Coupling</th>
                        <th className="p-3 text-right">Issues</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cd-border-soft)]">
                      {repoData.map(({ repo, architecture, result }) => {
                        const score = architecture?.summary?.health_score ?? null;
                        const maint = result?.metrics?.maintainability != null ? Math.round(result.metrics.maintainability) : null;
                        const comp = result?.metrics?.complexity != null ? Math.round(result.metrics.complexity) : null;
                        const loc = result?.metrics?.loc ?? 0;
                        const issues = architecture?.summary?.issues ?? 0;

                        return (
                          <tr key={repo.id} className="hover:bg-[var(--cd-sunken)]/50 transition-colors">
                            <td className="p-3 font-semibold text-[var(--cd-ink)] flex items-center gap-2">
                              <GitBranch className="h-3.5 w-3.5 text-[var(--cd-ink-faint)]" />
                              {repo.name}
                            </td>
                            <td className="p-3 text-[var(--cd-ink-soft)]">
                              {repo.primary_language || "Polyglot"}
                            </td>
                            <td className="p-3 text-right font-mono text-[var(--cd-ink-soft)]">
                              {loc > 0 ? loc.toLocaleString() : "—"}
                            </td>
                            <td className="p-3 text-center">
                              {score != null ? (
                                <span
                                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                                    score >= 80
                                      ? "bg-[var(--cd-good-soft)] text-[var(--cd-good)]"
                                      : "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                                  }`}
                                >
                                  {score}
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-[var(--cd-ink-faint)]">—</span>
                              )}
                            </td>
                            <td className="p-3 text-center font-mono text-[var(--cd-ink-soft)]">{maint != null ? maint : "—"}</td>
                            <td className="p-3 text-center font-mono text-[var(--cd-ink-soft)]">{comp != null ? comp : "—"}</td>
                            <td className="p-3 text-center font-mono text-[var(--cd-ink-soft)]">—</td>
                            <td className="p-3 text-right font-mono">
                              {issues > 0 ? (
                                <span className="font-semibold text-[var(--cd-warn)]">{issues}</span>
                              ) : (
                                <span className="text-[var(--cd-ink-faint)]">0</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB CONTENT: Modularity & Coupling */}
            {selectedPortfolioTab === "modularity" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-[var(--cd-ink)]">
                    Structural Balance & Layer Isolation
                  </h3>
                  <p className="text-[12px] text-[var(--cd-ink-soft)]">
                    Coupling factor indicates afferent/efferent density. Modularity measures cluster
                    boundary isolation.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[var(--cd-border)] p-4 space-y-3">
                    <h4 className="text-[13px] font-bold text-[var(--cd-ink)]">Coupling Density Metric</h4>
                    <p className="text-[12px] text-[var(--cd-ink-soft)]">
                      Current portfolio coupling is rated at{" "}
                      <strong className="text-[var(--cd-ink)]">
                        {formatOverviewScore(data.healthBreakdown.coupling)}
                      </strong>
                      . Higher coupling increases regression risk during refactoring passes.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--cd-border)] p-4 space-y-3">
                    <h4 className="text-[13px] font-bold text-[var(--cd-ink)]">Modularity & Separation</h4>
                    <p className="text-[12px] text-[var(--cd-ink-soft)]">
                      Cohesion index is evaluated at{" "}
                      <strong className="text-[var(--cd-ink)]">
                        {formatOverviewScore(data.healthBreakdown.modularity)}
                      </strong>
                      . Subsystems maintain clear boundaries without cyclic dependencies.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: Tech Stack */}
            {selectedPortfolioTab === "techstack" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-[var(--cd-ink)]">
                    Detected Technologies & Frameworks
                  </h3>
                  <p className="text-[12px] text-[var(--cd-ink-soft)]">
                    Runtimes, packages, and frameworks detected across analyzed repositories.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {technologies.map((t) => (
                    <div
                      key={t.name}
                      className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-3"
                    >
                      <div className="text-[13px] font-bold text-[var(--cd-ink)]">{t.name}</div>
                      <div className="text-[11px] text-[var(--cd-ink-faint)] mt-0.5">
                        {t.count} {t.count === 1 ? "repository" : "repositories"}
                      </div>
                      <div className="mt-2 text-[10.5px] font-mono text-[var(--cd-ink-soft)]">
                        {Math.round(t.confidence * 100)}% detection confidence
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB CONTENT: Debt & Risks */}
            {selectedPortfolioTab === "debt" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-[var(--cd-ink)]">
                    Portfolio Architectural Issues ({allIssues.length})
                  </h3>
                  <p className="text-[12px] text-[var(--cd-ink-soft)]">
                    Identified structural anti-patterns, circular references, and layer violations.
                  </p>
                </div>

                {allIssues.length === 0 ? (
                  <div className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-sunken)] p-8 text-center text-[13px] text-[var(--cd-good)] flex items-center justify-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>No critical architectural risks detected across monitored repositories.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allIssues.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-surface)] p-3 flex flex-wrap items-center justify-between gap-3 text-[12px]"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              item.issue.severity === "critical"
                                ? "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                                : "bg-[var(--cd-warn-soft)] text-[var(--cd-warn)]"
                            }`}
                          >
                            {item.issue.severity}
                          </span>
                          <span className="font-semibold text-[var(--cd-ink)]">{item.repoName}:</span>
                          <span className="text-[var(--cd-ink-soft)]">
                            {item.issue.title || item.issue.description}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[var(--cd-ink-faint)]">
                          {(item.issue as any).category || item.issue.type}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Document Footer */}
            <div className="border-t border-[var(--cd-border-soft)] pt-6 flex flex-wrap items-center justify-between text-[11px] text-[var(--cd-ink-faint)]">
              <div>Coodara Architecture Intelligence Platform • Confidential Audit</div>
              <div>Generated: {reportDate}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
