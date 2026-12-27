from __future__ import annotations

import enum
import uuid
from datetime import datetime
from typing import Any, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


# =============================================================================
# PostgreSQL Enums (100% aligned with docs/DATABASE_SCHEMA.md)
# =============================================================================


class UserRole(str, enum.Enum):
    USER = "USER"
    ADMIN = "ADMIN"


class PlanType(str, enum.Enum):
    FREE = "FREE"
    PREMIUM = "PREMIUM"


class AssetFileType(str, enum.Enum):
    IMAGE = "IMAGE"
    VIDEO = "VIDEO"
    AUDIO = "AUDIO"


class AssetRole(str, enum.Enum):
    HERO_PHOTO = "HERO_PHOTO"
    DEVICE_FRAME = "DEVICE_FRAME"
    STICKER = "STICKER"
    BACKGROUND = "BACKGROUND"
    LOGO = "LOGO"
    AUDIO_TRACK = "AUDIO_TRACK"


class TemplateCategory(str, enum.Enum):
    LYRICS = "LYRICS"
    SHOWCASE = "SHOWCASE"
    VELOCITY = "VELOCITY"
    MINIMALIST = "MINIMALIST"
    PROMO = "PROMO"


class TemplateSourceType(str, enum.Enum):
    STORE = "STORE"
    AI_TIKTOK = "AI_TIKTOK"
    AI_PROMPT = "AI_PROMPT"
    AI_HYBRID = "AI_HYBRID"


class AcquiredVia(str, enum.Enum):
    PURCHASED = "PURCHASED"
    AI_GENERATED = "AI_GENERATED"
    ADMIN_GRANT = "ADMIN_GRANT"


class AIJobMode(str, enum.Enum):
    TIKTOK_URL = "TIKTOK_URL"
    PROMPT = "PROMPT"
    HYBRID = "HYBRID"


class AIJobStatus(str, enum.Enum):
    QUEUED = "QUEUED"
    SCRAPING = "SCRAPING"
    ANALYZING = "ANALYZING"
    GENERATING = "GENERATING"
    DONE = "DONE"
    FAILED = "FAILED"


class RenderJobStatus(str, enum.Enum):
    QUEUED = "QUEUED"
    RENDERING = "RENDERING"
    UPLOADING = "UPLOADING"
    DONE = "DONE"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class TransactionItemType(str, enum.Enum):
    TEMPLATE = "TEMPLATE"
    PREMIUM_SUB = "PREMIUM_SUB"
    RENDER_QUOTA = "RENDER_QUOTA"


class TransactionStatus(str, enum.Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    EXPIRED = "EXPIRED"
    FAILED = "FAILED"


# =============================================================================
# 1. users
# =============================================================================


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    avatar_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    google_id: Mapped[Optional[str]] = mapped_column(
        String(255), unique=True, nullable=True, index=True
    )
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role"),
        nullable=False,
        default=UserRole.USER,
        server_default=UserRole.USER.value,
    )
    plan: Mapped[PlanType] = mapped_column(
        SAEnum(PlanType, name="plan_type"),
        nullable=False,
        default=PlanType.FREE,
        server_default=PlanType.FREE.value,
    )
    plan_expires_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    ai_quota_left: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    render_quota_left: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    assets: Mapped[list["UserAsset"]] = relationship(back_populates="user")
    created_templates: Mapped[list["Template"]] = relationship(back_populates="creator")
    owned_templates: Mapped[list["UserTemplate"]] = relationship(back_populates="user")
    projects: Mapped[list["Project"]] = relationship(back_populates="user")
    ai_jobs: Mapped[list["AIJob"]] = relationship(back_populates="user")
    render_jobs: Mapped[list["RenderJob"]] = relationship(back_populates="user")
    transactions: Mapped[list["Transaction"]] = relationship(back_populates="user")


# =============================================================================
# 2. user_assets
# =============================================================================


