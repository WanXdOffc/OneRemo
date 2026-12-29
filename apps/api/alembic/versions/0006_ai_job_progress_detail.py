"""Add progress_detail column to ai_jobs for granular sub-stage telemetry.

Revision ID: 0006_ai_job_progress_detail
Revises: 0005_ai_job_cancel_updated
Create Date: 2026-12-29 09:50:00
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0006_ai_job_progress_detail"
down_revision: Union[str, Sequence[str], None] = "0005_ai_job_cancel_updated"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE ai_jobs ADD COLUMN IF NOT EXISTS progress_detail VARCHAR(255) NULL"
    )


def downgrade() -> None:
    op.drop_column("ai_jobs", "progress_detail")
