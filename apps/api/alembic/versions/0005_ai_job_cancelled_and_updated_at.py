"""Add CANCELLED enum value and updated_at column to ai_jobs for stale recovery & user cancellation.

Revision ID: 0005_ai_job_cancelled_and_updated_at
Revises: 0004_ai_job_pass3_polish
Create Date: 2026-12-29 09:35:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_ai_job_cancel_updated"
down_revision: Union[str, Sequence[str], None] = "0004_ai_job_pass3_polish"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE ai_job_status ADD VALUE IF NOT EXISTS 'CANCELLED'")
    op.execute(
        "ALTER TABLE ai_jobs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()"
    )


def downgrade() -> None:
    op.drop_column("ai_jobs", "updated_at")
