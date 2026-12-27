from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import httpx
import jwt
from fastapi import HTTPException, status

from app.core.config import settings


def create_access_token(
    *,
    user_id: UUID,
    email: str,
    role: str,
    plan: str,
) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "plan": plan,
        "iss": "oneremo-api",
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_app_jwt(token: str) -> dict[str, Any]:
    try:
        return jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            issuer="oneremo-api",
        )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expired. Please sign in again.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        ) from exc


async def verify_supabase_access_token(access_token: str) -> dict[str, Any]:
    """Verify a Supabase Auth access token (from Supabase Google OAuth).

    1. Primary path: validates directly with Supabase Auth `GET /auth/v1/user`
       (supports all Supabase signing algorithms and checks revocation).
    2. Fallback path: local HS256 JWT verification if `SUPABASE_JWT_SECRET` is set.
    """
    if settings.supabase_url and settings.supabase_anon_key:
        endpoint = f"{settings.supabase_url.rstrip('/')}/auth/v1/user"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "apikey": settings.supabase_anon_key,
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(endpoint, headers=headers)
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Could not reach Supabase Auth: {exc}",
            ) from exc

        if resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Supabase access token.",
            )

        data = resp.json()
        meta = data.get("user_metadata") or {}
        email = data.get("email")
        sub = data.get("id")
        if not email or not sub:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Supabase user profile is missing email or id.",
            )

        return {
            "google_id": str(sub),
            "email": str(email).lower(),
            "name": str(
                meta.get("full_name")
                or meta.get("name")
                or email.split("@")[0]
            )[:120],
            "avatar_url": meta.get("avatar_url") or meta.get("picture"),
        }

    if settings.supabase_jwt_secret:
        try:
            claims = jwt.decode(
                access_token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
            )
        except jwt.InvalidTokenError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid Supabase JWT token.",
            ) from exc

        meta = claims.get("user_metadata") or {}
        email = claims.get("email")
        sub = claims.get("sub")
        if not email or not sub:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Supabase JWT is missing email or sub claim.",
            )

        return {
            "google_id": str(sub),
            "email": str(email).lower(),
            "name": str(
                meta.get("full_name")
                or meta.get("name")
                or email.split("@")[0]
            )[:120],
            "avatar_url": meta.get("avatar_url") or meta.get("picture"),
        }

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=(
            "Supabase Google Auth is not configured on the server. "
            "Set SUPABASE_URL + SUPABASE_ANON_KEY (or SUPABASE_JWT_SECRET) in .env, "
            "or use POST /api/auth/dev-login in development mode."
        ),
    )
