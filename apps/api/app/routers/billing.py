from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import (
    AcquiredVia,
    PlanType,
    Template,
    TemplateStatus,
    Transaction,
    TransactionItemType,
    TransactionStatus,
    User,
    UserRole,
    UserTemplate,
)
from app.schemas.api import (
    BillingSummaryResponse,
    CheckoutPremiumRequest,
    CheckoutQuotaRequest,
    CheckoutResponse,
    CheckoutTemplateRequest,
    MockPayResponse,
    QuotaPackResponse,
    TransactionResponse,
    UserResponse,
)
from app.services.payment import (
    PREMIUM_MONTHLY_PRICE_IDR,
    QUOTA_PACKS,
    get_payment_provider,
    parse_quota_pack_from_ref,
)
from app.services.system_settings import (
    get_system_setting,
    validate_and_apply_voucher,
)

router = APIRouter(tags=["Billing & Checkout"])


def _serialize_transaction(
    tx: Transaction,
    template_map: dict[UUID, Template] | None = None,
) -> TransactionResponse:
    tpl = template_map.get(tx.template_id) if (template_map and tx.template_id) else None
    return TransactionResponse(
        id=tx.id,
        user_id=tx.user_id,
        item_type=tx.item_type,
        template_id=tx.template_id,
        template_title=tpl.title if tpl else None,
        template_slug=tpl.slug if tpl else None,
        amount_idr=tx.amount_idr,
        amount_paid=tx.amount_paid if tx.amount_paid is not None else tx.amount_idr,
        voucher_code=tx.voucher_code,
        plan_snapshot_json=tx.plan_snapshot_json,
        status=tx.status,
        payment_provider=tx.payment_provider,
        payment_ref=tx.payment_ref,
        created_at=tx.created_at,
        paid_at=tx.paid_at,
    )


async def _load_templates_for_transactions(
    db: AsyncSession, transactions: list[Transaction]
) -> dict[UUID, Template]:
    tpl_ids = list({tx.template_id for tx in transactions if tx.template_id is not None})
    if not tpl_ids:
        return {}
    res = await db.execute(select(Template).where(Template.id.in_(tpl_ids)))
    return {t.id: t for t in res.scalars().all()}


async def fulfill_paid_transaction(
    tx: Transaction,
    db: AsyncSession,
) -> tuple[User, bool, str]:
    """Idempotently mark a transaction PAID and grant template/plan/quota benefits."""
    user_res = await db.execute(
        select(User).where(User.id == tx.user_id).with_for_update()
    )
    user = user_res.scalar_one()

    if tx.status == TransactionStatus.PAID:
        return user, True, "Transaksi sudah pernah diselesaikan sebelumnya."

    now = datetime.now(timezone.utc)
    benefit_applied = ""

    if tx.item_type == TransactionItemType.TEMPLATE:
        if tx.template_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Transaksi template tidak memiliki template_id.",
            )
        grant_stmt = (
            pg_insert(UserTemplate)
            .values(
                user_id=user.id,
                template_id=tx.template_id,
                acquired_via=AcquiredVia.PURCHASED,
            )
            .on_conflict_do_nothing(constraint="uq_user_templates_user_template")
        )
        await db.execute(grant_stmt)
        user.render_quota_left += settings.single_template_bonus_renders
        benefit_applied = (
            f"Template ditambahkan ke koleksi Anda + bonus "
            f"{settings.single_template_bonus_renders}x kuota render MP4."
        )

    elif tx.item_type == TransactionItemType.PREMIUM_SUB:
        snapshot = tx.plan_snapshot_json or await get_system_setting(
            db, "pricing_premium_monthly"
        )
        ai_q = int(snapshot.get("ai_quota", settings.premium_monthly_ai_quota))
        render_q = int(
            snapshot.get("render_quota", settings.premium_monthly_render_quota)
        )
        existing_exp = user.premium_expires_at or user.plan_expires_at
        if existing_exp is not None and existing_exp.tzinfo is None:
            existing_exp = existing_exp.replace(tzinfo=timezone.utc)
        base_expiry = (
            existing_exp
            if (existing_exp is not None and existing_exp > now)
            else now
        )
        new_expiry = base_expiry + timedelta(days=30)
        user.plan = PlanType.PREMIUM
        if user.role != UserRole.ADMIN:
            user.role = UserRole.PREMIUM
        user.plan_expires_at = new_expiry
        user.premium_expires_at = new_expiry
        user.ai_quota_left = ai_q
        user.render_quota_left += render_q
        benefit_applied = (
            f"Akun upgraded ke PREMIUM (+30 hari), AI quota diset ke "
            f"{ai_q}, dan kuota render +{render_q}."
        )

    elif tx.item_type == TransactionItemType.RENDER_QUOTA:
        pack = parse_quota_pack_from_ref(tx.payment_ref)
        user.render_quota_left += pack.renders
        benefit_applied = (
            f"Top-up berhasil: +{pack.renders}x kuota render MP4 ditambahkan."
        )

    tx.status = TransactionStatus.PAID
    tx.paid_at = now
    await db.commit()
    await db.refresh(tx)
    await db.refresh(user)
    return user, False, benefit_applied


