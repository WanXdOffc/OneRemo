"""Add custom_modules table for Admin AI Code Forge.

Revision ID: 0008_custom_modules_forge
Revises: 0007_admin_rbac_settings_audit
Create Date: 2026-12-30 07:18:00
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0008_custom_modules_forge"
down_revision: Union[str, Sequence[str], None] = "0007_admin_rbac_settings_audit"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "DO $$ BEGIN "
        "CREATE TYPE custom_module_kind AS ENUM ('SCENE_MODULE', 'EFFECT_OVERLAY', 'FULL_TEMPLATE'); "
        "EXCEPTION WHEN duplicate_object THEN null; END $$;"
    )
    op.execute(
        "DO $$ BEGIN "
        "CREATE TYPE custom_module_status AS ENUM ('DRAFT', 'PUBLISHED_FOR_AI', 'PUBLISHED_STORE', 'ARCHIVED'); "
        "EXCEPTION WHEN duplicate_object THEN null; END $$;"
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS custom_modules (
            id UUID PRIMARY KEY,
            slug VARCHAR(80) NOT NULL UNIQUE,
            name VARCHAR(160) NOT NULL,
            module_kind custom_module_kind NOT NULL DEFAULT 'SCENE_MODULE',
            description TEXT NOT NULL DEFAULT '',
            style_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
            source_tsx TEXT NOT NULL,
            compiled_js TEXT NOT NULL,
            props_schema_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            preview_image_url TEXT NULL,
            status custom_module_status NOT NULL DEFAULT 'DRAFT',
            version INTEGER NOT NULL DEFAULT 1,
            created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_custom_modules_slug ON custom_modules (slug);"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_custom_modules_status ON custom_modules (status);"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_custom_modules_created_by ON custom_modules (created_by);"
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS custom_modules;")
    op.execute("DROP TYPE IF EXISTS custom_module_status;")
    op.execute("DROP TYPE IF EXISTS custom_module_kind;")
