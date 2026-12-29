from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import log_admin_action, require_admin
from app.models import (
    AIJob,
    AIMotionRecipe,
    PlanType,
    RecipeStatus,
    RenderJob,
    Template,
    Transaction,
    TransactionStatus,
    User,
    UserRole,
)
from app.schemas.api import UserResponse

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin: Users & Overview"],
    dependencies=[Depends(require_admin)],
)


class AdminOverviewResponse(BaseModel):
    users_by_role: dict[str, int]
    total_users: int
    active_banned_users: int
    total_revenue_idr: int
    paid_transactions_count: int
    store_templates_count: int
    total_templates_count: int
    recipes_count: int
    verified_recipes_count: int
    storage_usage_mb: float
    ai_jobs_24h: int
    render_jobs_24h: int


class AdminUserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class AdminUserUpdateRequest(BaseModel):
    role: Optional[Literal["FREE", "PREMIUM", "ADMIN"]] = None
    ai_quota_left: Optional[int] = Field(default=None, ge=0, le=100_000)
    render_quota_left: Optional[int] = Field(default=None, ge=0, le=100_000)
    premium_expires_at: Optional[datetime] = None


class AdminBanUserRequest(BaseModel):
    reason: str = Field(
        default="Pelanggaran ketentuan layanan OneRemo.",
        min_length=2,
        max_length=500,
    )


def _compute_dir_size_bytes(base_dir: Path) -> int:
    if not base_dir.exists():
        return 0
    total = 0
    for p in base_dir.rglob("*"):
        if p.is_file():
            try:
                total += p.stat().st_size
            except OSError:
                pass
    return total


def _snapshot_user(user: User) -> dict[str, Any]:
    return {
        "id": str(user.id),
        "email": user.email,
        "role": user.role.value,
        "plan": user.plan.value,
        "ai_quota_left": user.ai_quota_left,
        "render_quota_left": user.render_quota_left,
        "premium_expires_at": (
            user.premium_expires_at.isoformat() if user.premium_expires_at else None
        ),
        "is_banned": user.is_banned,
        "ban_reason": user.ban_reason,
        "banned_at": user.banned_at.isoformat() if user.banned_at else None,
    }


@router.get("/overview", response_model=AdminOverviewResponse)
async def get_admin_overview(
    db: AsyncSession = Depends(get_db),
) -> AdminOverviewResponse:
    """Platform-wide executive stats for the Admin Dashboard."""
    # Users grouped by role + plan (handles any legacy USER rows cleanly)
    user_rows = (
        await db.execute(select(User.role, User.plan, User.is_banned))
    ).all()
    counts = {"FREE": 0, "PREMIUM": 0, "ADMIN": 0}
    active_banned = 0
    for role, plan, is_banned in user_rows:
        if is_banned:
            active_banned += 1
        if role == UserRole.ADMIN:
            counts["ADMIN"] += 1
        elif role == UserRole.PREMIUM or (role == UserRole.USER and plan == PlanType.PREMIUM):
            counts["PREMIUM"] += 1
        else:
            counts["FREE"] += 1

    # Revenue from PAID transactions (prefers amount_paid snapshot, falls back to amount_idr)
    rev_res = await db.execute(
        select(
            func.coalesce(
                func.sum(func.coalesce(Transaction.amount_paid, Transaction.amount_idr)),
                0,
            ),
            func.count(Transaction.id),
        ).where(Transaction.status == TransactionStatus.PAID)
    )
    rev_row = rev_res.one()
    total_revenue_idr = int(rev_row[0] or 0)
    paid_transactions_count = int(rev_row[1] or 0)

    # Templates & AI recipes counts
    total_templates_count = int(
        (await db.execute(select(func.count(Template.id)))).scalar_one() or 0
    )
    store_templates_count = int(
        (
            await db.execute(
                select(func.count(Template.id)).where(Template.is_public_store.is_(True))
            )
        ).scalar_one()
        or 0
    )
    recipes_count = int(
        (await db.execute(select(func.count(AIMotionRecipe.id)))).scalar_one() or 0
    )
    verified_recipes_count = int(
        (
            await db.execute(
                select(func.count(AIMotionRecipe.id)).where(
                    AIMotionRecipe.status == RecipeStatus.VERIFIED
                )
            )
        ).scalar_one()
        or 0
    )

    # Last 24 hours AI & Render jobs
    since_24h = datetime.now(timezone.utc) - timedelta(hours=24)
    ai_jobs_24h = int(
        (
            await db.execute(
                select(func.count(AIJob.id)).where(AIJob.created_at >= since_24h)
            )
        ).scalar_one()
        or 0
    )
    render_jobs_24h = int(
        (
            await db.execute(
                select(func.count(RenderJob.id)).where(RenderJob.created_at >= since_24h)
            )
        ).scalar_one()
        or 0
    )

    storage_bytes = _compute_dir_size_bytes(settings.resolved_local_storage_path)
    storage_usage_mb = round(storage_bytes / (1024 * 1024), 2)

    return AdminOverviewResponse(
        users_by_role=counts,
        total_users=len(user_rows),
        active_banned_users=active_banned,
        total_revenue_idr=total_revenue_idr,
        paid_transactions_count=paid_transactions_count,
        store_templates_count=store_templates_count,
        total_templates_count=total_templates_count,
        recipes_count=recipes_count,
        verified_recipes_count=verified_recipes_count,
        storage_usage_mb=storage_usage_mb,
        ai_jobs_24h=ai_jobs_24h,
        render_jobs_24h=render_jobs_24h,
    )


