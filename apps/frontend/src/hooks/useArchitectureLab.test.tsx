import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/api/lab";
import { useArchitectureLab } from "./useArchitectureLab";
import type { Hypothesis, LabOverviewResponse } from "@/types/lab";

vi.mock("@/api/lab");

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function hypothesis(org: number, repo: number): Hypothesis {
  return { id: org * 100 + repo, organization_id: org, repository_id: repo,
    title: "Hypothesis " + repo, question: "Question", status: "DRAFT",
    created_at: "", updated_at: "", interventions: [] };
}
function overview(org: number, repo: number): LabOverviewResponse {
  return { organization_id: org, repository_id: repo, hypotheses: [hypothesis(org, repo)],
    hypotheses_count: 1, experiments_count: 0, evidence_count: 0, decisions_count: 0,
    cost_scenarios_count: 0, workload_profiles: [], resource_profiles: [],
    recent_evidence: [], recent_decisions: [] };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.getLabOverview).mockImplementation(async (o, r) => overview(Number(o), Number(r)));
  vi.mocked(api.listHypotheses).mockImplementation(async (o, r) => [hypothesis(Number(o), Number(r))]);
  for (const fn of [api.listExperiments, api.listWorkloadProfiles, api.listResourceProfiles,
    api.listEvidence, api.listDecisionRecords, api.listPricingSnapshots, api.listCostScenarios]) {
    vi.mocked(fn).mockResolvedValue([]);
  }
});

describe("Lab scope isolation", () => {
  it("ignores delayed A lists and actions after B is selected", async () => {
    const delayed = deferred<Hypothesis[]>();
    vi.mocked(api.listHypotheses).mockImplementation(async (o, r) =>
      Number(r) === 10 ? delayed.promise : [hypothesis(Number(o), Number(r))]);
    const { result, rerender } = renderHook(({ org, repo }) => useArchitectureLab(org, repo),
      { initialProps: { org: 1, repo: 10 } });
    await waitFor(() => expect(api.listHypotheses).toHaveBeenCalledWith(1, 10));
    const oldAction = result.current.addIntervention;
    rerender({ org: 1, repo: 20 });
    await waitFor(() => expect(result.current.hypotheses[0]?.repository_id).toBe(20));
    act(() => result.current.selectHypothesis(result.current.hypotheses[0]));
    await act(async () => delayed.resolve([hypothesis(1, 10)]));
    expect(result.current.hypotheses[0].repository_id).toBe(20);
    expect(result.current.selectedHypothesis?.repository_id).toBe(20);
    await expect(oldAction(110, { intervention_type: "MOVE", title: "Old" })).rejects.toThrow("scope changed");
    await expect(result.current.addIntervention(110, { intervention_type: "MOVE", title: "Old" })).rejects.toThrow("outside");
    expect(api.createIntervention).not.toHaveBeenCalled();
  });

  it("invalidates organization changes, including A to B to A and unmount", async () => {
    const delayed = deferred<LabOverviewResponse>();
    vi.mocked(api.getLabOverview).mockImplementationOnce(() => delayed.promise);
    const { result, rerender, unmount } = renderHook(({ org }) => useArchitectureLab(org, 10),
      { initialProps: { org: 1 } });
    rerender({ org: 2 });
    await waitFor(() => expect(result.current.hypotheses[0]?.organization_id).toBe(2));
    rerender({ org: 1 });
    await waitFor(() => expect(result.current.hypotheses[0]?.organization_id).toBe(1));
    const action = result.current.addHypothesis;
    unmount();
    await act(async () => delayed.resolve(overview(1, 10)));
    await expect(action({ title: "Old", question: "Q" })).rejects.toThrow("scope changed");
    expect(api.createHypothesis).not.toHaveBeenCalled();
  });

  it("keeps current errors visible and clears previous selections", async () => {
    const { result, rerender } = renderHook(({ repo }) => useArchitectureLab(1, repo),
      { initialProps: { repo: 10 } });
    await waitFor(() => expect(result.current.hypotheses.length).toBe(1));
    act(() => result.current.selectHypothesis(result.current.hypotheses[0]));
    vi.mocked(api.getLabOverview).mockRejectedValueOnce(new Error("Offline"));
    rerender({ repo: 20 });
    await waitFor(() => expect(result.current.error).toBe("Offline"));
    expect(result.current.selectedHypothesis).toBeNull();
    expect(result.current.hypotheses).toEqual([]);
  });
});

describe("independent Lab collection failures", () => {
  it("retains same-scope data as stale and recovers on retry", async () => {
    vi.mocked(api.listExperiments).mockResolvedValueOnce([{id: 7, repository_id: 10, runs: []} as never]);
    const {result, rerender} = renderHook(({repo}) => useArchitectureLab(1, repo),
      {initialProps: {repo: 10}});
    await waitFor(() => expect(result.current.listStates.experiments).toBe("ready"));
    vi.mocked(api.listExperiments).mockRejectedValueOnce(new Error("offline"));
    await act(async () => { await result.current.refresh(); });
    expect(result.current.listStates.experiments).toBe("stale");
    expect(result.current.experiments[0].id).toBe(7);
    expect(result.current.listStates.hypotheses).toBe("ready");
    await expect(result.current.addHypothesis({title: "H", question: "Q"})).rejects.toThrow("stale");
    await act(async () => { await result.current.refresh(); });
    expect(result.current.listStates.experiments).toBe("ready");
    expect(result.current.experiments).toEqual([]);
    vi.mocked(api.listExperiments).mockRejectedValueOnce(new Error("offline"));
    rerender({repo: 20});
    await waitFor(() => expect(result.current.listStates.experiments).toBe("error"));
    expect(result.current.experiments).toEqual([]);
  });

  it.each(["hypotheses", "decisions"] as const)("marks %s unavailable independently", async name => {
    const fn = name === "hypotheses" ? api.listHypotheses : api.listDecisionRecords;
    vi.mocked(fn).mockRejectedValueOnce(new Error("offline"));
    const {result} = renderHook(() => useArchitectureLab(1, 10));
    await waitFor(() => expect(result.current.listStates[name]).toBe("error"));
    expect(result.current.listStates.experiments).toBe("ready");
  });
});
