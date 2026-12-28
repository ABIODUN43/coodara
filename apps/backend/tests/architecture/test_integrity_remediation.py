import json
from types import SimpleNamespace

import pytest

from app.architecture.score_availability import graph_is_complete, score_inputs_available
from app.architecture.rule_engine import ArchitectureRuleEngine
from app.architecture.boundary_evidence import apply_boundary_rules
from app.architecture.graph import parse_dependency_graph
from app.analyzers.models import DependencyGraphSnapshot
from app.services.architecture_service import ArchitectureService


def rule(kind, target):
    return SimpleNamespace(id=1, name="Boundary", rule_type=kind, source_pattern="src/",
                           target_pattern=target, severity="critical", rationale="Policy", is_active=True)


def test_full_evidence_evaluated_beyond_visualization_limit():
    edges = [{"source": "src/" + str(i), "target": "safe/" + str(i)} for i in range(3100)]
    edges.append({"source": "src/last", "target": "forbidden/target"})
    nodes = [{"id": "src/" + str(i)} for i in range(3100)] + [{"id": "src/last"}]
    payload = {"version": 1, "nodes": nodes, "edges": edges,
               "completeness": {"complete": True, "node_count": len(nodes), "edge_count": len(edges)}}
    graph = parse_dependency_graph(DependencyGraphSnapshot(graph_data=json.dumps(payload)))
    stored = ArchitectureService._serialize_graph(SimpleNamespace(graph=graph))
    canonical = json.loads(stored)
    assert graph_is_complete(canonical)
    assert len(canonical["edges"]) == 3101
    engine = ArchitectureRuleEngine()
    assert not engine.evaluate_quality_gate([rule("disallow_dependency", "forbidden/")],
        canonical["edges"], 0, 100, evidence_complete=True).passed
    assert engine.evaluate_quality_gate([rule("disallow_dependency", "absent/")],
        canonical["edges"], 0, 100, evidence_complete=True).passed
    assert engine.evaluate_quality_gate([], canonical["edges"], 0, 100,
        evidence_complete=False).status == "INDETERMINATE"


def test_unknown_and_empty_graph_cannot_score():
    metrics = SimpleNamespace(maintainability=100, complexity=1)
    assert not graph_is_complete({"nodes": [], "edges": [], "completeness":
                                  {"complete": True, "node_count": 0, "edge_count": 0}})
    assert not graph_is_complete({"nodes": [{"id": "a"}], "edges": []})
    assert not score_inputs_available(metrics, False)
    assert score_inputs_available(metrics, True)


def test_heuristics_are_nonblocking_and_preserve_authoritative_evidence():
    engine = ArchitectureRuleEngine()
    edges = [{"source": "src/a", "target": "db/concrete"}]
    inferred = rule("require_interface", "db/")
    assert engine.evaluate_quality_gate([inferred], edges, 0, 100).passed
    assert apply_boundary_rules(edges, [inferred])[0]["boundary_source"] == "heuristic"
    confirmed = {**edges[0], "boundary_status": "violates_boundary", "boundary_source": "authoritative"}
    assert apply_boundary_rules([confirmed], [inferred])[0]["boundary_source"] == "authoritative"






def test_report_readiness_is_a_durable_analysis_job_column():
    from sqlalchemy import update
    from app.models.analysis import AnalysisJob
    statement = str(update(AnalysisJob).where(AnalysisJob.id == 41).values(architecture_status="pending"))
    assert "analysis_jobs" in statement
    assert "architecture_status" in statement
    assert "dependency_graph" not in statement