@router.get("/users", response_model=AdminUserListResponse)
async def list_admin_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    q: Optional[str] = Query(default=None, min_length=1, max_length=120),
    role: Optional[Literal["FREE", "PREMIUM", "ADMIN"]] = Query(default=None),
    is_banned: Optional[bool] = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> AdminUserListResponse:
    """Paginated user directory with email/name search and role/ban filters."""
    stmt = select(User)
    count_stmt = select(func.count(User.id))

    filters = []
    if q and q.strip():
        pat = f"%{q.strip()}%"
        filters.append(or_(User.email.ilike(pat), User.name.ilike(pat)))
    if role is not None:
        if role == "FREE":
            filters.append(
                or_(
                    User.role == UserRole.FREE,
                    (User.role == UserRole.USER) & (User.plan == PlanType.FREE),
                )
            )
        elif role == "PREMIUM":
            filters.append(
                or_(
                    User.role == UserRole.PREMIUM,
                    (User.role == UserRole.USER) & (User.plan == PlanType.PREMIUM),
                )
            )
        else:
            filters.append(User.role == UserRole.ADMIN)
    if is_banned is not None:
        filters.append(User.is_banned.is_(is_banned))

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = int((await db.execute(count_stmt)).scalar_one() or 0)
    offset = (page - 1) * page_size
    rows = (
        await db.execute(
            stmt.order_by(User.created_at.desc()).offset(offset).limit(page_size)
        )
    ).scalars().all()

    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    return AdminUserListResponse(
        items=[UserResponse.model_validate(u) for u in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.patch("/users/{user_id}", response_model=UserResponse)
async def update_admin_user(
    user_id: UUID,
    body: AdminUserUpdateRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Update a user's role (FREE/PREMIUM/ADMIN), quotas, or premium expiry."""
    res = await db.execute(select(User).where(User.id == user_id))
    target = res.scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User tidak ditemukan.",
        )

    before = _snapshot_user(target)

    if body.role is not None:
        if target.id == admin_user.id and body.role != "ADMIN":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Admin tidak dapat menurunkan role akun sendiri.",
            )
        new_role = UserRole(body.role)
        target.role = new_role
        if new_role == UserRole.FREE:
            target.plan = PlanType.FREE
        else:
            target.plan = PlanType.PREMIUM

    if body.ai_quota_left is not None:
        target.ai_quota_left = body.ai_quota_left
    if body.render_quota_left is not None:
        target.render_quota_left = body.render_quota_left
    if "premium_expires_at" in body.model_fields_set:
        target.premium_expires_at = body.premium_expires_at
        target.plan_expires_at = body.premium_expires_at

    await db.flush()
    after = _snapshot_user(target)
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="USER_UPDATE",
        target_type="user",
        target_id=target.id,
        before=before,
        after=after,
    )
    await db.commit()
    await db.refresh(target)
    return UserResponse.model_validate(target)


@router.post("/users/{user_id}/ban", response_model=UserResponse)
async def ban_user(
    user_id: UUID,
    body: AdminBanUserRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Immediately ban a user (enforced on every request in get_current_user)."""
    if user_id == admin_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin tidak dapat memblokir akun sendiri.",
        )

    res = await db.execute(select(User).where(User.id == user_id))
    target = res.scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User tidak ditemukan.",
        )

    before = _snapshot_user(target)
    target.is_banned = True
    target.ban_reason = body.reason.strip()
    target.banned_at = datetime.now(timezone.utc)
    await db.flush()

    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="USER_BAN",
        target_type="user",
        target_id=target.id,
        before=before,
        after=_snapshot_user(target),
    )
    await db.commit()
    await db.refresh(target)
    return UserResponse.model_validate(target)


@router.post("/users/{user_id}/unban", response_model=UserResponse)
async def unban_user(
    user_id: UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Lift a ban from a user account."""
    res = await db.execute(select(User).where(User.id == user_id))
    target = res.scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User tidak ditemukan.",
        )

    before = _snapshot_user(target)
    target.is_banned = False
    target.ban_reason = None
    target.banned_at = None
    await db.flush()

    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="USER_UNBAN",
        target_type="user",
        target_id=target.id,
        before=before,
        after=_snapshot_user(target),
    )
    await db.commit()
    await db.refresh(target)
    return UserResponse.model_validate(target)
