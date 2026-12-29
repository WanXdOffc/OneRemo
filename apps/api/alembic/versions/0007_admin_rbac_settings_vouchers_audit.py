"""Add 3-role RBAC, user bans, system_settings, vouchers, admin_audit_logs, template catalog metadata, and transaction price snapshots.

Revision ID: 0007_admin_rbac_settings_audit
Revises: 0006_ai_job_progress_detail
Create Date: 2026-12-30 06:55:00
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0007_admin_rbac_settings_audit"
down_revision: Union[str, Sequence[str], None] = "0006_ai_job_progress_detail"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Extend user_role enum to support FREE | PREMIUM | ADMIN (while keeping legacy USER safe)
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'FREE'")
        op.execute("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'PREMIUM'")

    # 2. Update users table: ban tracking + premium_expires_at + default FREE role
    op.execute(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT false"
    )
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_reason TEXT NULL")
    op.execute(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ NULL"
    )
    op.execute(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_expires_at TIMESTAMPTZ NULL"
    )
    op.execute(
        "UPDATE users SET premium_expires_at = plan_expires_at "
        "WHERE premium_expires_at IS NULL AND plan_expires_at IS NOT NULL"
    )
    op.execute(
        "UPDATE users SET role = 'PREMIUM' WHERE role = 'USER' AND plan = 'PREMIUM'"
    )
    op.execute(
        "UPDATE users SET role = 'FREE' WHERE role = 'USER' AND plan = 'FREE'"
    )
    op.execute("ALTER TABLE users ALTER COLUMN role SET DEFAULT 'FREE'")

    # 3. Extend templates table for admin catalog management
    op.execute(
        "DO $$ BEGIN "
        "CREATE TYPE template_status AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED'); "
        "EXCEPTION WHEN duplicate_object THEN null; END $$;"
    )
    op.execute(
        "ALTER TABLE templates ADD COLUMN IF NOT EXISTS original_price_idr INTEGER NULL"
    )
    op.execute(
        "ALTER TABLE templates ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false"
    )
    op.execute(
        "ALTER TABLE templates ADD COLUMN IF NOT EXISTS status template_status NOT NULL DEFAULT 'PUBLISHED'"
    )
    op.execute(
        "ALTER TABLE templates ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0"
    )

    # 4. Extend transactions table with checkout price & plan snapshot columns
    op.execute(
        "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS amount_paid INTEGER NULL"
    )
    op.execute(
        "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS voucher_code VARCHAR(64) NULL"
    )
    op.execute(
        "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS plan_snapshot_json JSONB NULL"
    )
    op.execute(
        "UPDATE transactions SET amount_paid = amount_idr WHERE amount_paid IS NULL"
    )

    # 5. Create system_settings table & seed live defaults
    op.create_table(
        "system_settings",
        sa.Column("key", sa.String(length=120), primary_key=True),
        sa.Column("value_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "updated_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    op.execute(
        """
        INSERT INTO system_settings (key, value_json) VALUES
        (
            'pricing_premium_monthly',
            '{"price_idr": 149000, "original_price_idr": 199000, "ai_quota": 50, "render_quota": 50, "max_duration_sec": 60, "is_active": true}'::jsonb
        ),
        (
            'pricing_free_defaults',
            '{"ai_quota": 1, "render_quota": 3, "max_duration_sec": 30}'::jsonb
        ),
        (
            'retention_policy',
            '{"render_mp4_hours": 48, "failed_jobs_days": 14}'::jsonb
        )
        ON CONFLICT (key) DO NOTHING;
        """
    )

    # 6. Create vouchers table
    op.execute(
        "DO $$ BEGIN "
        "CREATE TYPE voucher_discount_type AS ENUM ('PERCENT', 'FIXED_IDR'); "
        "EXCEPTION WHEN duplicate_object THEN null; END $$;"
    )
    voucher_discount_enum = postgresql.ENUM(
        "PERCENT",
        "FIXED_IDR",
        name="voucher_discount_type",
        create_type=False,
    )
    op.create_table(
        "vouchers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(length=64), nullable=False, unique=True),
        sa.Column("discount_type", voucher_discount_enum, nullable=False),
        sa.Column("discount_value", sa.Integer(), nullable=False),
        sa.Column("max_uses", sa.Integer(), nullable=True),
        sa.Column("used_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index("ix_vouchers_code", "vouchers", ["code"], unique=True)

    # 7. Create admin_audit_logs table
    op.create_table(
        "admin_audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "admin_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("action", sa.String(length=80), nullable=False),
        sa.Column("target_type", sa.String(length=40), nullable=False),
        sa.Column("target_id", sa.String(length=80), nullable=True),
        sa.Column("before_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("after_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index("ix_admin_audit_logs_admin_id", "admin_audit_logs", ["admin_id"])
    op.create_index("ix_admin_audit_logs_action", "admin_audit_logs", ["action"])
    op.create_index("ix_admin_audit_logs_target_type", "admin_audit_logs", ["target_type"])
    op.create_index("ix_admin_audit_logs_created_at", "admin_audit_logs", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_admin_audit_logs_created_at", table_name="admin_audit_logs")
    op.drop_index("ix_admin_audit_logs_target_type", table_name="admin_audit_logs")
    op.drop_index("ix_admin_audit_logs_action", table_name="admin_audit_logs")
    op.drop_index("ix_admin_audit_logs_admin_id", table_name="admin_audit_logs")
    op.drop_table("admin_audit_logs")

    op.drop_index("ix_vouchers_code", table_name="vouchers")
    op.drop_table("vouchers")
    op.execute("DROP TYPE IF EXISTS voucher_discount_type")

    op.drop_table("system_settings")

    op.drop_column("transactions", "plan_snapshot_json")
    op.drop_column("transactions", "voucher_code")
    op.drop_column("transactions", "amount_paid")

    op.drop_column("templates", "sort_order")
    op.drop_column("templates", "status")
    op.drop_column("templates", "is_featured")
    op.drop_column("templates", "original_price_idr")
    op.execute("DROP TYPE IF EXISTS template_status")

    op.drop_column("users", "premium_expires_at")
    op.drop_column("users", "banned_at")
    op.drop_column("users", "ban_reason")
    op.drop_column("users", "is_banned")
