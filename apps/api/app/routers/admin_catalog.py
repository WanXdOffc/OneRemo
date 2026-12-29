from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import log_admin_action, require_admin
from app.models import (
    AIMotionRecipe,
    RecipeStatus,
    RecipeType,
    Template,
    TemplateCategory,
    TemplateSourceType,
    TemplateStatus,
    User,
    Voucher,
    VoucherDiscountType,
)
from app.schemas.api import PublicPricingResponse, QuotaPackResponse, TemplateDetailResponse
from app.schemas.blueprint import MotionTemplateBlueprint
from app.services.payment import QUOTA_PACKS
from app.services.system_settings import (
    get_all_system_settings,
    get_system_setting,
    upsert_system_setting,
)

# Public pricing endpoint (no auth required)
public_pricing_router = APIRouter(tags=["Pricing"])

# Admin catalog, dynamic pricing, vouchers & AI memory endpoints
router = APIRouter(
    prefix="/api/admin",
    tags=["Admin: Catalog, Pricing, Vouchers & AI Memory"],
    dependencies=[Depends(require_admin)],
)


class ORMBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# =============================================================================
# Public Live Pricing Endpoint (`GET /api/pricing`)
# =============================================================================


@public_pricing_router.get("/api/pricing", response_model=PublicPricingResponse)
async def get_public_pricing(
    db: AsyncSession = Depends(get_db),
) -> PublicPricingResponse:
    """Public live pricing & quota policy read directly from `system_settings`."""
    premium_monthly = await get_system_setting(db, "pricing_premium_monthly")
    free_defaults = await get_system_setting(db, "pricing_free_defaults")
    retention_policy = await get_system_setting(db, "retention_policy")
    return PublicPricingResponse(
        premium_monthly=premium_monthly,
        free_defaults=free_defaults,
        retention_policy=retention_policy,
        single_template_bonus_renders=settings.single_template_bonus_renders,
        quota_packs=[
            QuotaPackResponse(
                pack_id=p.pack_id,
                label=p.label,
                renders=p.renders,
                amount_idr=p.amount_idr,
                description=p.description,
            )
            for p in QUOTA_PACKS.values()
        ],
    )


# =============================================================================
# 1. Admin Templates CRUD (`/api/admin/templates`)
# =============================================================================


class AdminTemplateCreateRequest(BaseModel):
    slug: Optional[str] = Field(default=None, min_length=2, max_length=120)
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=2000)
    category: TemplateCategory = TemplateCategory.SHOWCASE
    source_type: TemplateSourceType = TemplateSourceType.STORE
    price_idr: int = Field(default=0, ge=0)
    original_price_idr: Optional[int] = Field(default=None, ge=0)
    is_public_store: bool = True
    is_featured: bool = False
    status: TemplateStatus = TemplateStatus.PUBLISHED
    sort_order: int = 0
    preview_video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    blueprint_json: dict[str, Any]


class AdminTemplateUpdateRequest(BaseModel):
    slug: Optional[str] = Field(default=None, min_length=2, max_length=120)
    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    description: Optional[str] = Field(default=None, max_length=2000)
    category: Optional[TemplateCategory] = None
    price_idr: Optional[int] = Field(default=None, ge=0)
    original_price_idr: Optional[int] = Field(default=None, ge=0)
    is_public_store: Optional[bool] = None
    is_featured: Optional[bool] = None
    status: Optional[TemplateStatus] = None
    sort_order: Optional[int] = None
    preview_video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    blueprint_json: Optional[dict[str, Any]] = None


def _slugify(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:80] or "template"
    return f"{base}-{uuid.uuid4().hex[:6]}"


def _serialize_admin_template(tpl: Template) -> TemplateDetailResponse:
    return TemplateDetailResponse(
        id=tpl.id,
        slug=tpl.slug,
        creator_id=tpl.creator_id,
        title=tpl.title,
        description=tpl.description,
        category=tpl.category,
        source_type=tpl.source_type,
        is_public_store=tpl.is_public_store,
        is_featured=bool(getattr(tpl, "is_featured", False)),
        status=getattr(tpl, "status", TemplateStatus.PUBLISHED),
        sort_order=int(getattr(tpl, "sort_order", 0) or 0),
        price_idr=tpl.price_idr,
        original_price_idr=getattr(tpl, "original_price_idr", None),
        purchase_count=0,
        preview_video_url=tpl.preview_video_url,
        thumbnail_url=tpl.thumbnail_url,
        blueprint_json=tpl.blueprint_json,
        created_at=tpl.created_at,
    )


