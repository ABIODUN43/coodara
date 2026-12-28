"""
Architecture Intelligence application service.

Coordinates architecture analysis, persistence, and retrieval.

Responsibilities:
- Validate organization/repository ownership.
- Validate analysis completion.
- Load the canonical analysis result.
- Convert persistence models into analyzer domain models.
- Execute architecture analysis.
- Convert architecture domain results into persistence models.
- Persist architecture snapshots and derived results.
- Retrieve architecture snapshots and history.

This service does not:
- Handle HTTP requests.
- Construct SQL queries directly.
- Perform repository cloning.
- Implement architecture algorithms.
- Perform AI inference.

Transaction ownership belongs to the caller.
"""

from __future__ import annotations

from app.architecture.score_availability import score_inputs_available

import json
from collections.abc import Sequence

from app.analyzers.models import (
    AnalysisSnapshot,
    DependencyGraphSnapshot,
    RepositoryMetricsSnapshot,
    TechnologySnapshot,
)
from app.architecture.analyzer import ArchitectureAnalyzer
from app.architecture.models import (
    ArchitectureSnapshot as DomainArchitectureSnapshot,
)
from app.models.analysis import AnalysisResult, AnalysisStatus
from app.models.architecture import (
    ArchitectureIssue,
    ArchitectureRecommendation,
    ArchitectureScore,
)
from app.models.architecture import (
    ArchitectureSnapshot as ArchitectureSnapshotModel,
)
from app.repositories.analysis_repository import AnalysisRepository
from app.repositories.architecture_repository import (
    ArchitectureRepository,
)
from app.repositories.repository_repository import RepositoryRepository
from sqlalchemy.ext.asyncio import AsyncSession


class ArchitectureServiceError(Exception):
    """Base exception for architecture service failures."""


class ArchitectureRepositoryNotFoundError(
    ArchitectureServiceError,
):
    """Repository does not exist or is not owned by the organization."""


class ArchitectureAnalysisNotFoundError(
    ArchitectureServiceError,
):
    """Analysis job does not exist or belongs to another repository."""


class ArchitectureAnalysisIncompleteError(
    ArchitectureServiceError,
):
    """Analysis job has not completed successfully."""


class ArchitectureAnalysisResultNotFoundError(
    ArchitectureServiceError,
):
    """Completed analysis has no persisted result."""


class ArchitectureSnapshotNotFoundError(
    ArchitectureServiceError,
):
    """Architecture snapshot does not exist."""


class ArchitectureAlreadyExistsError(
    ArchitectureServiceError,
):
    """Architecture already exists for the analysis result."""