@router.post(
    "/api/checkout/template",
    response_model=CheckoutResponse,
    status_code=status.HTTP_201_CREATED,
)
async def checkout_template(
    body: CheckoutTemplateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CheckoutResponse:
    tpl_res = await db.execute(
        select(Template).where(
            Template.id == body.template_id,
            Template.is_public_store.is_(True),
            Template.status == TemplateStatus.PUBLISHED,
        )
    )
    template = tpl_res.scalar_one_or_none()
    if template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template tidak ditemukan di Store.",
        )

    # Check if user already owns this template
    owned_res = await db.execute(
        select(UserTemplate.id).where(
            UserTemplate.user_id == current_user.id,
            UserTemplate.template_id == template.id,
        )
    )
    if owned_res.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Anda sudah memiliki template ini di Dashboard.",
        )

    final_amount, discount_idr, voucher = await validate_and_apply_voucher(
        db,
        voucher_code=body.voucher_code,
        base_amount_idr=template.price_idr,
        consume=True,
    )

    provider = get_payment_provider()
    tx_id = uuid.uuid4()
    checkout = await provider.create_checkout(
        transaction_id=tx_id,
        item_label=template.title,
        amount_idr=final_amount,
        ref_tag="tpl",
        customer_email=current_user.email,
    )

    tx = Transaction(
        id=tx_id,
        user_id=current_user.id,
        item_type=TransactionItemType.TEMPLATE,
        template_id=template.id,
        amount_idr=final_amount,
        amount_paid=final_amount,
        voucher_code=voucher.code if voucher else None,
        plan_snapshot_json={
            "type": "TEMPLATE",
            "template_slug": template.slug,
            "base_price_idr": template.price_idr,
            "original_price_idr": template.original_price_idr,
            "discount_idr": discount_idr,
            "bonus_renders": settings.single_template_bonus_renders,
        },
        status=TransactionStatus.PENDING,
        payment_provider=checkout.payment_provider,
        payment_ref=checkout.payment_ref,
    )
    db.add(tx)
    await db.commit()
    await db.refresh(tx)

    return CheckoutResponse(
        transaction=_serialize_transaction(tx, {template.id: template}),
        item_label=template.title,
        benefit_summary=(
            f"Akses permanen ke template ini + bonus {settings.single_template_bonus_renders}x kuota Render MP4 60fps"
        ),
        payment_provider=checkout.payment_provider,
        payment_url=checkout.payment_url,
        mock_pay_endpoint=checkout.mock_pay_endpoint,
        qr_payload=checkout.qr_payload,
        instructions=checkout.instructions,
    )


