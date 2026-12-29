from __future__ import annotations

import enum
import uuid
from datetime import datetime
from typing import Any, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from pgvector.sqlalchemy import Vector

from app.core.database import Base


# =============================================================================
# PostgreSQL Enums (100% aligned with docs/DATABASE_SCHEMA.md)
# =============================================================================


class UserRole(str, enum.Enum):
    FREE = "FREE"
    PREMIUM = "PREMIUM"
    ADMIN = "ADMIN"
    # Legacy alias retained for backward compatibility with existing rows/tests
    USER = "USER"


class PlanType(str, enum.Enum):
    FREE = "FREE"
    PREMIUM = "PREMIUM"


class TemplateStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED = "ARCHIVED"


class VoucherDiscountType(str, enum.Enum):
    PERCENT = "PERCENT"
    FIXED_IDR = "FIXED_IDR"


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
    POLISHING = "POLISHING"
    DONE = "DONE"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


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


class RecipeType(str, enum.Enum):
    FULL_BLUEPRINT = "FULL_BLUEPRINT"
    SCENE_RECIPE = "SCENE_RECIPE"
    FREEFORM_EFFECT = "FREEFORM_EFFECT"
    FX_PRESET = "FX_PRESET"


class RecipeStatus(str, enum.Enum):
    CANDIDATE = "CANDIDATE"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"


class RecipeFeedbackRating(str, enum.Enum):
    UP = "UP"
    DOWN = "DOWN"
    SAVE_STYLE = "SAVE_STYLE"


class CustomModuleKind(str, enum.Enum):
    SCENE_MODULE = "SCENE_MODULE"
    EFFECT_OVERLAY = "EFFECT_OVERLAY"
    FULL_TEMPLATE = "FULL_TEMPLATE"


class CustomModuleStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    PUBLISHED_FOR_AI = "PUBLISHED_FOR_AI"
    PUBLISHED_STORE = "PUBLISHED_STORE"
    ARCHIVED = "ARCHIVED"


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
        default=UserRole.FREE,
        server_default=UserRole.FREE.value,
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
    premium_expires_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    is_banned: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    ban_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    banned_at: Mapped[Optional[datetime]] = mapped_column(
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
    cutout_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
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
    is_featured: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    status: Mapped[TemplateStatus] = mapped_column(
        SAEnum(TemplateStatus, name="template_status"),
        nullable=False,
        default=TemplateStatus.PUBLISHED,
        server_default=TemplateStatus.PUBLISHED.value,
    )
    sort_order: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    price_idr: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    original_price_idr: Mapped[Optional[int]] = mapped_column(
        Integer, nullable=True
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
    recalled_recipe_ids: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default="[]"
    )
    active_skills: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default="[]"
    )
    qa_report_json: Mapped[Optional[dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
    used_freeform_canvas: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    progress_detail: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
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
    amount_paid: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    voucher_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    plan_snapshot_json: Mapped[Optional[dict[str, Any]]] = mapped_column(
        JSONB, nullable=True
    )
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


# =============================================================================
# 9. ai_motion_recipes (Self-Growing pgvector Motion Knowledge Base)
# =============================================================================


class AIMotionRecipe(Base):
    __tablename__ = "ai_motion_recipes"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    source_template_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("templates.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    source_project_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    creator_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    recipe_type: Mapped[RecipeType] = mapped_column(
        SAEnum(RecipeType, name="recipe_type"),
        nullable=False,
        default=RecipeType.FULL_BLUEPRINT,
        server_default=RecipeType.FULL_BLUEPRINT.value,
    )
    primary_style: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    tags: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default="[]"
    )
    visual_description: Mapped[str] = mapped_column(Text, nullable=False)
    recipe_payload_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    embedding: Mapped[list[float]] = mapped_column(Vector(768), nullable=False)
    status: Mapped[RecipeStatus] = mapped_column(
        SAEnum(RecipeStatus, name="recipe_status"),
        nullable=False,
        default=RecipeStatus.CANDIDATE,
        server_default=RecipeStatus.CANDIDATE.value,
        index=True,
    )
    quality_score: Mapped[float] = mapped_column(
        Float, nullable=False, default=0.0, server_default="0.0"
    )
    usage_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    upvotes: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    downvotes: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    feedbacks: Mapped[list["RecipeFeedback"]] = relationship(
        back_populates="recipe", cascade="all, delete-orphan"
    )


# =============================================================================
# 10. recipe_feedbacks (Anti-Spam User Rating Gate per Project)
# =============================================================================


class RecipeFeedback(Base):
    __tablename__ = "recipe_feedbacks"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "project_id",
            name="uq_recipe_feedbacks_user_project",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recipe_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ai_motion_recipes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    rating: Mapped[RecipeFeedbackRating] = mapped_column(
        SAEnum(RecipeFeedbackRating, name="recipe_feedback_rating"), nullable=False
    )
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    recipe: Mapped["AIMotionRecipe"] = relationship(back_populates="feedbacks")


# =============================================================================
# 11. system_settings (Live Dynamic Pricing, Quotas & Retention Policies)
# =============================================================================


class SystemSetting(Base):
    __tablename__ = "system_settings"

    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    value_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    updated_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


# =============================================================================
# 12. vouchers (Promo & Discount Codes)
# =============================================================================


class Voucher(Base):
    __tablename__ = "vouchers"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    code: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False, index=True
    )
    discount_type: Mapped[VoucherDiscountType] = mapped_column(
        SAEnum(VoucherDiscountType, name="voucher_discount_type"), nullable=False
    )
    discount_value: Mapped[int] = mapped_column(Integer, nullable=False)
    max_uses: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    used_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    expires_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


# =============================================================================
# 13. admin_audit_logs (Immutable Trail of All Admin Mutations)
# =============================================================================


class AdminAuditLog(Base):
    __tablename__ = "admin_audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    admin_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    target_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    target_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    before_json: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    after_json: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), index=True
    )


# =============================================================================
# 14. custom_modules (Admin AI Code Forge — Compiled React/Remotion Modules)
# =============================================================================


class CustomModule(Base):
    __tablename__ = "custom_modules"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    slug: Mapped[str] = mapped_column(
        String(80), unique=True, nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    module_kind: Mapped[CustomModuleKind] = mapped_column(
        SAEnum(CustomModuleKind, name="custom_module_kind"),
        nullable=False,
        default=CustomModuleKind.SCENE_MODULE,
        server_default=CustomModuleKind.SCENE_MODULE.value,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    style_tags: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default="[]"
    )
    source_tsx: Mapped[str] = mapped_column(Text, nullable=False)
    compiled_js: Mapped[str] = mapped_column(Text, nullable=False)
    props_schema_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )
    preview_image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[CustomModuleStatus] = mapped_column(
        SAEnum(CustomModuleStatus, name="custom_module_status"),
        nullable=False,
        default=CustomModuleStatus.DRAFT,
        server_default=CustomModuleStatus.DRAFT.value,
        index=True,
    )
    version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