def _snapshot_template(tpl: Template) -> dict[str, Any]:
    return {
        "id": str(tpl.id),
        "slug": tpl.slug,
        "title": tpl.title,
        "category": tpl.category.value,
        "price_idr": tpl.price_idr,
        "original_price_idr": tpl.original_price_idr,
        "is_public_store": tpl.is_public_store,
        "is_featured": tpl.is_featured,
        "status": tpl.status.value,
        "sort_order": tpl.sort_order,
    }


@router.get("/templates", response_model=list[TemplateDetailResponse])
async def list_admin_templates(
    category: Optional[TemplateCategory] = Query(default=None),
    template_status: Optional[TemplateStatus] = Query(default=None, alias="status"),
    is_public_store: Optional[bool] = Query(default=None),
    q: Optional[str] = Query(default=None, min_length=1, max_length=100),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[TemplateDetailResponse]:
    stmt = select(Template)
    if category is not None:
        stmt = stmt.where(Template.category == category)
    if template_status is not None:
        stmt = stmt.where(Template.status == template_status)
    if is_public_store is not None:
        stmt = stmt.where(Template.is_public_store.is_(is_public_store))
    if q and q.strip():
        pat = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Template.title.ilike(pat),
                Template.slug.ilike(pat),
                Template.description.ilike(pat),
            )
        )
    res = await db.execute(
        stmt.order_by(Template.sort_order.asc(), Template.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return [_serialize_admin_template(t) for t in res.scalars().all()]


@router.post(
    "/templates",
    response_model=TemplateDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_admin_template(
    body: AdminTemplateCreateRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> TemplateDetailResponse:
    try:
        validated_bp = MotionTemplateBlueprint.model_validate(body.blueprint_json)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Blueprint JSON tidak valid: {exc.errors()}",
        ) from exc

    slug = (
        re.sub(r"[^a-z0-9-]+", "-", body.slug.strip().lower()).strip("-")
        if body.slug
        else _slugify(body.title)
    )
    dup = (
        await db.execute(select(Template.id).where(Template.slug == slug))
    ).scalar_one_or_none()
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Slug template '{slug}' sudah digunakan.",
        )

    tpl = Template(
        slug=slug,
        creator_id=admin_user.id,
        title=body.title.strip(),
        description=body.description.strip(),
        category=body.category,
        source_type=body.source_type,
        is_public_store=body.is_public_store,
        is_featured=body.is_featured,
        status=body.status,
        sort_order=body.sort_order,
        price_idr=body.price_idr,
        original_price_idr=body.original_price_idr,
        preview_video_url=body.preview_video_url,
        thumbnail_url=body.thumbnail_url,
        blueprint_json=validated_bp.model_dump(mode="json", exclude_none=True),
    )
    db.add(tpl)
    await db.flush()

    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="TEMPLATE_CREATE",
        target_type="template",
        target_id=tpl.id,
        before=None,
        after=_snapshot_template(tpl),
    )
    await db.commit()
    await db.refresh(tpl)
    return _serialize_admin_template(tpl)


@router.patch("/templates/{template_id}", response_model=TemplateDetailResponse)
async def update_admin_template(
    template_id: UUID,
    body: AdminTemplateUpdateRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> TemplateDetailResponse:
    res = await db.execute(select(Template).where(Template.id == template_id))
    tpl = res.scalar_one_or_none()
    if tpl is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template tidak ditemukan.",
        )

    before = _snapshot_template(tpl)
    fields = body.model_fields_set

    if "slug" in fields and body.slug is not None:
        clean_slug = re.sub(r"[^a-z0-9-]+", "-", body.slug.strip().lower()).strip("-")
        dup = (
            await db.execute(
                select(Template.id).where(
                    Template.slug == clean_slug,
                    Template.id != tpl.id,
                )
            )
        ).scalar_one_or_none()
        if dup is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Slug '{clean_slug}' sudah digunakan template lain.",
            )
        tpl.slug = clean_slug

    if body.title is not None:
        tpl.title = body.title.strip()
    if body.description is not None:
        tpl.description = body.description.strip()
    if body.category is not None:
        tpl.category = body.category
    if body.price_idr is not None:
        tpl.price_idr = body.price_idr
    if "original_price_idr" in fields:
        tpl.original_price_idr = body.original_price_idr
    if body.is_public_store is not None:
        tpl.is_public_store = body.is_public_store
    if body.is_featured is not None:
        tpl.is_featured = body.is_featured
    if body.status is not None:
        tpl.status = body.status
    if body.sort_order is not None:
        tpl.sort_order = body.sort_order
    if "preview_video_url" in fields:
        tpl.preview_video_url = body.preview_video_url
    if "thumbnail_url" in fields:
        tpl.thumbnail_url = body.thumbnail_url
    if body.blueprint_json is not None:
        try:
            validated_bp = MotionTemplateBlueprint.model_validate(body.blueprint_json)
            tpl.blueprint_json = validated_bp.model_dump(mode="json", exclude_none=True)
        except ValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Blueprint JSON tidak valid: {exc.errors()}",
            ) from exc

    await db.flush()
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="TEMPLATE_UPDATE",
        target_type="template",
        target_id=tpl.id,
        before=before,
        after=_snapshot_template(tpl),
    )
    await db.commit()
    await db.refresh(tpl)
    return _serialize_admin_template(tpl)


