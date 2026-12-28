"""Add pgvector extension, ai_motion_recipes, recipe_feedbacks, and ai_jobs recall metadata.

Revision ID: 0002_ai_motion_recipes_pgvector
Revises: 0001_initial_schema
Create Date: 2026-12-29 07:40:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

revision: str = "0002_ai_motion_recipes_pgvector"
down_revision: Union[str, Sequence[str], None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Enable pgvector extension in PostgreSQL / Supabase
    op.execute("CREATE EXTENSION IF NOT EXISTS vector;")

    # 2. Add recipe recall & freeform tracking columns to ai_jobs
    op.add_column(
        "ai_jobs",
        sa.Column(
            "recalled_recipe_ids",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
    )
    op.add_column(
        "ai_jobs",
        sa.Column(
            "used_freeform_canvas",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )

    # 3. Create ai_motion_recipes table
    op.create_table(
        "ai_motion_recipes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "source_template_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("templates.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "source_project_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("projects.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "creator_user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column(
            "recipe_type",
            sa.Enum(
                "FULL_BLUEPRINT",
                "SCENE_RECIPE",
                "FREEFORM_EFFECT",
                "FX_PRESET",
                name="recipe_type",
            ),
            nullable=False,
            server_default="FULL_BLUEPRINT",
        ),
        sa.Column("primary_style", sa.String(length=64), nullable=False),
        sa.Column(
            "tags",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("visual_description", sa.Text(), nullable=False),
        sa.Column(
            "recipe_payload_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column("embedding", Vector(768), nullable=False),
        sa.Column(
            "status",
            sa.Enum("CANDIDATE", "VERIFIED", "REJECTED", name="recipe_status"),
            nullable=False,
            server_default="CANDIDATE",
        ),
        sa.Column("quality_score", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("usage_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("upvotes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("downvotes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )

    op.create_index("ix_ai_motion_recipes_source_template_id", "ai_motion_recipes", ["source_template_id"])
    op.create_index("ix_ai_motion_recipes_source_project_id", "ai_motion_recipes", ["source_project_id"])
    op.create_index("ix_ai_motion_recipes_creator_user_id", "ai_motion_recipes", ["creator_user_id"])
    op.create_index("ix_ai_motion_recipes_primary_style", "ai_motion_recipes", ["primary_style"])
    op.create_index("ix_ai_motion_recipes_status", "ai_motion_recipes", ["status"])

    # HNSW cosine similarity index (works cleanly on empty or small tables unlike IVFFlat)
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_ai_motion_recipes_embedding_hnsw "
        "ON ai_motion_recipes USING hnsw (embedding vector_cosine_ops);"
    )

    # 4. Create recipe_feedbacks table with unique (user_id, project_id)
    op.create_table(
        "recipe_feedbacks",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "project_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "recipe_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("ai_motion_recipes.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "rating",
            sa.Enum("UP", "DOWN", "SAVE_STYLE", name="recipe_feedback_rating"),
            nullable=False,
        ),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint("user_id", "project_id", name="uq_recipe_feedbacks_user_project"),
    )

    op.create_index("ix_recipe_feedbacks_user_id", "recipe_feedbacks", ["user_id"])
    op.create_index("ix_recipe_feedbacks_project_id", "recipe_feedbacks", ["project_id"])
    op.create_index("ix_recipe_feedbacks_recipe_id", "recipe_feedbacks", ["recipe_id"])


def downgrade() -> None:
    op.drop_table("recipe_feedbacks")
    op.execute("DROP INDEX IF EXISTS ix_ai_motion_recipes_embedding_hnsw;")
    op.drop_table("ai_motion_recipes")
    op.drop_column("ai_jobs", "used_freeform_canvas")
    op.drop_column("ai_jobs", "recalled_recipe_ids")
    op.execute("DROP TYPE IF EXISTS recipe_feedback_rating;")
    op.execute("DROP TYPE IF EXISTS recipe_status;")
    op.execute("DROP TYPE IF EXISTS recipe_type;")
