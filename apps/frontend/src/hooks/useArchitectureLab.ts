import { useCallback, useEffect, useLayoutEffect, useRef, useState, type SetStateAction } from "react";

type LabScope = { key: string; epoch: number; active: boolean };

// Values from a previous scope are hidden immediately, including when a user
// switches A → B → A before requests for the first A have settled.
function useScopedState<T>(scope: React.RefObject<LabScope>, epoch: number, initial: T) {
  const initialValue = useRef(initial);
  const [stored, setStored] = useState(() => ({ epoch, value: initial }));
  const setValue = useCallback((action: SetStateAction<T>) => {
    if (!scope.current.active || scope.current.epoch !== epoch) return;
    setStored((previous) => {
      if (!scope.current.active || scope.current.epoch !== epoch) return previous;
      const value = previous.epoch === epoch ? previous.value : initialValue.current;
      return { epoch, value: typeof action === "function" ? (action as (value: T) => T)(value) : action };
    });
  }, [scope, epoch]);
  return [stored.epoch === epoch ? stored.value : initialValue.current, setValue] as const;
}
import {
  cancelExperimentRun,
  compareCostScenarios,
  createDecisionRecord,
  createEvidenceItem,
  createExperiment,
  createExperimentRun,
  createHypothesis,
  createIntervention,
  createResourceProfile,
  createWorkloadProfile,
  deleteHypothesis,
  evaluateCostScenario,
  executeExperimentRun,
  getLabOverview,
  listCostScenarios,
  listDecisionRecords,
  listEvidence,
  listExperiments,
  listHypotheses,
  listPricingSnapshots,
  listResourceProfiles,
  listWorkloadProfiles,
  updateHypothesis,
} from "@/api/lab";
import type {
  CostScenario,
  DecisionRecord,
  DecisionRecordCreateRequest,
  EconomicComparison,
  EconomicComparisonRequest,
  EconomicEvaluationRequest,
  EconomicEvaluationResponse,
  EvidenceItem,
  EvidenceItemCreateRequest,
  Experiment,
  ExperimentCreateRequest,
  ExperimentRun,
  Hypothesis,
  HypothesisCreateRequest,
  HypothesisUpdateRequest,
  Intervention,
  InterventionCreateRequest,
  LabOverviewResponse,
  PricingSnapshot,
  ResourceProfile,
  ResourceProfileCreateRequest,
  WorkloadProfile,
  WorkloadProfileCreateRequest,
} from "@/types/lab";

export interface UseArchitectureLabReturn {
  listStates: Record<string, "loading" | "ready" | "stale" | "error">;
  loading: boolean;
  error: string | null;
  overview: LabOverviewResponse | null;
  hypotheses: Hypothesis[];
  experiments: Experiment[];
  workloadProfiles: WorkloadProfile[];
  resourceProfiles: ResourceProfile[];
  evidence: EvidenceItem[];
  decisions: DecisionRecord[];
  pricingSnapshots: PricingSnapshot[];
  costScenarios: CostScenario[];
  selectedHypothesis: Hypothesis | null;
  selectedExperiment: Experiment | null;
  selectHypothesis: (h: Hypothesis | null) => void;
  selectExperiment: (e: Experiment | null) => void;
  refresh: () => Promise<void>;
  addHypothesis: (payload: HypothesisCreateRequest) => Promise<Hypothesis>;
  modifyHypothesis: (hypothesisId: number, payload: HypothesisUpdateRequest) => Promise<Hypothesis>;
  removeHypothesis: (hypothesisId: number) => Promise<void>;
  addIntervention: (hypothesisId: number, payload: InterventionCreateRequest) => Promise<Intervention>;
  addExperiment: (payload: ExperimentCreateRequest) => Promise<Experiment>;
  addWorkloadProfile: (payload: WorkloadProfileCreateRequest) => Promise<WorkloadProfile>;
  addResourceProfile: (payload: ResourceProfileCreateRequest) => Promise<ResourceProfile>;
  addEvidenceItem: (payload: EvidenceItemCreateRequest) => Promise<EvidenceItem>;
  addDecisionRecord: (payload: DecisionRecordCreateRequest) => Promise<DecisionRecord>;
  executeExperiment: (experimentId: number, runId?: number) => Promise<ExperimentRun>;
  cancelExperiment: (experimentId: number, runId: number) => Promise<ExperimentRun>;
  evaluateEconomicScenario: (payload: EconomicEvaluationRequest) => Promise<EconomicEvaluationResponse>;
  compareEconomicProfiles: (payload: EconomicComparisonRequest) => Promise<EconomicComparison>;
}