@router.post(
    "/api/checkout/premium",
    response_model=CheckoutResponse,
    status_code=status.HTTP_201_CREATED,
)
async def checkout_premium(
    body: Optional[CheckoutPremiumRequest] = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CheckoutResponse:
    pricing = await get_system_setting(db, "pricing_premium_monthly")
    if not pricing.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paket Premium Bulanan sedang tidak tersedia saat ini.",
        )

    base_price = int(pricing.get("price_idr", PREMIUM_MONTHLY_PRICE_IDR))
    ai_q = int(pricing.get("ai_quota", settings.premium_monthly_ai_quota))
    render_q = int(pricing.get("render_quota", settings.premium_monthly_render_quota))

    final_amount, discount_idr, voucher = await validate_and_apply_voucher(
        db,
        voucher_code=body.voucher_code if body else None,
        base_amount_idr=base_price,
        consume=True,
    )

    provider = get_payment_provider()
    tx_id = uuid.uuid4()
    item_label = "Paket Premium Bulanan (30 Hari)"

    checkout = await provider.create_checkout(
        transaction_id=tx_id,
        item_label=item_label,
        amount_idr=final_amount,
        ref_tag="prem",
        customer_email=current_user.email,
    )

    tx = Transaction(
        id=tx_id,
        user_id=current_user.id,
        item_type=TransactionItemType.PREMIUM_SUB,
        template_id=None,
        amount_idr=final_amount,
        amount_paid=final_amount,
        voucher_code=voucher.code if voucher else None,
        plan_snapshot_json={
            **pricing,
            "base_price_idr": base_price,
            "discount_idr": discount_idr,
            "amount_paid": final_amount,
        },
        status=TransactionStatus.PENDING,
        payment_provider=checkout.payment_provider,
        payment_ref=checkout.payment_ref,
    )
    db.add(tx)
    await db.commit()
    await db.refresh(tx)

    return CheckoutResponse(
        transaction=_serialize_transaction(tx),
        item_label=item_label,
        benefit_summary=(
            f"Plan PREMIUM aktif 30 hari, {ai_q}x AI Generate, "
            f"dan +{render_q}x kuota Render MP4 60fps"
        ),
        payment_provider=checkout.payment_provider,
        payment_url=checkout.payment_url,
        mock_pay_endpoint=checkout.mock_pay_endpoint,
        qr_payload=checkout.qr_payload,
        instructions=checkout.instructions,
    )


@router.post(
    "/api/checkout/quota",
    response_model=CheckoutResponse,
    status_code=status.HTTP_201_CREATED,
)
async def checkout_quota_topup(
    body: CheckoutQuotaRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CheckoutResponse:
    pack = QUOTA_PACKS.get(body.pack_id)
    if pack is None:
        valid = ", ".join(QUOTA_PACKS.keys())
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Paket kuota tidak dikenal. Pilihan tersedia: {valid}.",
        )

    final_amount, discount_idr, voucher = await validate_and_apply_voucher(
        db,
        voucher_code=body.voucher_code,
        base_amount_idr=pack.amount_idr,
        consume=True,
    )

    provider = get_payment_provider()
    tx_id = uuid.uuid4()
    checkout = await provider.create_checkout(
        transaction_id=tx_id,
        item_label=pack.label,
        amount_idr=final_amount,
        ref_tag=f"quota-{pack.pack_id}",
        customer_email=current_user.email,
    )

    tx = Transaction(
        id=tx_id,
        user_id=current_user.id,
        item_type=TransactionItemType.RENDER_QUOTA,
        template_id=None,
        amount_idr=final_amount,
        amount_paid=final_amount,
        voucher_code=voucher.code if voucher else None,
        plan_snapshot_json={
            "type": "RENDER_QUOTA",
            "pack_id": pack.pack_id,
            "renders": pack.renders,
            "base_price_idr": pack.amount_idr,
            "discount_idr": discount_idr,
        },
        status=TransactionStatus.PENDING,
        payment_provider=checkout.payment_provider,
        payment_ref=checkout.payment_ref,
    )
    db.add(tx)
    await db.commit()
    await db.refresh(tx)

    return CheckoutResponse(
        transaction=_serialize_transaction(tx),
        item_label=pack.label,
        benefit_summary=f"Tambahan +{pack.renders}x kuota Render MP4 60fps (permanen)",
        payment_provider=checkout.payment_provider,
        payment_url=checkout.payment_url,
        mock_pay_endpoint=checkout.mock_pay_endpoint,
        qr_payload=checkout.qr_payload,
        instructions=checkout.instructions,
    )