class UserAsset(Base):
    __tablename__ = "user_assets"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    file_type: Mapped[AssetFileType] = mapped_column(
        SAEnum(AssetFileType, name="asset_file_type"), nullable=False
    )
    role: Mapped[AssetRole] = mapped_column(
        SAEnum(AssetRole, name="asset_role"), nullable=False
    )
    original_name: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(Text, nullable=False)
    public_url: Mapped[str] = mapped_column(Text, nullable=False)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="assets")


# =============================================================================
# 3. templates
# =============================================================================


class Template(Base):
    __tablename__ = "templates"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    creator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[TemplateCategory] = mapped_column(
        SAEnum(TemplateCategory, name="template_category"), nullable=False
    )
    source_type: Mapped[TemplateSourceType] = mapped_column(
        SAEnum(TemplateSourceType, name="template_source_type"), nullable=False
    )
    is_public_store: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    price_idr: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    preview_video_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    thumbnail_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    blueprint_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    creator: Mapped["User"] = relationship(back_populates="created_templates")
    owners: Mapped[list["UserTemplate"]] = relationship(back_populates="template")
    projects: Mapped[list["Project"]] = relationship(back_populates="template")


# =============================================================================
# 4. user_templates
# =============================================================================


class UserTemplate(Base):
    __tablename__ = "user_templates"
    __table_args__ = (
        UniqueConstraint("user_id", "template_id", name="uq_user_templates_user_template"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    template_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("templates.id", ondelete="CASCADE"), nullable=False, index=True
    )
    acquired_via: Mapped[AcquiredVia] = mapped_column(
        SAEnum(AcquiredVia, name="acquired_via"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="owned_templates")
    template: Mapped["Template"] = relationship(back_populates="owners")


# =============================================================================
# 5. projects
# =============================================================================


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    template_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("templates.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    custom_props_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="projects")
    template: Mapped["Template"] = relationship(back_populates="projects")
    render_jobs: Mapped[list["RenderJob"]] = relationship(back_populates="project")


# =============================================================================
# 6. ai_jobs
# =============================================================================


class AIJob(Base):
    __tablename__ = "ai_jobs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    mode: Mapped[AIJobMode] = mapped_column(
        SAEnum(AIJobMode, name="ai_job_mode"), nullable=False
    )
    tiktok_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    prompt_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attached_asset_ids: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default="[]"
    )
    storyboard_json: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    status: Mapped[AIJobStatus] = mapped_column(
        SAEnum(AIJobStatus, name="ai_job_status"),
        nullable=False,
        default=AIJobStatus.QUEUED,
        server_default=AIJobStatus.QUEUED.value,
    )
    result_template_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("templates.id", ondelete="SET NULL"), nullable=True
    )
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    user: Mapped["User"] = relationship(back_populates="ai_jobs")


# =============================================================================
# 7. render_jobs
# =============================================================================


class RenderJob(Base):
    __tablename__ = "render_jobs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[RenderJobStatus] = mapped_column(
        SAEnum(RenderJobStatus, name="render_job_status"),
        nullable=False,
        default=RenderJobStatus.QUEUED,
        server_default=RenderJobStatus.QUEUED.value,
    )
    progress_percent: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    output_mp4_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    expires_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="render_jobs")
    project: Mapped["Project"] = relationship(back_populates="render_jobs")


# =============================================================================
# 8. transactions
# =============================================================================


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    item_type: Mapped[TransactionItemType] = mapped_column(
        SAEnum(TransactionItemType, name="transaction_item_type"), nullable=False
    )
    template_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("templates.id", ondelete="SET NULL"), nullable=True
    )
    amount_idr: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[TransactionStatus] = mapped_column(
        SAEnum(TransactionStatus, name="transaction_status"),
        nullable=False,
        default=TransactionStatus.PENDING,
        server_default=TransactionStatus.PENDING.value,
    )
    payment_provider: Mapped[str] = mapped_column(String(64), nullable=False)
    payment_ref: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    paid_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    user: Mapped["User"] = relationship(back_populates="transactions")
