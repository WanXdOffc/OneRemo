"""Add POLISHING enum value plus active_skills & qa_report_json telemetry to ai_jobs.

Revision ID: 0004_ai_job_pass3_polish
Revises: 0003_user_assets_cutout_url
Create Date: 2026-12-29 09:05:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0004_ai_job_pass3_polish"
down_revision: Union[str, Sequence[str], None] = "0003_user_assets_cutout_url"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE ai_job_status ADD VALUE IF NOT EXISTS 'POLISHING'")
    op.add_column(
        "ai_jobs",
        sa.Column(
            "active_skills",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default="[]",
        ),
    )
    op.add_column(
        "ai_jobs",
        sa.Column(
            "qa_report_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("ai_jobs", "qa_report_json")
    op.drop_column("ai_jobs", "active_skills")