@pytest.mark.asyncio
async def test_real_quality_gate_endpoint_uses_complete_persisted_graph(tmp_path):
    from datetime import datetime, timezone
    from app.api.v1.architecture import evaluate_architecture_quality_gate, _serialize_snapshot
    from app.db.base import Base
    import app.models  # register every table and relationship before create_all
    from app.models.user import User
    from app.models.organization import Organization
    from app.models.repository import Repository, RepositoryVisibility
    from app.models.analysis import AnalysisJob, AnalysisResult, AnalysisStatus, DependencyGraph, RepositoryMetrics
    from app.models.architecture import ArchitectureSnapshot, ArchitectureScore, ArchitectureRule
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    class AsyncDb:
        def __init__(self, session): self.session = session
        async def execute(self, statement): return self.session.execute(statement)
        async def commit(self): self.session.commit()
        async def rollback(self): self.session.rollback()

    engine = create_engine(f"sqlite:///{tmp_path / 'gate.db'}")
    Base.metadata.create_all(engine)
    edges = [{"source": f"src/{i:04d}", "target": f"safe/{i:04d}", "kind": "import"}
             for i in range(3001)]
    edges.append({"source": "src/critical", "target": "blocked/database", "kind": "import"})
    nodes = [{"id": f"src/{i:04d}"} for i in range(3001)] + [{"id": "src/critical"}]
    graph = {"version": 1, "completeness": {"complete": True, "node_count": len(nodes),
             "edge_count": len(edges)}, "nodes": nodes, "edges": edges}
    graph_json = json.dumps(graph)
    with Session(engine) as session:
        session.add(User(id=1, github_id=1, username="gate-test", email="gate@test.invalid"))
        session.add(Organization(id=1, name="Gate Test", slug="gate-test", owner_id=1))
        session.flush()
        session.add(Repository(id=8, organization_id=1, github_id=8, name="repo",
            full_name="gate/repo", visibility=RepositoryVisibility.PRIVATE, default_branch="main",
            clone_url="https://example.invalid/repo", html_url="https://example.invalid/repo"))
        session.flush()
        session.add(AnalysisJob(id=90, repository_id=8, status=AnalysisStatus.COMPLETED,
            progress=100, architecture_status="ready", completed_at=datetime.now(timezone.utc)))
        session.flush()
        session.add(AnalysisResult(id=91, analysis_job_id=90, summary="complete"))
        session.add(RepositoryMetrics(id=92, analysis_result_id=91, loc=10, files=3, classes=1,
            functions=1, complexity=1.0, maintainability=100.0))
        session.add(DependencyGraph(id=93, analysis_result_id=91, graph_data=graph_json))
        session.flush()
        snapshot = ArchitectureSnapshot(id=94, repository_id=8, analysis_result_id=91,
            snapshot_version=1, graph=graph_json)
        session.add(snapshot)
        session.flush()
        session.add(ArchitectureScore(id=95, architecture_snapshot_id=94, score=100.0,
            maintainability=100.0, coupling=100.0, cohesion=100.0, complexity=100.0))
        rule = ArchitectureRule(id=96, repository_id=8, name="No blocked dependency",
            rule_type="disallow_dependency", source_pattern="src/", target_pattern="blocked/",
            severity="critical", rationale="Blocked dependency", is_active=True)
        session.add(rule)
        session.commit()

        api = AsyncDb(session)
        limited = _serialize_snapshot(snapshot, score_available=True)
        assert len(limited.graph.edges) == 2500
        assert limited.graph.total_edge_count == len(edges)
        assert limited.graph.visualization_truncated is True
        verdict = await evaluate_architecture_quality_gate(1, 8, member=None, db=api)
        assert verdict.status == "FAILED"
        assert verdict.critical_violations_count == 1
        assert verdict.snapshot_id == 94 and verdict.analysis_result_id == 91
        assert verdict.evaluated_edge_count == len(edges) and verdict.source_edge_count == len(edges)
        assert verdict.evidence_complete is True

        rule.target_pattern = "missing/"
        session.commit()
        clean = await evaluate_architecture_quality_gate(1, 8, member=None, db=api)
        assert clean.status == "PASSED"

        graph["completeness"]["complete"] = False
        snapshot.graph = json.dumps(graph)
        session.commit()
        incomplete = await evaluate_architecture_quality_gate(1, 8, member=None, db=api)
        assert incomplete.status == "INDETERMINATE"
        assert incomplete.passed is False and incomplete.evidence_complete is False

        # A newer completed analysis without its own snapshot must not reuse the
        # older analysis's architecture evidence.
        session.add(AnalysisJob(id=97, repository_id=8, status=AnalysisStatus.COMPLETED,
            progress=100, architecture_status="pending", completed_at=datetime.now(timezone.utc)))
        session.flush()
        session.add(AnalysisResult(id=98, analysis_job_id=97, summary="newer result"))
        session.commit()
        newer = await evaluate_architecture_quality_gate(1, 8, member=None, db=api)
        assert newer.status == "INDETERMINATE"
        assert newer.snapshot_id is None and newer.analysis_result_id is None
    engine.dispose()


