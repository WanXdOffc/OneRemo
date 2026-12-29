from __future__ import annotations

import enum
from datetime import datetime, timezone
from typing import Any, Optional
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_app_jwt, verify_supabase_access_token
from app.models import AdminAuditLog, PlanType, User, UserRole
from app.services.system_settings import get_system_setting

bearer_scheme = HTTPBearer(auto_error=False)


def _to_json_safe(value: Any) -> Any:
    """Recursively convert UUID, datetime, and Enum values into JSONB-serializable primitives."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, enum.Enum):
        return value.value
    if isinstance(value, dict):
        return {str(k): _to_json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_to_json_safe(v) for v in value]
    return str(value)


def _ensure_not_banned(user: User) -> User:
    """Real-time ban enforcement checked on every authenticated request."""
    if bool(getattr(user, "is_banned", False)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "ACCOUNT_BANNED",
                "reason": getattr(user, "ban_reason", None)
                or "Akun Anda diblokir oleh administrator.",
            },
        )
    return user


async def upsert_oauth_user(
    db: AsyncSession,
    *,
    email: str,
    name: str,
    google_id: str | None = None,
    avatar_url: str | None = None,
) -> User:
    normalized_email = email.strip().lower()
    is_owner_admin = normalized_email in settings.admin_email_set
    user: User | None = None

    if google_id:
        res = await db.execute(select(User).where(User.google_id == google_id))
        user = res.scalar_one_or_none()

    if user is None:
        res = await db.execute(select(User).where(User.email == normalized_email))
        user = res.scalar_one_or_none()

    if user is None:
        try:
            free_defaults = await get_system_setting(db, "pricing_free_defaults")
        except Exception:
            free_defaults = {"ai_quota": 1, "render_quota": 3}

        user = User(
            email=normalized_email,
            name=name[:120],
            avatar_url=avatar_url,
            google_id=google_id,
            role=UserRole.ADMIN if is_owner_admin else UserRole.FREE,
            plan=PlanType.PREMIUM if is_owner_admin else PlanType.FREE,
            ai_quota_left=(
                settings.premium_monthly_ai_quota
                if is_owner_admin
                else int(free_defaults.get("ai_quota", 1))
            ),
            render_quota_left=(
                settings.premium_monthly_render_quota
                if is_owner_admin
                else int(free_defaults.get("render_quota", 3))
            ),
        )
        db.add(user)
    else:
        if google_id and not user.google_id:
            user.google_id = google_id
        if name:
            user.name = name[:120]
        if avatar_url:
            user.avatar_url = avatar_url
        if is_owner_admin and user.role != UserRole.ADMIN:
            user.role = UserRole.ADMIN
            user.plan = PlanType.PREMIUM

    await db.commit()
    await db.refresh(user)
    return user


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    try:
        claims = decode_app_jwt(token)
        user_id = UUID(str(claims["sub"]))
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account not found.",
            )
        return _ensure_not_banned(user)
    except HTTPException as app_jwt_exc:
        # Never swallow an explicit ACCOUNT_BANNED 403
        if app_jwt_exc.status_code == status.HTTP_403_FORBIDDEN:
            raise app_jwt_exc
        # Seamlessly accept raw Supabase access tokens when Supabase is configured
        if settings.supabase_url or settings.supabase_jwt_secret:
            try:
                profile = await verify_supabase_access_token(token)
                oauth_user = await upsert_oauth_user(
                    db,
                    email=profile["email"],
                    name=profile["name"],
                    google_id=profile["google_id"],
                    avatar_url=profile.get("avatar_url"),
                )
                return _ensure_not_banned(oauth_user)
            except HTTPException as supa_exc:
                if supa_exc.status_code == status.HTTP_403_FORBIDDEN:
                    raise supa_exc
        raise app_jwt_exc


async def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Strict RBAC guard: ONLY users with role == ADMIN are permitted."""
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: fitur ini khusus Administrator.",
        )
    return current_user


async def require_premium_or_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Strict RBAC guard for AI Studio (/create): allows PREMIUM and ADMIN roles."""
    if current_user.role == UserRole.ADMIN:
        return current_user

    is_premium = (
        current_user.role == UserRole.PREMIUM
        or current_user.plan == PlanType.PREMIUM
    )
    if not is_premium:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Fitur ini khusus pengguna PREMIUM atau ADMIN. Silakan upgrade paket Anda.",
        )

    expiry = getattr(current_user, "premium_expires_at", None) or current_user.plan_expires_at
    if expiry is not None:
        exp_utc = (
            expiry if expiry.tzinfo is not None else expiry.replace(tzinfo=timezone.utc)
        )
        if exp_utc < datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Langganan PREMIUM Anda telah berakhir. Silakan perpanjang paket.",
            )

    return current_user


# Backward-compatible alias used across existing routers
require_premium_user = require_premium_or_admin


async def log_admin_action(
    db: AsyncSession,
    admin_id: UUID,
    action: str,
    target_type: str,
    target_id: Optional[str | UUID] = None,
    before: Optional[dict[str, Any]] = None,
    after: Optional[dict[str, Any]] = None,
) -> AdminAuditLog:
    """Persist an immutable Admin audit log entry inside the current DB transaction."""
    entry = AdminAuditLog(
        admin_id=admin_id,
        action=action[:80],
        target_type=target_type[:40],
        target_id=str(target_id)[:80] if target_id is not None else None,
        before_json=_to_json_safe(before) if before is not None else None,
        after_json=_to_json_safe(after) if after is not None else None,
    )
    db.add(entry)
    await db.flush()
    return entry
