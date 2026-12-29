from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user, require_premium_or_admin, upsert_oauth_user
from app.core.security import create_access_token, verify_supabase_access_token
from app.models import AcquiredVia, PlanType, Template, User, UserRole, UserTemplate
from app.schemas.api import (
    AuthTokenResponse,
    DevLoginRequest,
    SupabaseGoogleAuthRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


@router.post("/google", response_model=AuthTokenResponse)
async def login_with_supabase_google(
    body: SupabaseGoogleAuthRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Exchange a Supabase Google OAuth access_token for an OneRemo API JWT."""
    profile = await verify_supabase_access_token(body.supabase_access_token)
    user = await upsert_oauth_user(
        db,
        email=profile["email"],
        name=profile["name"],
        google_id=profile["google_id"],
        avatar_url=profile.get("avatar_url"),
    )

    token = create_access_token(
        user_id=user.id,
        email=user.email,
        role=user.role.value,
        plan=user.plan.value,
    )
    return AuthTokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


@router.post("/dev-login", response_model=AuthTokenResponse)
async def dev_quick_login(
    body: DevLoginRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Quick local login endpoint (ONLY enabled when APP_ENV=development)."""
    if settings.app_env.lower() != "development":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found",
        )

    normalized_email = body.email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()

    is_premium = body.plan == PlanType.PREMIUM
    is_owner_admin = normalized_email in settings.admin_email_set
    target_role = (
        UserRole.ADMIN
        if is_owner_admin
        else (UserRole.PREMIUM if is_premium else UserRole.FREE)
    )
    expiry_dt = (
        datetime.now(timezone.utc) + timedelta(days=30) if is_premium else None
    )
    if user is None:
        user = User(
            email=normalized_email,
            name=body.name[:120],
            role=target_role,
            plan=PlanType.PREMIUM if (is_premium or is_owner_admin) else PlanType.FREE,
            plan_expires_at=expiry_dt,
            premium_expires_at=expiry_dt,
            ai_quota_left=settings.premium_monthly_ai_quota if (is_premium or is_owner_admin) else 1,
            render_quota_left=(
                settings.premium_monthly_render_quota
                if (is_premium or is_owner_admin)
                else (
                    settings.single_template_bonus_renders
                    if body.grant_store_templates
                    else 3
                )
            ),
        )
        db.add(user)
        await db.flush()
    else:
        user.name = body.name[:120]
        if is_owner_admin:
            user.role = UserRole.ADMIN
            user.plan = PlanType.PREMIUM
        elif user.role != UserRole.ADMIN:
            user.role = target_role
            user.plan = body.plan
        if is_premium:
            user.plan_expires_at = expiry_dt
            user.premium_expires_at = expiry_dt
            user.ai_quota_left = max(user.ai_quota_left, settings.premium_monthly_ai_quota)
            user.render_quota_left = max(
                user.render_quota_left, settings.premium_monthly_render_quota
            )

    if body.grant_store_templates:
        tpl_res = await db.execute(
            select(Template.id).where(Template.is_public_store.is_(True))
        )
        for tpl_id in tpl_res.scalars().all():
            stmt = (
                pg_insert(UserTemplate)
                .values(
                    user_id=user.id,
                    template_id=tpl_id,
                    acquired_via=AcquiredVia.ADMIN_GRANT,
                )
                .on_conflict_do_nothing(
                    constraint="uq_user_templates_user_template"
                )
            )
            await db.execute(stmt)

    await db.commit()
    await db.refresh(user)

    token = create_access_token(
        user_id=user.id,
        email=user.email,
        role=user.role.value,
        plan=user.plan.value,
    )
    return AuthTokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.get("/premium-check", response_model=UserResponse)
async def check_premium_access(
    premium_user: User = Depends(require_premium_or_admin),
) -> UserResponse:
    """Verify that the authenticated user has an active PREMIUM or ADMIN role."""
    return UserResponse.model_validate(premium_user)