@router.post(
    "/api/dev/mock-pay/{transaction_id}",
    response_model=MockPayResponse,
)
async def dev_mock_pay_transaction(
    transaction_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MockPayResponse:
    """Simulate a paid QRIS webhook in local mock payment mode."""
    if settings.payment_driver.lower() != "mock" and settings.app_env.lower() != "development":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Endpoint mock payment hanya aktif saat PAYMENT_DRIVER=mock.",
        )

    tx_res = await db.execute(
        select(Transaction)
        .where(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id,
        )
        .with_for_update()
    )
    tx = tx_res.scalar_one_or_none()
    if tx is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaksi tidak ditemukan.",
        )

    user, already_paid, benefit_applied = await fulfill_paid_transaction(tx, db)
    tpl_map = await _load_templates_for_transactions(db, [tx])

    return MockPayResponse(
        transaction=_serialize_transaction(tx, tpl_map),
        user=UserResponse.model_validate(user),
        already_paid=already_paid,
        benefit_applied=benefit_applied,
    )


@router.post("/api/webhooks/payment")
async def payment_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Unified payment webhook endpoint (Mock / Midtrans / Xendit)."""
    payload = await request.json()
    provider = get_payment_provider()
    payment_ref, normalized_status = await provider.verify_webhook(
        payload=payload,
        headers=dict(request.headers),
    )
    if not payment_ref:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="payment_ref wajib ada pada webhook payload.",
        )

    tx_res = await db.execute(
        select(Transaction)
        .where(Transaction.payment_ref == payment_ref)
        .with_for_update()
    )
    tx = tx_res.scalar_one_or_none()
    if tx is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaksi tidak ditemukan.",
        )

    if normalized_status == "PAID":
        _, already_paid, benefit = await fulfill_paid_transaction(tx, db)
        return {"status": "ok", "already_paid": already_paid, "benefit": benefit}

    if tx.status != TransactionStatus.PAID:
        tx.status = (
            TransactionStatus.EXPIRED
            if normalized_status == "EXPIRED"
            else TransactionStatus.FAILED
        )
        await db.commit()

    return {"status": "ok", "transaction_status": tx.status.value}


@router.get("/api/billing/transactions", response_model=list[TransactionResponse])
async def list_my_transactions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[TransactionResponse]:
    res = await db.execute(
        select(Transaction)
        .where(Transaction.user_id == current_user.id)
        .order_by(Transaction.created_at.desc())
        .limit(100)
    )
    txs = list(res.scalars().all())
    tpl_map = await _load_templates_for_transactions(db, txs)
    return [_serialize_transaction(tx, tpl_map) for tx in txs]


@router.get("/api/billing/summary", response_model=BillingSummaryResponse)
async def get_billing_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BillingSummaryResponse:
    res = await db.execute(
        select(Transaction)
        .where(Transaction.user_id == current_user.id)
        .order_by(Transaction.created_at.desc())
        .limit(50)
    )
    txs = list(res.scalars().all())
    tpl_map = await _load_templates_for_transactions(db, txs)
    pricing = await get_system_setting(db, "pricing_premium_monthly")

    return BillingSummaryResponse(
        user=UserResponse.model_validate(current_user),
        payment_driver=settings.payment_driver,
        premium_monthly_price_idr=int(pricing.get("price_idr", PREMIUM_MONTHLY_PRICE_IDR)),
        premium_monthly_ai_quota=int(pricing.get("ai_quota", settings.premium_monthly_ai_quota)),
        premium_monthly_render_quota=int(pricing.get("render_quota", settings.premium_monthly_render_quota)),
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
        transactions=[_serialize_transaction(tx, tpl_map) for tx in txs],
    )
