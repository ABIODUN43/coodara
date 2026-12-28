from types import SimpleNamespace
from datetime import datetime, timezone
import json
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.api.v1.overview import get_organization_overview, summarize_health
from app.api.v1.architecture import _serialize_with_score_inputs
from app.models.analysis import AnalysisStatus
from app.schemas.overview import OrganizationOverviewResponse


def test_health_summary_requires_complete_scores():
    score, label, breakdown = summarize_health([100.0, None], 12)
    assert score is None and label is None
    assert all(value is None for value in breakdown.model_dump().values())
    assert summarize_health([], None)[0] is None
    score, label, breakdown = summarize_health([100.0], None)
    assert score == 100.0 and label == "Healthy"
    assert breakdown.complexity is None
    assert summarize_health([0.0], 0)[0] == 0.0


def result(items):
    response = MagicMock()
    response.scalars.return_value.all.return_value = items
    response.all.return_value = items
    return response


@pytest.mark.asyncio
async def test_completed_analysis_without_score_is_null_in_overview():
    repo = SimpleNamespace(id=1, name="service", full_name="team/service", description=None,
                           default_branch="main", primary_language=None)
    job = SimpleNamespace(id=2, repository_id=1, status=AnalysisStatus.COMPLETED,
                          completed_at=datetime(2026, 1, 1, tzinfo=timezone.utc))
    analysis_result = SimpleNamespace(id=22, analysis_job_id=2)
    graph = json.dumps({"nodes": [{"id": "a"}], "edges": [],
                        "completeness": {"complete": True, "node_count": 1, "edge_count": 0}})
    snapshot = SimpleNamespace(id=3, repository_id=1, analysis_result_id=22, graph=graph)
    db = SimpleNamespace(execute=AsyncMock(side_effect=[
        result([repo]), result([job]), result([analysis_result]), result([]), result([]),
        result([snapshot]), result([(3, graph)]), result([]), result([]), result([]),
        result([]), result([]),
    ]))
    overview = await get_organization_overview(organization_id=1, member=None, db=db)
    payload = overview.model_dump(mode="json")
    assert payload["analyzed_repos_count"] == 1
    assert payload["health_score"] is None
    assert payload["health_label"] is None
    assert payload["repos"][0]["health_score"] is None
    assert payload["health_breakdown"]["maintainability"] is None


def test_overview_schema_defaults_to_unavailable():
    overview = OrganizationOverviewResponse(organization_id=1)
    assert overview.health_score is None
    assert overview.health_label is None


@pytest.mark.asyncio
async def test_architecture_serialization_checks_score_inputs():
    graph = json.dumps({"nodes": [{"id": "a"}], "edges": [],
                        "completeness": {"complete": True, "node_count": 1, "edge_count": 0}})
    snapshot = SimpleNamespace(
        id=3, repository_id=1, analysis_result_id=22, snapshot_version=1,
        graph=graph, issues=[], recommendations=[],
        score=SimpleNamespace(score=100.0, maintainability=100.0, coupling=100.0,
                              cohesion=100.0, complexity=100.0),
    )
    metrics = SimpleNamespace(analysis_result_id=22, maintainability=None, complexity=1.0)
    db = SimpleNamespace(execute=AsyncMock(side_effect=[result([metrics]), result([]),
                                                         result([metrics]), result([]),
                                                         result([]), result([])]))
    assert (await _serialize_with_score_inputs(db, [snapshot]))[0].score is None
    metrics.maintainability = 100.0
    assert (await _serialize_with_score_inputs(db, [snapshot]))[0].score.score == 100.0
    snapshot.score = None
    assert (await _serialize_with_score_inputs(db, [snapshot]))[0].score is None


@pytest.mark.asyncio
@pytest.mark.parametrize("maintainability, expected", [(None, None), (100.0, 100.0)])
async def test_overview_uses_snapshot_score_inputs(maintainability, expected):
    repo = SimpleNamespace(id=1, name="service", full_name="team/service", description=None,
                           default_branch="main", primary_language=None)
    job = SimpleNamespace(id=2, repository_id=1, status=AnalysisStatus.COMPLETED,
                          completed_at=datetime(2026, 1, 1, tzinfo=timezone.utc))
    analysis_result = SimpleNamespace(id=22, analysis_job_id=2)
    graph = json.dumps({"nodes": [{"id": "a"}], "edges": [],
                        "completeness": {"complete": True, "node_count": 1, "edge_count": 0}})
    snapshot = SimpleNamespace(id=3, repository_id=1, analysis_result_id=22, graph=graph)
    metric = SimpleNamespace(analysis_result_id=22, maintainability=maintainability, complexity=1.0,
                             loc=100, files=1, classes=1, functions=1)
    score = SimpleNamespace(architecture_snapshot_id=3, score=100.0, maintainability=98.25, coupling=75.5, cohesion=83.25, complexity=61.0)
    db = SimpleNamespace(execute=AsyncMock(side_effect=[
        result([repo]), result([job]), result([analysis_result]), result([metric]), result([]),
        result([snapshot]), result([(3, graph)]), result([score]), result([]), result([]),
        result([]),
    ]))
    overview = await get_organization_overview(organization_id=1, member=None, db=db)
    assert overview.health_score == expected
    assert overview.repos[0].health_score == expected
    if expected is None:
        assert all(v is None for v in overview.health_breakdown.model_dump().values())
    else:
        assert overview.health_breakdown.maintainability == 98.25
        assert overview.health_breakdown.coupling == 75.5
        assert overview.health_breakdown.modularity == 83.25
        assert overview.health_breakdown.complexity == 61.0
