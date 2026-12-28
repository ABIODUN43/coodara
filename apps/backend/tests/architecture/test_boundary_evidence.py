import json
from unittest.mock import AsyncMock, MagicMock

import pytest
from types import SimpleNamespace

from app.analyzers.models import DependencyGraphSnapshot
from app.api.v1.architecture import _parse_graph, _serialize_with_score_inputs
from app.architecture.boundary_evidence import apply_boundary_rules
from app.architecture.graph import parse_dependency_graph
from app.services.architecture_service import ArchitectureService
from app.api.v1.overview import summarize_health
from app.schemas.overview import HealthBreakdown


def test_boundary_evidence_survives_storage_and_api():
    edges = [
        {"source": "api/a", "target": "db/b", "kind": "import", "boundary_status": "violates_boundary",
         "is_intentional": False, "rationale": "Rule R1", "boundary_source": "authoritative"},
        {"source": "db/b", "target": "api/a", "kind": "import", "boundary_status": "intentional",
         "is_intentional": True, "rationale": "Approved interface", "boundary_source": "authoritative"},
        {"source": "a", "target": "b", "kind": "import", "boundary_status": "untracked"},
        {"source": "c", "target": "d", "kind": "import"},
        {"source": "e", "target": "f", "kind": "import", "boundary_status": "violates_boundary",
         "boundary_source": "heuristic", "rationale": "Filename inference"},
    ]
    payload = json.dumps({"version": 1, "nodes": [{"id": str(i)} for i in range(45)], "edges": edges})
    graph = parse_dependency_graph(DependencyGraphSnapshot(graph_data=payload))
    stored = ArchitectureService._serialize_graph(SimpleNamespace(graph=graph))
    result = _parse_graph(stored)
    by_pair = {(e.source, e.target): e for e in result.edges}
    violation = by_pair["api/a", "db/b"]
    assert (violation.boundary_status, violation.is_intentional, violation.rationale, violation.boundary_source) == (
        "violates_boundary", False, "Rule R1", "authoritative")
    assert by_pair["db/b", "api/a"].boundary_status == "intentional"
    assert by_pair["a", "b"].boundary_status == "untracked"
    assert by_pair["c", "d"].boundary_status is None
    assert by_pair["c", "d"].is_intentional is None
    assert by_pair["e", "f"].boundary_source == "heuristic"


def test_health_components_require_complete_evidence():
    score, _, breakdown = summarize_health([100.0], [HealthBreakdown(maintainability=100, complexity=0)])
    assert score == 100
    assert breakdown.maintainability == 100
    assert breakdown.complexity == 0
    assert breakdown.coupling is None
    _, _, mixed = summarize_health([100, 80], [
        HealthBreakdown(maintainability=90, coupling=70),
        HealthBreakdown(maintainability=80),
    ])
    assert mixed.maintainability == 85
    assert mixed.coupling is None

@pytest.mark.asyncio
async def test_configured_rules_reach_the_serialized_graph():
    rule = SimpleNamespace(id=1, repository_id=7, is_active=True, rule_type="disallow_dependency",
                           source_pattern="api/", target_pattern="db/", name="No direct persistence",
                           severity="critical", rationale="Use the service layer")
    inferred = SimpleNamespace(id=2, repository_id=7, is_active=True, rule_type="require_interface",
                               source_pattern="worker/", target_pattern="db/", name="Use ports",
                               severity="warning", rationale="Depend on an interface")
    graph = json.dumps({"version": 1, "nodes": [{"id": "api/x"}, {"id": "db/y"}, {"id": "worker/x"}],
                        "edges": [{"source": "api/x", "target": "db/y"},
                                  {"source": "worker/x", "target": "db/y"},
                                  {"source": "db/y", "target": "api/x"}]})
    snapshot = SimpleNamespace(id=1, repository_id=7, analysis_result_id=3, snapshot_version=1,
                               graph=graph, score=None, issues=[], recommendations=[])
    def rows(values):
        return MagicMock(scalars=MagicMock(return_value=MagicMock(all=MagicMock(return_value=values))))
    db = SimpleNamespace(execute=AsyncMock(side_effect=[rows([]), rows([rule, inferred])]))
    response = (await _serialize_with_score_inputs(db, [snapshot]))[0]
    by_pair = {(edge.source, edge.target): edge for edge in response.graph.edges}
    assert by_pair["api/x", "db/y"].boundary_status == "violates_boundary"
    assert by_pair["api/x", "db/y"].boundary_source == "authoritative"
    assert by_pair["api/x", "db/y"].rationale == "Use the service layer"
    assert by_pair["worker/x", "db/y"].boundary_source == "heuristic"
    assert by_pair["db/y", "api/x"].boundary_status is None
    assert apply_boundary_rules([{"source": "api/x", "target": "db/y"}], [rule])[0]["is_intentional"] is False