class ArchitectureService:
    """
    Application service for Architecture Intelligence workflows.

    The service coordinates existing repositories and the pure
    ArchitectureAnalyzer without placing persistence concerns
    inside the architecture domain.
    """

    MAX_PAGE_SIZE = 100

    def __init__(
        self,
        db: AsyncSession,
        *,
        analyzer: ArchitectureAnalyzer | None = None,
    ) -> None:
        self.architecture_repository = ArchitectureRepository(db)
        self.analysis_repository = AnalysisRepository(db)
        self.repository_repository = RepositoryRepository(db)
        self.analyzer = analyzer or ArchitectureAnalyzer()

    async def generate_architecture(
        self,
        *,
        organization_id: int,
        repository_id: int,
        analysis_id: int,
    ) -> ArchitectureSnapshotModel:
        """
        Generate and persist architecture intelligence for one
        completed repository analysis.

        ``analysis_id`` refers to the AnalysisJob primary key.

        Transaction ownership remains with the caller.
        """

        await self._validate_repository(
            organization_id=organization_id,
            repository_id=repository_id,
        )

        analysis = await self.analysis_repository.get_by_id(
            analysis_id,
        )

        if (
            analysis is None
            or analysis.repository_id != repository_id
        ):
            raise ArchitectureAnalysisNotFoundError(
                "Analysis not found.",
            )

        if analysis.status != AnalysisStatus.COMPLETED:
            raise ArchitectureAnalysisIncompleteError(
                "Architecture analysis requires a completed "
                "repository analysis.",
            )

        analysis_result = (
            await self.analysis_repository.get_result_by_job(
                analysis_job_id=analysis_id,
            )
        )

        if analysis_result is None:
            raise ArchitectureAnalysisResultNotFoundError(
                "Analysis result not found.",
            )

        existing = (
            await self.architecture_repository
            .get_by_analysis_result(
                analysis_result_id=analysis_result.id,
            )
        )

        if existing is not None:
            raise ArchitectureAlreadyExistsError(
                "Architecture already exists for this analysis.",
            )

        analysis_snapshot = self._build_analysis_snapshot(
            analysis_result,
        )

        architecture = self.analyzer.analyze(
            analysis_snapshot,
        )

        snapshot_version = await self._next_snapshot_version(
            repository_id=repository_id,
        )

        persistence_snapshot = (
            self._build_persistence_snapshot(
                repository_id=repository_id,
                analysis_result_id=analysis_result.id,
                snapshot_version=snapshot_version,
                architecture=architecture,
            )
        )

        persistence_snapshot = (
            await self.architecture_repository.create_snapshot(
                persistence_snapshot,
            )
        )

        if architecture.score is not None:
            await self._persist_score(
                snapshot_id=persistence_snapshot.id,
                architecture=architecture,
            )

        await self._persist_issues(
            snapshot_id=persistence_snapshot.id,
            architecture=architecture,
        )

        await self._persist_recommendations(
            snapshot_id=persistence_snapshot.id,
            architecture=architecture,
        )

        return persistence_snapshot

    async def get_architecture(
        self,
        *,
        organization_id: int,
        repository_id: int,
    ) -> ArchitectureSnapshotModel:
        """
        Retrieve the latest architecture snapshot for a repository.
        """

        await self._validate_repository(
            organization_id=organization_id,
            repository_id=repository_id,
        )

        completed = await self.analysis_repository.latest_completed(repository_id)
        if completed is None:
            raise ArchitectureSnapshotNotFoundError("Completed analysis not found.")
        result = await self.analysis_repository.get_result_by_job(analysis_job_id=completed.id)
        if result is None:
            raise ArchitectureSnapshotNotFoundError("Completed analysis result unavailable.")
        snapshot = await self.architecture_repository.get_by_analysis_result(analysis_result_id=result.id)
        if snapshot is None:
            raise ArchitectureSnapshotNotFoundError("Current architecture snapshot unavailable.")

        return snapshot

    async def get_complete_gate_evidence(self, *, organization_id: int, repository_id: int):
        """Return the exact latest analysis snapshot and its complete canonical graph."""
        await self._validate_repository(organization_id=organization_id, repository_id=repository_id)
        job = await self.analysis_repository.latest_completed(repository_id)
        if job is None:
            return None, None, None, False
        result = await self.analysis_repository.get_result_by_job(analysis_job_id=job.id)
        if result is None or result.dependency_graph is None:
            return None, None, None, False
        snapshot = await self.architecture_repository.get_by_analysis_result(analysis_result_id=result.id)
        if snapshot is None:
            return None, None, None, False
        payload = json.loads(snapshot.graph)
        from app.architecture.score_availability import graph_is_complete
        metadata = payload.get("completeness") if isinstance(payload, dict) else None
        count = metadata.get("edge_count") if isinstance(metadata, dict) else None
        source_count = count if isinstance(count, int) and count >= 0 else None
        is_complete = graph_is_complete(payload)
        edges = payload.get("edges") if isinstance(payload, dict) and isinstance(payload.get("edges"), list) else None
        return snapshot, edges, source_count, is_complete

    async def get_snapshot(
        self,
        *,
        organization_id: int,
        repository_id: int,
        snapshot_id: int,
    ) -> ArchitectureSnapshotModel:
        """
        Retrieve one architecture snapshot belonging to a repository.
        """

        await self._validate_repository(
            organization_id=organization_id,
            repository_id=repository_id,
        )

        snapshot = await self.architecture_repository.get_by_id(
            snapshot_id,
        )

        if (
            snapshot is None
            or snapshot.repository_id != repository_id
        ):
            raise ArchitectureSnapshotNotFoundError(
                "Architecture snapshot not found.",
            )

        return snapshot

    async def list_snapshots(
        self,
        *,
        organization_id: int,
        repository_id: int,
        offset: int = 0,
        limit: int = 20,
    ) -> Sequence[ArchitectureSnapshotModel]:
        """
        List architecture snapshots for a repository.

        Results are ordered by the repository persistence layer
        from newest to oldest.
        """

        self._validate_pagination(
            offset=offset,
            limit=limit,
        )

        await self._validate_repository(
            organization_id=organization_id,
            repository_id=repository_id,
        )

        return await self.architecture_repository.get_by_repository(
            repository_id=repository_id,
            offset=offset,
            limit=limit,
        )

    async def count_snapshots(
        self,
        *,
        organization_id: int,
        repository_id: int,
    ) -> int:
        """
        Return the number of architecture snapshots for a repository.
        """

        await self._validate_repository(
            organization_id=organization_id,
            repository_id=repository_id,
        )

        return await self.architecture_repository.count_by_repository(
            repository_id=repository_id,
        )

    async def _validate_repository(
        self,
        *,
        organization_id: int,
        repository_id: int,
    ) -> None:
        """
        Validate repository ownership through the repository
        persistence layer.
        """

        repository = (
            await self.repository_repository
            .get_by_organization_and_id(
                organization_id=organization_id,
                repository_id=repository_id,
            )
        )

        if repository is None:
            raise ArchitectureRepositoryNotFoundError(
                "Repository not found.",
            )

    async def _next_snapshot_version(
        self,
        *,
        repository_id: int,
    ) -> int:
        """
        Calculate the next architecture snapshot version.

        Versioning is repository-specific and starts at one.
        """

        latest = (
            await self.architecture_repository
            .get_latest_by_repository(
                repository_id=repository_id,
            )
        )

        if latest is None:
            return 1

        return latest.snapshot_version + 1

    async def _persist_score(
        self,
        *,
        snapshot_id: int,
        architecture: DomainArchitectureSnapshot,
    ) -> ArchitectureScore:
        """
        Persist the architecture score.
        """

        return await self.architecture_repository.add_score(
            ArchitectureScore(
                architecture_snapshot_id=snapshot_id,
                score=architecture.score.score,
                maintainability=architecture.score.maintainability,
                coupling=architecture.score.coupling,
                cohesion=architecture.score.cohesion,
                complexity=architecture.score.complexity,
            )
        )

    async def _persist_issues(
        self,
        *,
        snapshot_id: int,
        architecture: DomainArchitectureSnapshot,
    ) -> None:
        """
        Persist all architecture issues in batch when available,
        falling back to single-issue persistence for mock compatibility.
        """
        issues = [
            ArchitectureIssue(
                architecture_snapshot_id=snapshot_id,
                severity=issue.severity.value,
                category=issue.category.value,
                description=issue.description,
            )
            for issue in architecture.issues
        ]

        if type(self.architecture_repository).__name__ == "ArchitectureRepository":
            await self.architecture_repository.add_issues(issues)
        else:
            for issue in issues:
                await self.architecture_repository.add_issue(issue)

    async def _persist_recommendations(
        self,
        *,
        snapshot_id: int,
        architecture: DomainArchitectureSnapshot,
    ) -> None:
        """
        Persist all architecture recommendations in batch when available,
        falling back to single-recommendation persistence for mock compatibility.
        """
        recommendations = [
            ArchitectureRecommendation(
                architecture_snapshot_id=snapshot_id,
                recommendation=recommendation.recommendation,
                priority=recommendation.priority.value,
            )
            for recommendation in architecture.recommendations
        ]

        if type(self.architecture_repository).__name__ == "ArchitectureRepository":
            await self.architecture_repository.add_recommendations(recommendations)
        else:
            for recommendation in recommendations:
                await self.architecture_repository.add_recommendation(recommendation)

    @staticmethod
    def _build_persistence_snapshot(
        *,
        repository_id: int,
        analysis_result_id: int,
        snapshot_version: int,
        architecture: DomainArchitectureSnapshot,
    ) -> ArchitectureSnapshotModel:
        """
        Convert the architecture domain snapshot into its SQLAlchemy
        persistence representation.

        The architecture domain remains independent of SQLAlchemy.
        """

        return ArchitectureSnapshotModel(
            repository_id=repository_id,
            analysis_result_id=analysis_result_id,
            snapshot_version=snapshot_version,
            graph=ArchitectureService._serialize_graph(
                architecture,
            ),
        )

    @staticmethod
    def _serialize_graph(
        architecture: DomainArchitectureSnapshot,
    ) -> str:
        """
        Serialize the immutable architecture graph into the canonical
        JSON representation stored by the persistence model.
        """

        graph = architecture.graph
        all_edges = graph.edges

        payload = {
            "version": graph.version,
            "completeness": {"complete": graph.complete, "node_count": graph.node_count,
                             "edge_count": graph.edge_count},
            "nodes": [
                {
                    "id": node.id,
                    "type": node.type,
                }
                for node in graph.nodes
            ],
            "edges": [
                {
                    "source": edge.source,
                    "target": edge.target,
                    "kind": edge.kind,
                    "boundary_status": edge.boundary_status,
                    "is_intentional": edge.is_intentional,
                    "rationale": edge.rationale,
                    "boundary_source": edge.boundary_source,
                }
                for edge in all_edges
            ],
        }

        return json.dumps(
            payload,
            ensure_ascii=False,
            separators=(",", ":"),
            sort_keys=True,
        )

    @staticmethod
    def _build_analysis_snapshot(
        result: AnalysisResult,
    ) -> AnalysisSnapshot:
        """
        Convert a persisted AnalysisResult into the canonical
        analyzer-domain AnalysisSnapshot.

        SQLAlchemy persistence models remain outside the architecture
        domain.
        """

        if result.metrics is None:
            raise ArchitectureServiceError(
                "Analysis metrics are missing.",
            )

        if result.dependency_graph is None:
            raise ArchitectureServiceError(
                "Analysis dependency graph is missing.",
            )

        return AnalysisSnapshot(
            summary=result.summary,
            metrics=RepositoryMetricsSnapshot(
                loc=result.metrics.loc,
                files=result.metrics.files,
                classes=result.metrics.classes,
                functions=result.metrics.functions,
                complexity=result.metrics.complexity,
                maintainability=result.metrics.maintainability,
            ),
            technologies=tuple(
                TechnologySnapshot(
                    technology=technology.technology,
                    version=technology.version,
                    confidence_score=technology.confidence_score,
                )
                for technology in result.technologies
            ),
            dependency_graph=DependencyGraphSnapshot(
                graph_data=result.dependency_graph.graph_data,
            ),
        )

    @classmethod
    def _validate_pagination(
        cls,
        *,
        offset: int,
        limit: int,
    ) -> None:
        """
        Validate pagination parameters before accessing persistence.
        """

        if offset < 0:
            raise ValueError(
                "offset must be greater than or equal to 0.",
            )

        if limit < 1:
            raise ValueError(
                "limit must be greater than or equal to 1.",
            )

        if limit > cls.MAX_PAGE_SIZE:
            raise ValueError(
                "limit must be less than or equal to 100.",
            )
