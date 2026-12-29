"""
Live System Settings & Voucher Validation Service.

Reads/writes `system_settings` (dynamic pricing, quotas, retention policy) and validates
`vouchers` cleanly so Public Pricing, Checkout, Billing, Admin, and Maintenance Cleaner
all share a single live source of truth.
"""

from __future__ import annotations

import copy
from datetime import datetime, timezone
from typing import Any, Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import SystemSetting, Voucher, VoucherDiscountType

DEFAULT_SYSTEM_SETTINGS: dict[str, dict[str, Any]] = {
    "pricing_premium_monthly": {
        "price_idr": 149000,
        "original_price_idr": 199000,
        "ai_quota": 50,
        "render_quota": 50,
        "max_duration_sec": 60,
        "is_active": True,
    },
    "pricing_free_defaults": {
        "ai_quota": 1,
        "render_quota": 3,
        "max_duration_sec": 30,
    },
    "retention_policy": {
        "render_mp4_hours": 48,
        "failed_jobs_days": 14,
    },
}


async def get_system_setting(db: AsyncSession, key: str) -> dict[str, Any]:
    """Fetch a setting's `value_json` from `system_settings`, falling back to seeded defaults."""
    res = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
    row = res.scalar_one_or_none()
    default_val = DEFAULT_SYSTEM_SETTINGS.get(key)
    if row is None:
        return copy.deepcopy(default_val) if default_val is not None else {}
    if isinstance(default_val, dict) and isinstance(row.value_json, dict):
        merged = copy.deepcopy(default_val)
        merged.update(row.value_json)
        return merged
    return copy.deepcopy(row.value_json) if isinstance(row.value_json, dict) else {}


async def get_all_system_settings(db: AsyncSession) -> list[dict[str, Any]]:
    """Return all system_settings rows merged with required default keys."""
    res = await db.execute(select(SystemSetting).order_by(SystemSetting.key.asc()))
    rows = {r.key: r for r in res.scalars().all()}

    items: list[dict[str, Any]] = []
    seen: set[str] = set()
    for key, default_val in DEFAULT_SYSTEM_SETTINGS.items():
        seen.add(key)
        row = rows.get(key)
        if row is not None:
            merged = copy.deepcopy(default_val)
            if isinstance(row.value_json, dict):
                merged.update(row.value_json)
            items.append(
                {
                    "key": key,
                    "value_json": merged,
                    "updated_by": row.updated_by,
                    "updated_at": row.updated_at,
                }
            )
        else:
            items.append(
                {
                    "key": key,
                    "value_json": copy.deepcopy(default_val),
                    "updated_by": None,
                    "updated_at": None,
                }
            )

    for key, row in rows.items():
        if key not in seen:
            items.append(
                {
                    "key": key,
                    "value_json": copy.deepcopy(row.value_json),
                    "updated_by": row.updated_by,
                    "updated_at": row.updated_at,
                }
            )
    return items


async def upsert_system_setting(
    db: AsyncSession,
    *,
    key: str,
    value_json: dict[str, Any],
    updated_by: Optional[UUID],
) -> tuple[Optional[dict[str, Any]], SystemSetting]:
    """Upsert a `system_settings` key, returning `(before_value_json, setting_row)`."""
    res = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
    existing = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if existing is None:
        before_val = (
            copy.deepcopy(DEFAULT_SYSTEM_SETTINGS[key])
            if key in DEFAULT_SYSTEM_SETTINGS
            else None
        )
        setting = SystemSetting(
            key=key,
            value_json=dict(value_json),
            updated_by=updated_by,
            updated_at=now,
        )
        db.add(setting)
        await db.flush()
        return before_val, setting

    before_val = copy.deepcopy(existing.value_json)
    existing.value_json = dict(value_json)
    existing.updated_by = updated_by
    existing.updated_at = now
    await db.flush()
    return before_val, existing


async def validate_and_apply_voucher(
    db: AsyncSession,
    *,
    voucher_code: Optional[str],
    base_amount_idr: int,
    consume: bool = False,
) -> tuple[int, int, Optional[Voucher]]:
    """
    Validate a promo voucher code and calculate `(final_amount_idr, discount_idr, voucher)`.
    Raises HTTP 400 if code is provided but invalid, inactive, expired, or usage-exhausted.
    """
    if not voucher_code or not voucher_code.strip():
        return max(0, int(base_amount_idr)), 0, None

    normalized = voucher_code.strip().upper()
    stmt = select(Voucher).where(Voucher.code == normalized)
    if consume:
        stmt = stmt.with_for_update()
    res = await db.execute(stmt)
    voucher = res.scalar_one_or_none()

    if voucher is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Kode voucher '{normalized}' tidak ditemukan.",
        )

    if not voucher.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Kode voucher '{normalized}' sudah tidak aktif.",
        )

    now = datetime.now(timezone.utc)
    if voucher.expires_at is not None:
        exp = (
            voucher.expires_at
            if voucher.expires_at.tzinfo is not None
            else voucher.expires_at.replace(tzinfo=timezone.utc)
        )
        if exp < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Kode voucher '{normalized}' telah kadaluwarsa.",
            )

    if voucher.max_uses is not None and voucher.used_count >= voucher.max_uses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Kuota penggunaan voucher '{normalized}' sudah habis.",
        )

    base = max(0, int(base_amount_idr))
    if voucher.discount_type == VoucherDiscountType.PERCENT:
        pct = max(0, min(100, int(voucher.discount_value)))
        discount = int(round(base * (pct / 100.0)))
    else:
        discount = max(0, min(base, int(voucher.discount_value)))

    final_amount = max(0, base - discount)
    if consume:
        voucher.used_count = int(voucher.used_count or 0) + 1
        await db.flush()

    return final_amount, discount, voucher
