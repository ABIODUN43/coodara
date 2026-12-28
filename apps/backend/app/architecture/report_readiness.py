"""Durable per-analysis architecture snapshot readiness."""
from sqlalchemy import update
from app.models.analysis import AnalysisJob


async def set_report_state(db, analysis_id: int, state: str):
    await db.execute(
        update(AnalysisJob)
        .where(AnalysisJob.id == analysis_id)
        .values(architecture_status=state)
    )