def _durability_database(tmp_path):
    """Create persisted organization/repository/job rows for worker lifecycle tests."""
    from datetime import datetime, timezone
    from app.db.base import Base
    import app.models
    from app.models.user import User
    from app.models.organization import Organization
    from app.models.repository import Repository, RepositoryVisibility
    from app.models.analysis import AnalysisJob, AnalysisResult, AnalysisStatus, DependencyGraph
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    engine = create_engine(f"sqlite:///{tmp_path / 'readiness.db'}")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        session.add(User(id=1, github_id=1, username="ready-test", email="ready@test.invalid"))
        session.add(Organization(id=1, name="Ready Test", slug="ready-test", owner_id=1))
        session.flush()
        session.add(Repository(id=8, organization_id=1, github_id=8, name="repo",
            full_name="ready/repo", visibility=RepositoryVisibility.PRIVATE,
            default_branch="main", clone_url="https://example.invalid/repo",
            html_url="https://example.invalid/repo"))
        session.flush()
        session.add(AnalysisJob(id=90, repository_id=8, status=AnalysisStatus.COMPLETED,
            progress=100, architecture_status="pending", completed_at=datetime.now(timezone.utc)))
        session.flush()
        session.add(AnalysisResult(id=91, analysis_job_id=90, summary="result"))
        session.add(DependencyGraph(id=93, analysis_result_id=91,
            graph_data=json.dumps({"nodes": [], "edges": []})))
        session.commit()
    return engine


class _SQLiteAsyncDb:
    """Small async-shaped adapter over a real SQLite session for service tests."""
    def __init__(self, engine):
        from sqlalchemy.orm import Session
        self.session = Session(engine)

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        self.session.close()

    async def execute(self, statement):
        return self.session.execute(statement)

    async def commit(self):
        self.session.commit()

    async def rollback(self):
        self.session.rollback()

    async def flush(self):
        self.session.flush()

    async def refresh(self, instance):
        self.session.refresh(instance)


@pytest.mark.asyncio
async def test_report_readiness_persists_across_graph_rewrite_and_new_session(tmp_path):
    from sqlalchemy.orm import Session
    from app.architecture.report_readiness import set_report_state
    from app.models.analysis import AnalysisJob, DependencyGraph

    engine = _durability_database(tmp_path)
    async with _SQLiteAsyncDb(engine) as db:
        await set_report_state(db, 90, "pending")
        await db.commit()
        graph = db.session.query(DependencyGraph).filter_by(analysis_result_id=91).one()
        graph.graph_data = json.dumps({"nodes": [{"id": "rewritten"}], "edges": []})
        await db.commit()

    # Reopening the database models process restart; lifecycle state is a job column,
    # independent from dependency_graph.graph_data.
    with Session(engine) as reopened:
        job = reopened.query(AnalysisJob).filter_by(id=90).one()
        graph = reopened.query(DependencyGraph).filter_by(analysis_result_id=91).one()
        assert job.architecture_status == "pending"
        assert json.loads(graph.graph_data)["nodes"][0]["id"] == "rewritten"
    engine.dispose()