@router.delete("/templates/{template_id}")
async def delete_admin_template(
    template_id: UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    res = await db.execute(select(Template).where(Template.id == template_id))
    tpl = res.scalar_one_or_none()
    if tpl is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template tidak ditemukan.",
        )

    before = _snapshot_template(tpl)
    await db.delete(tpl)
    await db.flush()
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="TEMPLATE_DELETE",
        target_type="template",
        target_id=template_id,
        before=before,
        after=None,
    )
    await db.commit()
    return {"deleted": True, "template_id": str(template_id)}


# =============================================================================
# 2. Dynamic System Settings (`/api/admin/settings`)
# =============================================================================


class SystemSettingItem(BaseModel):
    key: str
    value_json: dict[str, Any]
    updated_by: Optional[UUID] = None
    updated_at: Optional[datetime] = None


class AdminSettingsResponse(BaseModel):
    items: list[SystemSettingItem]
    settings: dict[str, dict[str, Any]]


class AdminSettingsPatchRequest(BaseModel):
    key: Optional[str] = Field(default=None, min_length=1, max_length=120)
    value_json: Optional[dict[str, Any]] = None
    settings: Optional[dict[str, dict[str, Any]]] = None


@router.get("/settings", response_model=AdminSettingsResponse)
async def get_admin_settings(
    db: AsyncSession = Depends(get_db),
) -> AdminSettingsResponse:
    rows = await get_all_system_settings(db)
    return AdminSettingsResponse(
        items=[SystemSettingItem(**r) for r in rows],
        settings={r["key"]: r["value_json"] for r in rows},
    )


@router.patch("/settings", response_model=AdminSettingsResponse)
async def patch_admin_settings(
    body: AdminSettingsPatchRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminSettingsResponse:
    """Update one setting (`key` + `value_json`) or multiple (`settings: {key: value_json}`)."""
    updates: dict[str, dict[str, Any]] = {}
    if body.settings:
        updates.update(body.settings)
    if body.key is not None and body.value_json is not None:
        updates[body.key.strip()] = body.value_json

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Berikan `key` + `value_json` atau objek `settings` untuk diperbarui.",
        )

    for key, val in updates.items():
        before_val, setting_row = await upsert_system_setting(
            db,
            key=key,
            value_json=val,
            updated_by=admin_user.id,
        )
        await log_admin_action(
            db,
            admin_id=admin_user.id,
            action="SETTINGS_UPDATE",
            target_type="system_setting",
            target_id=setting_row.key,
            before=before_val,
            after=setting_row.value_json,
        )

    await db.commit()
    rows = await get_all_system_settings(db)
    return AdminSettingsResponse(
        items=[SystemSettingItem(**r) for r in rows],
        settings={r["key"]: r["value_json"] for r in rows},
    )


# =============================================================================
# 3. Vouchers CRUD (`/api/admin/vouchers`)
# =============================================================================


class VoucherResponse(ORMBase):
    id: UUID
    code: str
    discount_type: VoucherDiscountType
    discount_value: int
    max_uses: Optional[int] = None
    used_count: int
    expires_at: Optional[datetime] = None
    is_active: bool
    created_at: datetime


