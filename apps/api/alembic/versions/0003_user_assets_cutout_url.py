"""Add cutout_url column to user_assets for auto background removal cutouts.

Revision ID: 0003_user_assets_cutout_url
Revises: 0002_ai_motion_recipes_pgvector
Create Date: 2026-12-29 08:05:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_user_assets_cutout_url"
down_revision: Union[str, Sequence[str], None] = "0002_ai_motion_recipes_pgvector"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "user_assets",
        sa.Column("cutout_url", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("user_assets", "cutout_url")