export function useArchitectureLab(
  orgId: string | number | undefined,
  repoId: string | number | undefined
): UseArchitectureLabReturn {
  const key = JSON.stringify([orgId ?? null, repoId ?? null]);
  const scope = useRef<LabScope>({ key, epoch: 0, active: true });
  if (scope.current.key !== key) {
    scope.current = { key, epoch: scope.current.epoch + 1, active: scope.current.active };
  }
  const epoch = scope.current.epoch;
  const requestSequence = useRef(0);
  const [listStates, setListStates] = useScopedState<Record<string, "loading" | "ready" | "stale" | "error">>(scope, epoch, {});
  const loadedLists = useRef<{epoch: number; names: Set<string>}>({epoch, names: new Set()});
  const listStateRef = useRef(listStates);
  listStateRef.current = listStates;

  useLayoutEffect(() => {
    scope.current.active = true;
    return () => { scope.current.active = false; };
  }, []);
  const isCurrent = useCallback(() => scope.current.active && scope.current.epoch === epoch, [epoch]);
  const assertCurrent = useCallback(() => {
    if (!isCurrent()) throw new Error("Architecture Lab scope changed.");
    if (Object.keys(listStateRef.current).length !== 8 || Object.values(listStateRef.current).some(s => s !== "ready"))
      throw new Error("Lab collections are unavailable or stale. Retry before making changes.");
  }, [isCurrent]);

  const [loading, setLoading] = useScopedState(scope, epoch, false);
  const [error, setError] = useScopedState<string | null>(scope, epoch, null);
  const [overview, setOverview] = useScopedState<LabOverviewResponse | null>(scope, epoch, null);
  const [hypotheses, setHypotheses] = useScopedState<Hypothesis[]>(scope, epoch, []);
  const [experiments, setExperiments] = useScopedState<Experiment[]>(scope, epoch, []);
  const [workloadProfiles, setWorkloadProfiles] = useScopedState<WorkloadProfile[]>(scope, epoch, []);
  const [resourceProfiles, setResourceProfiles] = useScopedState<ResourceProfile[]>(scope, epoch, []);
  const [evidence, setEvidence] = useScopedState<EvidenceItem[]>(scope, epoch, []);
  const [decisions, setDecisions] = useScopedState<DecisionRecord[]>(scope, epoch, []);
  const [pricingSnapshots, setPricingSnapshots] = useScopedState<PricingSnapshot[]>(scope, epoch, []);
  const [costScenarios, setCostScenarios] = useScopedState<CostScenario[]>(scope, epoch, []);

  const [selectedHypothesis, setSelectedHypothesis] = useScopedState<Hypothesis | null>(scope, epoch, null);
  const [selectedExperiment, setSelectedExperiment] = useScopedState<Experiment | null>(scope, epoch, null);

  const refresh = useCallback(async () => {
    if (!isCurrent()) return;
    const sequence = ++requestSequence.current;
    const canUpdate = () => isCurrent() && requestSequence.current === sequence;
    if (!orgId || !repoId) {
      setOverview(null);
      setHypotheses([]);
      setExperiments([]);
      setWorkloadProfiles([]);
      setResourceProfiles([]);
      setEvidence([]);
      setDecisions([]);
      setPricingSnapshots([]);
      setCostScenarios([]);
      return;
    }

    setLoading(true);
    setError(null);
    const names = ["hypotheses", "experiments", "workloadProfiles", "resourceProfiles",
      "evidence", "decisions", "pricingSnapshots", "costScenarios"];
    if (loadedLists.current.epoch !== epoch) loadedLists.current = {epoch, names: new Set()};
    setListStates(Object.fromEntries(names.map(n => [n, "loading"])));

    try {
      // 1. Load consolidated overview first
      const ov = await getLabOverview(orgId, repoId);
      if (!canUpdate()) return;
      setOverview(ov);

      // Each collection has an independent outcome. Keep only same-scope cached values.
      const results = await Promise.allSettled([
        listHypotheses(orgId, repoId), listExperiments(orgId, repoId),
        listWorkloadProfiles(orgId, repoId), listResourceProfiles(orgId, repoId),
        listEvidence(orgId, repoId), listDecisionRecords(orgId, repoId),
        listPricingSnapshots(orgId, repoId), listCostScenarios(orgId, repoId),
      ]);
      if (!canUpdate()) return;
      const setters = [setHypotheses, setExperiments, setWorkloadProfiles, setResourceProfiles,
        setEvidence, setDecisions, setPricingSnapshots, setCostScenarios];
      const states: Record<string, "ready" | "stale" | "error"> = {};
      results.forEach((r, i) => {
        const name = names[i];
        if (r.status === "fulfilled") {
          loadedLists.current.names.add(name);
          states[name] = "ready";
          // Each setter corresponds to the same index in the request list.
          (setters[i] as (v: unknown) => void)(r.value);
        } else states[name] = loadedLists.current.names.has(name) ? "stale" : "error";
      });
      setListStates(states);
      const allHyp = results[0].status === "fulfilled" ? results[0].value : [];
      const allExp = results[1].status === "fulfilled" ? results[1].value : [];

      // Keep selected items in sync if they still exist
      setSelectedHypothesis((prev) =>
        prev ? allHyp.find((h) => h.id === prev.id) || null : null
      );
      setSelectedExperiment((prev) =>
        prev ? allExp.find((e) => e.id === prev.id) || null : null
      );
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        (err as Error)?.message ||
        "Failed to load Architecture Lab data";
      if (canUpdate()) {
        setError(msg);
        setListStates(Object.fromEntries(names.map(n => [n, loadedLists.current.names.has(n) ? "stale" : "error"])));
      }
    } finally {
      if (canUpdate()) setLoading(false);
    }
  }, [orgId, repoId, epoch, setListStates, isCurrent, setOverview, setHypotheses, setExperiments, setWorkloadProfiles, setResourceProfiles, setEvidence, setDecisions, setPricingSnapshots, setCostScenarios, setSelectedHypothesis, setSelectedExperiment, setLoading, setError]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addHypothesis = useCallback(
    async (payload: HypothesisCreateRequest): Promise<Hypothesis> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      const created = await createHypothesis(orgId, repoId, payload);
      assertCurrent();
      setHypotheses((prev) => [created, ...prev]);
      if (overview) {
        setOverview({
          ...overview,
          hypotheses_count: overview.hypotheses_count + 1,
          hypotheses: [created, ...overview.hypotheses],
        });
      }
      setSelectedHypothesis(created);
      return created;
    },
    [orgId, repoId, overview, assertCurrent, setHypotheses, setOverview, setSelectedHypothesis]
  );

  const modifyHypothesis = useCallback(
    async (hypothesisId: number, payload: HypothesisUpdateRequest): Promise<Hypothesis> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      if (!hypotheses.some((h) => h.id === hypothesisId)) throw new Error("Hypothesis is outside the current repository.");
      const updated = await updateHypothesis(orgId, repoId, hypothesisId, payload);
      assertCurrent();
      setHypotheses((prev) => prev.map((h) => (h.id === hypothesisId ? updated : h)));
      if (selectedHypothesis?.id === hypothesisId) {
        setSelectedHypothesis(updated);
      }
      return updated;
    },
    [orgId, repoId, selectedHypothesis, assertCurrent, hypotheses, setHypotheses, setSelectedHypothesis]
  );

  const removeHypothesis = useCallback(
    async (hypothesisId: number): Promise<void> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      if (!hypotheses.some((h) => h.id === hypothesisId)) throw new Error("Hypothesis is outside the current repository.");
      await deleteHypothesis(orgId, repoId, hypothesisId);
      assertCurrent();
      setHypotheses((prev) => prev.filter((h) => h.id !== hypothesisId));
      if (selectedHypothesis?.id === hypothesisId) {
        setSelectedHypothesis(null);
      }
      if (overview) {
        setOverview({
          ...overview,
          hypotheses_count: Math.max(0, overview.hypotheses_count - 1),
          hypotheses: overview.hypotheses.filter((h) => h.id !== hypothesisId),
        });
      }
    },
    [orgId, repoId, selectedHypothesis, overview, assertCurrent, hypotheses, setHypotheses, setSelectedHypothesis, setOverview]
  );

  const addIntervention = useCallback(
    async (hypothesisId: number, payload: InterventionCreateRequest): Promise<Intervention> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      if (!hypotheses.some((h) => h.id === hypothesisId)) throw new Error("Hypothesis is outside the current repository.");
      const created = await createIntervention(orgId, repoId, hypothesisId, payload);
      assertCurrent();
      setHypotheses((prev) =>
        prev.map((h) =>
          h.id === hypothesisId
            ? { ...h, interventions: [...(h.interventions || []), created] }
            : h
        )
      );
      if (selectedHypothesis?.id === hypothesisId) {
        setSelectedHypothesis((prev) =>
          prev
            ? { ...prev, interventions: [...(prev.interventions || []), created] }
            : null
        );
      }
      return created;
    },
    [orgId, repoId, selectedHypothesis, assertCurrent, hypotheses, setHypotheses, setSelectedHypothesis]
  );

  const addExperiment = useCallback(
    async (payload: ExperimentCreateRequest): Promise<Experiment> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      if (!hypotheses.some((h) => h.id === payload.hypothesis_id)) throw new Error("Hypothesis is outside the current repository.");
      const created = await createExperiment(orgId, repoId, payload);
      assertCurrent();
      setExperiments((prev) => [created, ...prev]);
      if (overview) {
        setOverview({
          ...overview,
          experiments_count: overview.experiments_count + 1,
        });
      }
      setSelectedExperiment(created);
      return created;
    },
    [orgId, repoId, overview, assertCurrent, hypotheses, setOverview, setExperiments, setSelectedExperiment]
  );

  const addWorkloadProfile = useCallback(
    async (payload: WorkloadProfileCreateRequest): Promise<WorkloadProfile> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      const created = await createWorkloadProfile(orgId, repoId, payload);
      assertCurrent();
      setWorkloadProfiles((prev) => [created, ...prev]);
      if (overview) {
        setOverview({
          ...overview,
          workload_profiles: [created, ...overview.workload_profiles],
        });
      }
      return created;
    },
    [orgId, repoId, overview, assertCurrent, setOverview, setWorkloadProfiles]
  );

  const addResourceProfile = useCallback(
    async (payload: ResourceProfileCreateRequest): Promise<ResourceProfile> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      const created = await createResourceProfile(orgId, repoId, payload);
      assertCurrent();
      setResourceProfiles((prev) => [created, ...prev]);
      if (overview) {
        setOverview({
          ...overview,
          resource_profiles: [created, ...overview.resource_profiles],
        });
      }
      return created;
    },
    [orgId, repoId, overview, assertCurrent, setOverview, setResourceProfiles]
  );

  const assertReferences = useCallback((payload: {
    hypothesis_id?: number | null; experiment_id?: number | null; run_id?: number | null;
    selected_intervention_id?: number | null; supporting_evidence_ids?: number[];
    resource_profile_id?: number | null; proposed_resource_profile_id?: number | null;
    baseline_resource_profile_id?: number | null; workload_profile_id?: number | null;
    pricing_snapshot_id?: number | null;
  }) => {
    assertCurrent();
    if (payload.hypothesis_id != null && !hypotheses.some((h) => h.id === payload.hypothesis_id) ||
      payload.experiment_id != null && !experiments.some((e) => e.id === payload.experiment_id) ||
      payload.run_id != null && !experiments.some((e) => e.runs.some((r) => r.id === payload.run_id)) ||
      payload.selected_intervention_id != null && !hypotheses.some((h) => h.interventions.some((i) => i.id === payload.selected_intervention_id)) ||
      payload.supporting_evidence_ids?.some((id) => !evidence.some((e) => e.id === id)) ||
      [payload.resource_profile_id, payload.proposed_resource_profile_id, payload.baseline_resource_profile_id].some((id) => id != null && !resourceProfiles.some((r) => r.id === id)) ||
      payload.workload_profile_id != null && !workloadProfiles.some((w) => w.id === payload.workload_profile_id) ||
      payload.pricing_snapshot_id != null && !pricingSnapshots.some((p) => p.id === payload.pricing_snapshot_id)) {
      throw new Error("A selected Lab item is outside the current repository.");
    }
  }, [assertCurrent, hypotheses, experiments, evidence, resourceProfiles, workloadProfiles, pricingSnapshots]);

  const addEvidenceItem = useCallback(
    async (payload: EvidenceItemCreateRequest): Promise<EvidenceItem> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      assertReferences(payload);
      const created = await createEvidenceItem(orgId, repoId, payload);
      assertCurrent();
      setEvidence((prev) => [created, ...prev]);
      if (overview) {
        setOverview({
          ...overview,
          evidence_count: overview.evidence_count + 1,
          recent_evidence: [created, ...overview.recent_evidence],
        });
      }
      return created;
    },
    [orgId, repoId, overview, assertCurrent, setOverview, setEvidence, assertReferences]
  );

  const addDecisionRecord = useCallback(
    async (payload: DecisionRecordCreateRequest): Promise<DecisionRecord> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      assertReferences(payload);
      const created = await createDecisionRecord(orgId, repoId, payload);
      assertCurrent();
      setDecisions((prev) => [created, ...prev]);
      if (overview) {
        setOverview({
          ...overview,
          decisions_count: overview.decisions_count + 1,
          recent_decisions: [created, ...overview.recent_decisions],
        });
      }
      return created;
    },
    [orgId, repoId, overview, assertCurrent, setOverview, setDecisions, assertReferences]
  );

  const executeExperiment = useCallback(
    async (experimentId: number, runId?: number): Promise<ExperimentRun> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      if (!experiments.some((e) => e.id === experimentId)) throw new Error("Experiment is outside the current repository.");
      let targetRunId = runId;
      if (!targetRunId) {
        const exp = experiments.find((e) => e.id === experimentId);
        const nextRunNumber = (exp?.runs?.length || 0) + 1;
        const newRun = await createExperimentRun(orgId, repoId, experimentId, {
          run_number: nextRunNumber,
        });
        assertCurrent();
        targetRunId = newRun.id;
      }
      if (runId && !experiments.find((e) => e.id === experimentId)?.runs.some((r) => r.id === runId)) throw new Error("Run is outside the current repository.");
      try {
        const completedRun = await executeExperimentRun(orgId, repoId, experimentId, targetRunId);
        assertCurrent();
        return completedRun;
      } finally {
        await refresh();
      }
    },
    [orgId, repoId, experiments, refresh, assertCurrent]
  );

  const cancelExperiment = useCallback(
    async (experimentId: number, runId: number): Promise<ExperimentRun> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      if (!experiments.some((e) => e.id === experimentId && e.runs.some((r) => r.id === runId))) throw new Error("Run is outside the current repository.");
      const cancelledRun = await cancelExperimentRun(orgId, repoId, experimentId, runId);
      assertCurrent();
      await refresh();
      return cancelledRun;
    },
    [orgId, repoId, refresh, assertCurrent, experiments]
  );

  const evaluateEconomicScenarioAction = useCallback(
    async (payload: EconomicEvaluationRequest): Promise<EconomicEvaluationResponse> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      assertReferences(payload);
      const result = await evaluateCostScenario(orgId, repoId, payload);
      assertCurrent();
      await refresh();
      return result;
    },
    [orgId, repoId, refresh, assertCurrent, assertReferences]
  );

  const compareEconomicProfilesAction = useCallback(
    async (payload: EconomicComparisonRequest): Promise<EconomicComparison> => {
      assertCurrent();
      if (!orgId || !repoId) throw new Error("Missing organization or repository ID");
      assertReferences(payload);
      const result = await compareCostScenarios(orgId, repoId, payload);
      assertCurrent();
      return result;
    },
    [orgId, repoId, assertCurrent, assertReferences]
  );

  return {
    listStates,
    loading,
    error,
    overview,
    hypotheses,
    experiments,
    workloadProfiles,
    resourceProfiles,
    evidence,
    decisions,
    pricingSnapshots,
    costScenarios,
    selectedHypothesis,
    selectedExperiment,
    selectHypothesis: (h) => setSelectedHypothesis(h && hypotheses.find((item) => item.id === h.id) || null),
    selectExperiment: (e) => setSelectedExperiment(e && experiments.find((item) => item.id === e.id) || null),
    refresh,
    addHypothesis,
    modifyHypothesis,
    removeHypothesis,
    addIntervention,
    addExperiment,
    addWorkloadProfile,
    addResourceProfile,
    addEvidenceItem,
    addDecisionRecord,
    executeExperiment,
    cancelExperiment,
    evaluateEconomicScenario: evaluateEconomicScenarioAction,
    compareEconomicProfiles: compareEconomicProfilesAction,
  };
}