class AdminVoucherCreateRequest(BaseModel):
    code: str = Field(min_length=2, max_length=64)
    discount_type: VoucherDiscountType
    discount_value: int = Field(ge=1)
    max_uses: Optional[int] = Field(default=None, ge=1)
    expires_at: Optional[datetime] = None
    is_active: bool = True


class AdminVoucherUpdateRequest(BaseModel):
    discount_type: Optional[VoucherDiscountType] = None
    discount_value: Optional[int] = Field(default=None, ge=1)
    max_uses: Optional[int] = Field(default=None, ge=1)
    expires_at: Optional[datetime] = None
    is_active: Optional[bool] = None


def _snapshot_voucher(v: Voucher) -> dict[str, Any]:
    return {
        "id": str(v.id),
        "code": v.code,
        "discount_type": v.discount_type.value,
        "discount_value": v.discount_value,
        "max_uses": v.max_uses,
        "used_count": v.used_count,
        "expires_at": v.expires_at.isoformat() if v.expires_at else None,
        "is_active": v.is_active,
    }


@router.get("/vouchers", response_model=list[VoucherResponse])
async def list_admin_vouchers(
    is_active: Optional[bool] = Query(default=None),
    q: Optional[str] = Query(default=None, min_length=1, max_length=64),
    db: AsyncSession = Depends(get_db),
) -> list[VoucherResponse]:
    stmt = select(Voucher)
    if is_active is not None:
        stmt = stmt.where(Voucher.is_active.is_(is_active))
    if q and q.strip():
        stmt = stmt.where(Voucher.code.ilike(f"%{q.strip().upper()}%"))
    res = await db.execute(stmt.order_by(Voucher.created_at.desc()))
    return [VoucherResponse.model_validate(v) for v in res.scalars().all()]


@router.post(
    "/vouchers",
    response_model=VoucherResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_admin_voucher(
    body: AdminVoucherCreateRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> VoucherResponse:
    code = re.sub(r"\s+", "", body.code.strip().upper())
    if body.discount_type == VoucherDiscountType.PERCENT and body.discount_value > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Diskon PERCENT harus di antara 1 sampai 100.",
        )

    dup = (
        await db.execute(select(Voucher.id).where(Voucher.code == code))
    ).scalar_one_or_none()
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Kode voucher '{code}' sudah ada.",
        )

    voucher = Voucher(
        code=code,
        discount_type=body.discount_type,
        discount_value=body.discount_value,
        max_uses=body.max_uses,
        used_count=0,
        expires_at=body.expires_at,
        is_active=body.is_active,
    )
    db.add(voucher)
    await db.flush()

    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="VOUCHER_CREATE",
        target_type="voucher",
        target_id=voucher.id,
        before=None,
        after=_snapshot_voucher(voucher),
    )
    await db.commit()
    await db.refresh(voucher)
    return VoucherResponse.model_validate(voucher)


@router.patch("/vouchers/{voucher_id}", response_model=VoucherResponse)
async def update_admin_voucher(
    voucher_id: UUID,
    body: AdminVoucherUpdateRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> VoucherResponse:
    res = await db.execute(select(Voucher).where(Voucher.id == voucher_id))
    voucher = res.scalar_one_or_none()
    if voucher is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Voucher tidak ditemukan.",
        )

    before = _snapshot_voucher(voucher)
    fields = body.model_fields_set

    new_type = body.discount_type or voucher.discount_type
    new_val = body.discount_value if body.discount_value is not None else voucher.discount_value
    if new_type == VoucherDiscountType.PERCENT and new_val > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Diskon PERCENT harus di antara 1 sampai 100.",
        )

    voucher.discount_type = new_type
    voucher.discount_value = new_val
    if "max_uses" in fields:
        voucher.max_uses = body.max_uses
    if "expires_at" in fields:
        voucher.expires_at = body.expires_at
    if body.is_active is not None:
        voucher.is_active = body.is_active

    await db.flush()
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="VOUCHER_UPDATE",
        target_type="voucher",
        target_id=voucher.id,
        before=before,
        after=_snapshot_voucher(voucher),
    )
    await db.commit()
    await db.refresh(voucher)
    return VoucherResponse.model_validate(voucher)


