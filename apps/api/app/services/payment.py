from __future__ import annotations

import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Optional

from app.core.config import settings

PREMIUM_MONTHLY_PRICE_IDR = 149_000


@dataclass(frozen=True)
class QuotaPack:
    pack_id: str
    label: str
    renders: int
    amount_idr: int
    description: str


QUOTA_PACKS: dict[str, QuotaPack] = {
    "render_10": QuotaPack(
        pack_id="render_10",
        label="Starter +10 Render",
        renders=10,
        amount_idr=15_000,
        description="Tambahan 10x kuota render MP4 1080p 60fps. Tidak hangus di akhir bulan.",
    ),
    "render_25": QuotaPack(
        pack_id="render_25",
        label="Creator +25 Render",
        renders=25,
        amount_idr=35_000,
        description="Hemat 7% — tambahan 25x kuota render MP4 60fps untuk produksi rutin.",
    ),
    "render_60": QuotaPack(
        pack_id="render_60",
        label="Agency +60 Render",
        renders=60,
        amount_idr=75_000,
        description="Hemat 17% — tambahan 60x kuota render MP4 60fps untuk tim & agensi.",
    ),
}


def parse_quota_pack_from_ref(payment_ref: str) -> QuotaPack:
    for pack_id, pack in QUOTA_PACKS.items():
        if f":{pack_id}:" in payment_ref or f"-{pack_id}-" in payment_ref:
            return pack
    return QUOTA_PACKS["render_10"]


@dataclass(frozen=True)
class PaymentCheckoutResult:
    payment_provider: str
    payment_ref: str
    payment_url: Optional[str]
    mock_pay_endpoint: Optional[str]
    qr_payload: Optional[str]
    instructions: str


class PaymentProvider(ABC):
    """Abstract PaymentProvider supporting Local-First Mock -> Midtrans / Xendit."""

    @property
    @abstractmethod
    def name(self) -> str:
        raise NotImplementedError

    @abstractmethod
    async def create_checkout(
        self,
        *,
        transaction_id: uuid.UUID,
        item_label: str,
        amount_idr: int,
        ref_tag: str,
        customer_email: str,
    ) -> PaymentCheckoutResult:
        raise NotImplementedError

    @abstractmethod
    async def verify_webhook(
        self,
        *,
        payload: dict[str, Any],
        headers: dict[str, str],
    ) -> tuple[str, str]:
        """Return (payment_ref, normalized_status ['PAID' | 'FAILED' | 'EXPIRED'])."""
        raise NotImplementedError


class MockPaymentProvider(PaymentProvider):
    """Local development payment simulator with instant QRIS mock confirmation."""

    @property
    def name(self) -> str:
        return "mock"

    async def create_checkout(
        self,
        *,
        transaction_id: uuid.UUID,
        item_label: str,
        amount_idr: int,
        ref_tag: str,
        customer_email: str,
    ) -> PaymentCheckoutResult:
        short_id = str(transaction_id).replace("-", "")[:12]
        payment_ref = f"mock-{ref_tag}-{short_id}"
        mock_endpoint = f"/api/dev/mock-pay/{transaction_id}"
        qr_payload = f"ONEREMO-MOCK-QRIS|{payment_ref}|IDR{amount_idr}|{customer_email}"

        return PaymentCheckoutResult(
            payment_provider=self.name,
            payment_ref=payment_ref,
            payment_url=None,
            mock_pay_endpoint=mock_endpoint,
            qr_payload=qr_payload,
            instructions=(
                f"Mode Mock Payment aktif untuk '{item_label}' (Rp {amount_idr:,}). "
                "Klik tombol 'Simulasikan Bayar QRIS Sukses' untuk menyelesaikan transaksi secara instan."
            ),
        )

    async def verify_webhook(
        self,
        *,
        payload: dict[str, Any],
        headers: dict[str, str],
    ) -> tuple[str, str]:
        payment_ref = str(payload.get("payment_ref") or "").strip()
        raw_status = str(payload.get("status") or "PAID").upper()
        if raw_status not in ("PAID", "FAILED", "EXPIRED"):
            raw_status = "FAILED"
        return payment_ref, raw_status


def get_payment_provider() -> PaymentProvider:
    driver = settings.payment_driver.lower()
    if driver == "mock":
        return MockPaymentProvider()
    raise NotImplementedError(
        f"Payment driver '{driver}' belum dikonfigurasi. Gunakan PAYMENT_DRIVER=mock untuk pengujian lokal."
    )
