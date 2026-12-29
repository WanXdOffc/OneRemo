from __future__ import annotations

from datetime import datetime
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models import (
    AcquiredVia,
    AIJobMode,
    AIJobStatus,
    AssetFileType,
    AssetRole,
    PlanType,
    RecipeStatus,
    RecipeType,
    RenderJobStatus,
    TemplateCategory,
    TemplateSourceType,
    TemplateStatus,
    TransactionItemType,
    TransactionStatus,
    UserRole,
    VoucherDiscountType,
)


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# -----------------------------------------------------------------------------
# Auth Schemas
# -----------------------------------------------------------------------------


class UserResponse(ORMModel):
    id: UUID
    email: str
    name: str
    avatar_url: Optional[str] = None
    role: UserRole
    plan: PlanType
    plan_expires_at: Optional[datetime] = None
    premium_expires_at: Optional[datetime] = None
    is_banned: bool = False
    ban_reason: Optional[str] = None
    banned_at: Optional[datetime] = None
    ai_quota_left: int
    render_quota_left: int
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class SupabaseGoogleAuthRequest(BaseModel):
    supabase_access_token: str = Field(
        min_length=10,
        description="Supabase session access_token returned after Google OAuth sign-in.",
    )


class DevLoginRequest(BaseModel):
    email: str = Field(default="dev@oneremo.local", min_length=3, max_length=255)
    name: str = Field(default="OneRemo Dev", min_length=1, max_length=120)
    plan: PlanType = PlanType.PREMIUM
    grant_store_templates: bool = Field(
        default=True,
        description="In development mode, automatically grant seeded store templates into user_templates.",
    )


# -----------------------------------------------------------------------------
# Store & Library Template Schemas
# -----------------------------------------------------------------------------


class TemplateSummaryResponse(ORMModel):
    id: UUID
    slug: str
    title: str
    description: str
    category: TemplateCategory
    source_type: TemplateSourceType
    is_public_store: bool
    is_featured: bool = False
    status: TemplateStatus = TemplateStatus.PUBLISHED
    sort_order: int = 0
    price_idr: int
    original_price_idr: Optional[int] = None
    purchase_count: int = 0
    preview_video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    created_at: datetime


class TemplateDetailResponse(TemplateSummaryResponse):
    creator_id: UUID
    blueprint_json: dict[str, Any]


class LibraryTemplateResponse(BaseModel):
    id: UUID
    acquired_via: AcquiredVia
    acquired_at: datetime
    template: TemplateDetailResponse


# -----------------------------------------------------------------------------
# Asset Upload Schemas
# -----------------------------------------------------------------------------


class UserAssetResponse(ORMModel):
    id: UUID
    user_id: UUID
    file_type: AssetFileType
    role: AssetRole
    original_name: str
    storage_key: str
    public_url: str
    cutout_url: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    created_at: datetime


class RembgResponse(BaseModel):
    cutout_url: str
    storage_key: str
    engine: str
    width: Optional[int] = None
    height: Optional[int] = None
    asset_id: Optional[UUID] = None


# -----------------------------------------------------------------------------
# Project (Studio) Schemas
# -----------------------------------------------------------------------------


class ProjectCreateRequest(BaseModel):
    template_id: UUID
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    custom_props_json: dict[str, Any] = Field(default_factory=dict)


class ProjectUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    custom_props_json: Optional[dict[str, Any]] = None


class ProjectResponse(ORMModel):
    id: UUID
    user_id: UUID
    template_id: UUID
    title: str
    custom_props_json: dict[str, Any]
    updated_at: datetime
    created_at: datetime


class ProjectDetailResponse(ProjectResponse):
    template: TemplateDetailResponse


# -----------------------------------------------------------------------------
# Render Job Schemas
# -----------------------------------------------------------------------------


class RenderCreateRequest(BaseModel):
    project_id: UUID
    max_duration_frames: Optional[int] = Field(
        default=None,
        ge=30,
        le=36000,
        description="Opsional: batasi jumlah frame yang dirender (misal 300 untuk preview cepat 5 detik di 60fps).",
    )


class RenderJobResponse(ORMModel):
    id: UUID
    user_id: UUID
    project_id: UUID
    project_title: Optional[str] = None
    template_title: Optional[str] = None
    status: RenderJobStatus
    progress_percent: int
    output_mp4_url: Optional[str] = None
    error_message: Optional[str] = None
    expires_at: Optional[datetime] = None
    created_at: datetime


class RenderStatusUpdateRequest(BaseModel):
    status: RenderJobStatus
    progress_percent: Optional[int] = Field(default=None, ge=0, le=100)
    output_mp4_url: Optional[str] = None
    error_message: Optional[str] = None
    expires_at: Optional[datetime] = None


class RenderStatusUpdateResponse(BaseModel):
    job: RenderJobResponse
    quota_refunded: bool = False


# -----------------------------------------------------------------------------
# Billing & Checkout Schemas
# -----------------------------------------------------------------------------