@router.delete("/vouchers/{voucher_id}")
async def delete_admin_voucher(
    voucher_id: UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    res = await db.execute(select(Voucher).where(Voucher.id == voucher_id))
    voucher = res.scalar_one_or_none()
    if voucher is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Voucher tidak ditemukan.",
        )

    before = _snapshot_voucher(voucher)
    await db.delete(voucher)
    await db.flush()
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="VOUCHER_DELETE",
        target_type="voucher",
        target_id=voucher_id,
        before=before,
        after=None,
    )
    await db.commit()
    return {"deleted": True, "voucher_id": str(voucher_id)}


# =============================================================================
# 4. Admin AI Memory (`ai_motion_recipes` / pgvector) (`/api/admin/recipes`)
# =============================================================================


class AdminRecipeItem(ORMBase):
    id: UUID
    source_template_id: Optional[UUID] = None
    source_project_id: Optional[UUID] = None
    creator_user_id: Optional[UUID] = None
    title: str
    recipe_type: RecipeType
    primary_style: str
    tags: list[str]
    visual_description: str
    status: RecipeStatus
    quality_score: float
    usage_count: int
    upvotes: int
    downvotes: int
    created_at: datetime
    updated_at: datetime


class AdminRecipeUpdateRequest(BaseModel):
    status: Optional[RecipeStatus] = None
    quality_score: Optional[float] = Field(default=None, ge=-10.0, le=100.0)
    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    tags: Optional[list[str]] = None


def _snapshot_recipe(r: AIMotionRecipe) -> dict[str, Any]:
    return {
        "id": str(r.id),
        "title": r.title,
        "primary_style": r.primary_style,
        "status": r.status.value,
        "quality_score": float(r.quality_score),
        "usage_count": r.usage_count,
    }


@router.get("/recipes", response_model=list[AdminRecipeItem])
async def list_admin_recipes(
    recipe_status: Optional[RecipeStatus] = Query(default=None, alias="status"),
    primary_style: Optional[str] = Query(default=None, max_length=64),
    q: Optional[str] = Query(default=None, min_length=1, max_length=120),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[AdminRecipeItem]:
    stmt = select(AIMotionRecipe)
    if recipe_status is not None:
        stmt = stmt.where(AIMotionRecipe.status == recipe_status)
    if primary_style and primary_style.strip():
        stmt = stmt.where(AIMotionRecipe.primary_style == primary_style.strip().upper())
    if q and q.strip():
        pat = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                AIMotionRecipe.title.ilike(pat),
                AIMotionRecipe.visual_description.ilike(pat),
                AIMotionRecipe.primary_style.ilike(pat),
            )
        )
    res = await db.execute(
        stmt.order_by(AIMotionRecipe.quality_score.desc(), AIMotionRecipe.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return [AdminRecipeItem.model_validate(r) for r in res.scalars().all()]


@router.patch("/recipes/{recipe_id}", response_model=AdminRecipeItem)
async def update_admin_recipe(
    recipe_id: UUID,
    body: AdminRecipeUpdateRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminRecipeItem:
    res = await db.execute(select(AIMotionRecipe).where(AIMotionRecipe.id == recipe_id))
    recipe = res.scalar_one_or_none()
    if recipe is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resep AI tidak ditemukan.",
        )

    before = _snapshot_recipe(recipe)
    if body.status is not None:
        recipe.status = body.status
    if body.quality_score is not None:
        recipe.quality_score = float(body.quality_score)
    if body.title is not None:
        recipe.title = body.title.strip()
    if body.tags is not None:
        recipe.tags = [t.strip().lower()[:48] for t in body.tags if t.strip()][:20]

    await db.flush()
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="RECIPE_UPDATE",
        target_type="ai_motion_recipe",
        target_id=recipe.id,
        before=before,
        after=_snapshot_recipe(recipe),
    )
    await db.commit()
    await db.refresh(recipe)
    return AdminRecipeItem.model_validate(recipe)


@router.delete("/recipes/{recipe_id}")
async def delete_admin_recipe(
    recipe_id: UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    res = await db.execute(select(AIMotionRecipe).where(AIMotionRecipe.id == recipe_id))
    recipe = res.scalar_one_or_none()
    if recipe is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resep AI tidak ditemukan.",
        )

    before = _snapshot_recipe(recipe)
    await db.delete(recipe)
    await db.flush()
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="RECIPE_DELETE",
        target_type="ai_motion_recipe",
        target_id=recipe_id,
        before=before,
        after=None,
    )
    await db.commit()
    return {"deleted": True, "recipe_id": str(recipe_id)}
