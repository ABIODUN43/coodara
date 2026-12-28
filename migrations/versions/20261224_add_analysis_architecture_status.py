"""Persist architecture snapshot readiness on analysis jobs."""
from alembic import op
import sqlalchemy as sa

revision = "20261224_arch_status"
down_revision = "b2c3d4e5f6a7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "analysis_jobs",
        sa.Column("architecture_status", sa.String(length=16), nullable=False, server_default="pending"),
    )


def downgrade() -> None:
    op.drop_column("analysis_jobs", "architecture_status")