class QuotaPackResponse(BaseModel):
    pack_id: str
    label: str
    renders: int
    amount_idr: int
    description: str


class CheckoutTemplateRequest(BaseModel):
    template_id: UUID
    voucher_code: Optional[str] = Field(default=None, max_length=64)


class CheckoutPremiumRequest(BaseModel):
    voucher_code: Optional[str] = Field(default=None, max_length=64)


class CheckoutQuotaRequest(BaseModel):
    pack_id: str = Field(
        default="render_10",
        description="Pilihan paket top-up kuota render: render_10, render_25, render_60.",
    )
    voucher_code: Optional[str] = Field(default=None, max_length=64)


class TransactionResponse(ORMModel):
    id: UUID
    user_id: UUID
    item_type: TransactionItemType
    template_id: Optional[UUID] = None
    template_title: Optional[str] = None
    template_slug: Optional[str] = None
    amount_idr: int
    amount_paid: Optional[int] = None
    voucher_code: Optional[str] = None
    plan_snapshot_json: Optional[dict[str, Any]] = None
    status: TransactionStatus
    payment_provider: str
    payment_ref: str
    created_at: datetime
    paid_at: Optional[datetime] = None


class CheckoutResponse(BaseModel):
    transaction: TransactionResponse
    item_label: str
    benefit_summary: str
    payment_provider: str
    payment_url: Optional[str] = None
    mock_pay_endpoint: Optional[str] = None
    qr_payload: Optional[str] = None
    instructions: str


class MockPayResponse(BaseModel):
    transaction: TransactionResponse
    user: UserResponse
    already_paid: bool = False
    benefit_applied: str


class BillingSummaryResponse(BaseModel):
    user: UserResponse
    payment_driver: str
    premium_monthly_price_idr: int
    premium_monthly_ai_quota: int
    premium_monthly_render_quota: int
    single_template_bonus_renders: int
    quota_packs: list[QuotaPackResponse]
    transactions: list[TransactionResponse]


# -----------------------------------------------------------------------------
# AI Template Studio Schemas (PREMIUM Only)
# -----------------------------------------------------------------------------


class AIStoryboardRequest(BaseModel):
    mode: AIJobMode = AIJobMode.PROMPT
    prompt_text: Optional[str] = Field(default=None, max_length=3000)
    tiktok_url: Optional[str] = Field(default=None, max_length=1000)
    attached_asset_ids: list[UUID] = Field(default_factory=list)


class AIGenerateRequest(BaseModel):
    mode: AIJobMode
    prompt_text: Optional[str] = Field(default=None, max_length=3000)
    tiktok_url: Optional[str] = Field(default=None, max_length=1000)
    attached_asset_ids: list[UUID] = Field(default_factory=list)
    storyboard_json: Optional[dict[str, Any]] = None


class AIJobResponse(ORMModel):
    id: UUID
    user_id: UUID
    mode: AIJobMode
    tiktok_url: Optional[str] = None
    prompt_text: Optional[str] = None
    attached_asset_ids: list[str] = Field(default_factory=list)
    storyboard_json: Optional[dict[str, Any]] = None
    status: AIJobStatus
    result_template_id: Optional[UUID] = None
    result_template_title: Optional[str] = None
    recalled_recipe_ids: list[str] = Field(default_factory=list)
    active_skills: list[str] = Field(default_factory=list)
    qa_report_json: Optional[dict[str, Any]] = None
    used_freeform_canvas: bool = False
    progress_detail: Optional[str] = None
    project_id: Optional[UUID] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class AIHealthResponse(BaseModel):
    redis_ok: bool
    arq_worker_alive: bool
    execution_mode: str
    effective_mode: str
    active_queued_jobs: int
    queue_name: str
    worker_heartbeat_age_sec: Optional[float] = None
    detail: Optional[str] = None


class AIJobCancelResponse(BaseModel):
    job: AIJobResponse
    quota_refunded: bool
    ai_quota_left: int


# -----------------------------------------------------------------------------
# Leaderboard Schemas
# -----------------------------------------------------------------------------


class LeaderboardTemplateEntry(BaseModel):
    rank: int
    id: UUID
    slug: str
    title: str
    category: TemplateCategory
    price_idr: int
    purchase_count: int
    thumbnail_url: Optional[str] = None
    fps: int = 60
    aspect_ratio: str = "9:16"


class LeaderboardCreatorEntry(BaseModel):
    rank: int
    handle: str
    initials: str
    plan: PlanType
    renders_count: int
    templates_owned: int


class LeaderboardResponse(BaseModel):
    top_templates: list[LeaderboardTemplateEntry]
    top_creators: list[LeaderboardCreatorEntry]


# -----------------------------------------------------------------------------
# Public Live Pricing Schema (GET /api/pricing)
# -----------------------------------------------------------------------------


class PublicPricingResponse(BaseModel):
    premium_monthly: dict[str, Any]
    free_defaults: dict[str, Any]
    retention_policy: dict[str, Any]
    single_template_bonus_renders: int
    quota_packs: list[QuotaPackResponse]
