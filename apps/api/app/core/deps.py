from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_app_jwt, verify_supabase_access_token
from app.models import PlanType, User

bearer_scheme = HTTPBearer(auto_error=False)


async def upsert_oauth_user(
    db: AsyncSession,
    *,
    email: str,
    name: str,
    google_id: str | None = None,
    avatar_url: str | None = None,
) -> User:
    normalized_email = email.strip().lower()
    user: User | None = None

    if google_id:
        res = await db.execute(select(User).where(User.google_id == google_id))
        user = res.scalar_one_or_none()

    if user is None:
        res = await db.execute(select(User).where(User.email == normalized_email))
        user = res.scalar_one_or_none()

    if user is None:
        user = User(
            email=normalized_email,
            name=name[:120],
            avatar_url=avatar_url,
            google_id=google_id,
        )
        db.add(user)
    else:
        if google_id and not user.google_id:
            user.google_id = google_id
        if name:
            user.name = name[:120]
        if avatar_url:
            user.avatar_url = avatar_url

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
        return user
    except HTTPException as app_jwt_exc:
        # Seamlessly accept raw Supabase access tokens when Supabase is configured
        if settings.supabase_url or settings.supabase_jwt_secret:
            try:
                profile = await verify_supabase_access_token(token)
                return await upsert_oauth_user(
                    db,
                    email=profile["email"],
                    name=profile["name"],
                    google_id=profile["google_id"],
                    avatar_url=profile.get("avatar_url"),
                )
            except HTTPException:
                pass
        raise app_jwt_exc


async def require_premium_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.plan != PlanType.PREMIUM:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Fitur ini khusus pengguna PREMIUM. Silakan upgrade paket Anda.",
        )

    if (
        current_user.plan_expires_at is not None
        and current_user.plan_expires_at < datetime.now(timezone.utc)
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Langganan PREMIUM Anda telah berakhir. Silakan perpanjang paket.",
        )

    return current_user