@pytest.mark.asyncio
async def test_worker_redelivery_resumes_pending_architecture_after_persisted_crash(tmp_path, monkeypatch):
    from sqlalchemy.orm import Session
    from app.models.analysis import AnalysisJob
    from app.workers import analysis_tasks

    engine = _durability_database(tmp_path)
    monkeypatch.setattr(analysis_tasks, "SessionLocal", lambda: _SQLiteAsyncDb(engine))
    assert analysis_tasks.celery_app.conf.task_acks_late is True
    assert analysis_tasks.celery_app.conf.task_reject_on_worker_lost is True

    class CrashThenSucceedArchitectureService:
        calls = 0
        def __init__(self, db):
            self.db = db
        async def generate_architecture(self, *, organization_id, repository_id, analysis_id):
            assert (organization_id, repository_id, analysis_id) == (1, 8, 90)
            type(self).calls += 1
            if type(self).calls == 1:
                # Simulate worker death after PENDING was committed. BaseException
                # deliberately bypasses normal retry handling, like process loss.
                raise KeyboardInterrupt("simulated worker loss")
            return object()

    class MemoryService:
        def __init__(self, db): pass
        async def reconcile_memory(self, **kwargs):
            assert kwargs == {"organization_id": 1, "repository_id": 8, "analysis_id": 90}

    monkeypatch.setattr(analysis_tasks, "ArchitectureService", CrashThenSucceedArchitectureService)
    monkeypatch.setattr(analysis_tasks, "ArchitectureMemoryService", MemoryService)
    with pytest.raises(KeyboardInterrupt, match="simulated worker loss"):
        await analysis_tasks._run_analysis_async(90)

    with Session(engine) as restarted:
        assert restarted.query(AnalysisJob).filter_by(id=90).one().architecture_status == "pending"

    # Redelivery runs the real worker entry point in a new session. A completed
    # analysis is not re-executed; only its pending architecture step is resumed.
    result = await analysis_tasks._run_analysis_async(90)
    assert result["status"] == "completed"
    with Session(engine) as restarted:
        assert restarted.query(AnalysisJob).filter_by(id=90).one().architecture_status == "ready"
    assert CrashThenSucceedArchitectureService.calls == 2
    repeated = await analysis_tasks._run_analysis_async(90)
    assert repeated["status"] == "already_completed"
    assert CrashThenSucceedArchitectureService.calls == 2
    engine.dispose()


@pytest.mark.asyncio
async def test_architecture_worker_retry_and_exhaustion_persist_terminal_readiness(tmp_path, monkeypatch):
    from sqlalchemy.orm import Session
    from app.models.analysis import AnalysisJob
    from app.workers import analysis_tasks

    engine = _durability_database(tmp_path)

    async def no_wait():
        return None

    monkeypatch.setattr(analysis_tasks.asyncio, "sleep", lambda *_args: no_wait())

    class FlakyArchitectureService:
        calls = 0
        def __init__(self, db): pass
        async def generate_architecture(self, **kwargs):
            type(self).calls += 1
            if type(self).calls == 1:
                raise ConnectionError("temporary snapshot storage outage")
            return object()

    monkeypatch.setattr(analysis_tasks, "ArchitectureService", FlakyArchitectureService)
    async with _SQLiteAsyncDb(engine) as db:
        assert await analysis_tasks._generate_architecture_with_retries(
            db, organization_id=1, repository_id=8, analysis_id=90, attempts=3
        ) is True
    with Session(engine) as session:
        assert session.query(AnalysisJob).filter_by(id=90).one().architecture_status == "ready"
    assert FlakyArchitectureService.calls == 2

    class AlwaysFailArchitectureService:
        calls = 0
        def __init__(self, db): pass
        async def generate_architecture(self, **kwargs):
            type(self).calls += 1
            raise ConnectionError("snapshot generation still unavailable")

    monkeypatch.setattr(analysis_tasks, "ArchitectureService", AlwaysFailArchitectureService)
    async with _SQLiteAsyncDb(engine) as db:
        assert await analysis_tasks._generate_architecture_with_retries(
            db, organization_id=1, repository_id=8, analysis_id=90, attempts=3
        ) is False
    with Session(engine) as session:
        assert session.query(AnalysisJob).filter_by(id=90).one().architecture_status == "failed"
    assert AlwaysFailArchitectureService.calls == 3
    engine.dispose()
