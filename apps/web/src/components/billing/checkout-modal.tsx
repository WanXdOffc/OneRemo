"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Layers,
  Loader2,
  QrCode,
  ShieldCheck,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import {
  api,
  type CheckoutResponse,
  type MockPayResponse,
  type TransactionResponse,
} from "@/lib/api";
import { formatIdr } from "@/lib/format";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type CheckoutTarget =
  | {
      kind: "template";
      templateId: string;
      templateTitle: string;
      templateSlug?: string;
      priceIdr: number;
    }
  | {
      kind: "premium";
      priceIdr?: number;
    }
  | {
      kind: "quota";
      packId: string;
      label?: string;
      renders?: number;
      priceIdr?: number;
    }
  | {
      kind: "existing";
      transaction: TransactionResponse;
    };

export interface CheckoutModalProps {
  open: boolean;
  target: CheckoutTarget | null;
  onClose: () => void;
  onPaid?: (result: MockPayResponse) => void | Promise<void>;
}

export function CheckoutModal({
  open,
  target,
  onClose,
  onPaid,
}: CheckoutModalProps) {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState(false);
  const [openingStudio, setOpeningStudio] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutResponse | null>(null);
  const [paidResult, setPaidResult] = useState<MockPayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !target) {
      setCheckout(null);
      setPaidResult(null);
      setError(null);
      setCreating(false);
      setPaying(false);
      return;
    }

    let active = true;
    setError(null);
    setPaidResult(null);

    if (target.kind === "existing") {
      const tx = target.transaction;
      setCheckout({
        transaction: tx,
        item_label:
          tx.template_title ||
          (tx.item_type === "PREMIUM_SUB"
            ? "Paket Premium Bulanan (30 Hari)"
            : "Top-Up Kuota Render MP4"),
        benefit_summary:
          tx.item_type === "TEMPLATE"
            ? "Akses permanen ke template + bonus kuota Render MP4 60fps"
            : tx.item_type === "PREMIUM_SUB"
              ? `Plan PREMIUM 30 hari + ${Number(tx.plan_snapshot_json?.ai_quota ?? 50)}x AI Generate + ${Number(tx.plan_snapshot_json?.render_quota ?? 50)}x Render MP4`
              : "Tambahan kuota Render MP4 60fps",
        payment_provider: tx.payment_provider,
        payment_url: null,
        mock_pay_endpoint:
          tx.payment_provider === "mock" ? `/api/dev/mock-pay/${tx.id}` : null,
        qr_payload: `ONEREMO-MOCK-QRIS|${tx.payment_ref}|IDR${tx.amount_idr}`,
        instructions:
          "Klik tombol 'Simulasikan Bayar QRIS Sukses' untuk menyelesaikan transaksi tertunda ini.",
      });
      return;
    }

    setCreating(true);
    const req =
      target.kind === "template"
        ? api.billing.checkoutTemplate(target.templateId)
        : target.kind === "premium"
          ? api.billing.checkoutPremium()
          : api.billing.checkoutQuota(target.packId);

    req
      .then((res) => {
        if (active) setCheckout(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal membuat transaksi checkout."
          );
        }
      })
      .finally(() => {
        if (active) setCreating(false);
      });

    return () => {
      active = false;
    };
  }, [open, target]);

  if (!open || !target) return null;

  const handleSimulateQrisPay = async () => {
    if (!checkout) return;
    setPaying(true);
    setError(null);
    try {
      const res = await api.billing.mockPay(checkout.transaction.id);
      setPaidResult(res);
      await refreshUser();
      await onPaid?.(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mensimulasikan pembayaran."
      );
    } finally {
      setPaying(false);
    }
  };

  const handleOpenTemplateInStudio = async () => {
    const templateId =
      paidResult?.transaction.template_id ||
      (target.kind === "template" ? target.templateId : null);
    if (!templateId) return;

    setOpeningStudio(true);
    try {
      const titleBase =
        checkout?.item_label?.split("—")[0].trim() || "Studio Project";
      const created = await api.projects.create({
        template_id: templateId,
        title: `${titleBase} Edit`,
        custom_props_json: {},
      });
      onClose();
      router.push(`/studio/${created.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membuka proyek di Studio."
      );
      setOpeningStudio(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-background px-5 py-4">
          <div className="flex items-center gap-2">
            {target.kind === "premium" ? (
              <Terminal className="h-4 w-4 text-[#E6FF2A]" />
            ) : target.kind === "quota" ? (
              <Zap className="h-4 w-4 text-[#E6FF2A]" />
            ) : (
              <Layers className="h-4 w-4 text-[#E6FF2A]" />
            )}
            <h2
              id="checkout-modal-title"
              className="font-display text-base font-bold"
            >
              {paidResult ? "Pembayaran Berhasil" : "Checkout OneRemo"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {creating ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-accent" />
              <p className="mt-3 text-xs font-medium text-muted-foreground">
                Menyiapkan invoice pembayaran...
              </p>
            </div>
          ) : error && !checkout ? (
            <div className="space-y-4 py-4">
              <div className="flex items-start gap-2.5 border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
              <Button variant="outline" className="w-full" onClick={onClose}>
                Tutup
              </Button>
            </div>
          ) : paidResult ? (
            /* Paid Success Screen */
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </div>

              <div>
                <Badge variant="secondary" className="mb-2 font-mono text-[10px]">
                  STATUS: PAID
                </Badge>
                <h3 className="font-display text-xl font-bold">
                  Transaksi Lunas!
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {paidResult.benefit_applied}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-background p-3.5 text-left">
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                    Plan Aktif
                  </p>
                  <p className="font-display mt-0.5 text-sm font-bold">
                    {paidResult.user.plan}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                    Kuota Render MP4
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-sm font-bold text-accent">
                    {paidResult.user.render_quota_left} render
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {paidResult.transaction.item_type === "TEMPLATE" && (
                  <Button
                    type="button"
                    size="lg"
                    className="w-full"
                    onClick={handleOpenTemplateInStudio}
                    disabled={openingStudio}
                  >
                    {openingStudio
                      ? "Membuka Studio..."
                      : "Edit Langsung di Studio"}
                    <ArrowUpRight className="h-4 w-4" />
                  </Button>
                )}

                <Button
                  asChild
                  size="lg"
                  variant={
                    paidResult.transaction.item_type === "TEMPLATE"
                      ? "outline"
                      : "default"
                  }
                  className="w-full"
                >
                  <Link href="/dashboard" onClick={onClose}>
                    Buka Dashboard Saya
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>

                <Button
                  asChild
                  size="sm"
                  variant="ghost"
                  className="w-full text-xs"
                >
                  <Link href="/billing" onClick={onClose}>
                    Lihat Riwayat di Halaman Billing
                  </Link>
                </Button>
              </div>
            </div>
          ) : checkout ? (
            /* Pending Checkout Screen */
            <div className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {/* Order Summary */}
              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge variant="outline" className="mb-1.5 text-[10px]">
                      {checkout.transaction.item_type}
                    </Badge>
                    <p className="font-display text-sm font-bold leading-snug text-foreground">
                      {checkout.item_label}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {checkout.benefit_summary}
                    </p>
                  </div>
                  <p className="font-mono-tabular shrink-0 text-lg font-bold text-foreground">
                    {formatIdr(checkout.transaction.amount_idr)}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border/80 pt-2.5 font-mono text-[10px] text-muted-foreground">
                  <span>REF: {checkout.transaction.payment_ref}</span>
                  <span>DRIVER: {checkout.payment_provider.toUpperCase()}</span>
                </div>
              </div>

              {/* Mock QRIS Visual Box */}
              {checkout.payment_provider === "mock" && (
                <div className="rounded-xl border border-dashed border-accent/45 bg-accent/[0.04] p-4 text-center">
                  <div className="mx-auto flex h-24 w-24 flex-col items-center justify-center rounded-xl border border-border bg-white shadow-sm">
                    <QrCode className="h-14 w-14 text-[#141413]" />
                    <span className="font-mono text-[9px] font-bold tracking-widest text-accent">
                      MOCK QRIS
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    {checkout.instructions}
                  </p>

                  <Button
                    type="button"
                    size="lg"
                    className="mt-4 w-full font-semibold"
                    onClick={handleSimulateQrisPay}
                    disabled={paying}
                  >
                    {paying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Memproses Pembayaran...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Simulasikan Bayar QRIS Sukses
                      </>
                    )}
                  </Button>
                </div>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-secondary" />
                <span>Akses &amp; kuota langsung aktif begitu pembayaran terkonfirmasi.</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
