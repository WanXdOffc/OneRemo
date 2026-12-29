"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Film,
  QrCode,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import {
  api,
  type BillingSummaryResponse,
  type PublicPricingResponse,
  type TransactionResponse,
} from "@/lib/api";
import { formatIdr, formatRelativeDate } from "@/lib/format";
import {
  CheckoutModal,
  type CheckoutTarget,
} from "@/components/billing/checkout-modal";
import { AuthGuard } from "@/components/layout/auth-guard";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/separator";

function getTxItemTitle(tx: TransactionResponse): string {
  if (tx.item_type === "TEMPLATE") {
    return tx.template_title || "Pembelian Template Satuan";
  }
  if (tx.item_type === "PREMIUM_SUB") {
    return "Langganan Premium Bulanan (30 Hari)";
  }
  return "Top-Up Kuota Render MP4";
}

function BillingContent() {
  const { refreshUser } = useAuth();
  const [summary, setSummary] = useState<BillingSummaryResponse | null>(null);
  const [livePricing, setLivePricing] = useState<PublicPricingResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );

  const loadSummary = useCallback(async () => {
    try {
      const [data, pricingData] = await Promise.all([
        api.billing.summary(),
        api.pricing.get().catch(() => null),
      ]);
      setSummary(data);
      if (pricingData) setLivePricing(pricingData);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat informasi Billing & transaksi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const user = summary?.user;
  const isPremium = user?.plan === "PREMIUM";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
          <div>
            <Badge variant="outline" className="mb-2 gap-1">
              <CreditCard className="h-3 w-3 text-accent" />
              BILLING &amp; KUOTA
            </Badge>
            <h1 className="font-display text-3xl font-bold text-foreground">
              Langganan, Kuota &amp; Transaksi
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Kelola paket akun Anda, isi ulang kuota render MP4 60fps, dan
              pantau seluruh riwayat pembayaran.
            </p>
          </div>

          {summary && (
            <Badge variant="muted" className="font-mono text-[11px]">
              PAYMENT_DRIVER: {summary.payment_driver.toUpperCase()}
            </Badge>
          )}
        </div>

        {error && (
          <div className="mt-6 border border-red-500/35 bg-red-500/10 p-4 text-xs text-red-200">
            {error}
          </div>
        )}

        {loading || !summary || !user ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-44 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {/* Top Status & Quota Cards */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {/* Plan Status Card */}
              <Card
                className={
                  isPremium
                    ? "border-2 border-accent bg-surface"
                    : "border-border bg-surface"
                }
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Status Paket
                    </span>
                    {isPremium ? (
                      <Badge variant="default">PREMIUM</Badge>
                    ) : (
                      <Badge variant="muted">FREE</Badge>
                    )}
                  </div>
                  <CardTitle className="pt-2 text-2xl">
                    {isPremium ? "Premium Bulanan" : "Akun Free (Satuan)"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {isPremium && user.plan_expires_at ? (
                      <>
                        Aktif hingga{" "}
                        <strong className="text-foreground">
                          {formatRelativeDate(user.plan_expires_at)}
                        </strong>
                        . Termasuk akses penuh AI Studio (/create).
                      </>
                    ) : (
                      `Upgrade ke Premium untuk membuka AI Studio (TikTok Link + Prompt + Upload Aset), ${livePricing?.premium_monthly.ai_quota ?? summary.premium_monthly_ai_quota}x AI Generate, & +${livePricing?.premium_monthly.render_quota ?? summary.premium_monthly_render_quota}x Render MP4.`
                    )}
                  </p>

                  {(() => {
                    const activePremiumPrice =
                      livePricing?.premium_monthly.price_idr ??
                      summary.premium_monthly_price_idr;
                    const originalPremiumPrice =
                      livePricing?.premium_monthly.original_price_idr ?? 0;
                    const premiumEnabled =
                      livePricing?.premium_monthly.is_active ?? true;
                    return (
                      <div className="space-y-2">
                        {originalPremiumPrice > activePremiumPrice && (
                          <p className="font-mono-tabular text-[11px] text-muted-foreground">
                            Harga normal{" "}
                            <span className="line-through">
                              {formatIdr(originalPremiumPrice)}
                            </span>
                          </p>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          className="w-full"
                          disabled={!premiumEnabled}
                          variant={isPremium ? "outline" : "default"}
                          onClick={() =>
                            setCheckoutTarget({
                              kind: "premium",
                              priceIdr: activePremiumPrice,
                            })
                          }
                        >
                          {!premiumEnabled
                            ? "Paket Premium Nonaktif Sementara"
                            : isPremium
                              ? `Perpanjang +30 Hari (${formatIdr(activePremiumPrice)})`
                              : `Upgrade Premium — ${formatIdr(activePremiumPrice)}`}
                        </Button>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>

              {/* Render Quota Card */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Sisa Kuota Render MP4
                    </span>
                    <Film className="h-4 w-4 text-accent" />
                  </div>
                  <p className="font-mono-tabular pt-2 text-4xl font-bold text-foreground">
                    {user.render_quota_left}
                    <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
                      render
                    </span>
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Setiap pembelian template satuan sudah termasuk bonus{" "}
                    <strong>+{summary.single_template_bonus_renders}x</strong>{" "}
                    kuota render. Auto-refund jika render gagal.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      setCheckoutTarget({
                        kind: "quota",
                        packId: "render_10",
                      })
                    }
                  >
                    <Zap className="h-3.5 w-3.5 text-accent" />
                    Top-Up Cepat +10 Render
                  </Button>
                </CardContent>
              </Card>

              {/* AI Quota Card */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Sisa Kuota AI Studio
                    </span>
                    <Terminal className="h-4 w-4 text-[#E6FF2A]" />
                  </div>
                  <p className="font-mono-tabular pt-2 text-4xl font-bold text-foreground">
                    {user.ai_quota_left}
                    <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
                      generate
                    </span>
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Khusus member Premium ({summary.premium_monthly_ai_quota}x
                    AI Generate / bulan) untuk konversi Link TikTok &amp; Prompt
                    ke Blueprint Remotion.
                  </p>
                  <Button asChild size="sm" variant="outline" className="w-full">
                    <Link href="/dashboard">
                      Buka Dashboard Saya
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Top-Up Quota Packs */}
            <section className="space-y-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Top-Up Kuota Render MP4
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Kuota tambahan aktif permanen (tidak hangus di akhir bulan)
                    dan bisa dipakai untuk semua template milik Anda.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary">
                  <ShieldCheck className="h-4 w-4" />
                  Proteksi Auto-Refund Aktif
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {summary.quota_packs.map((pack) => (
                  <Card
                    key={pack.pack_id}
                    className="flex flex-col justify-between transition-colors hover:border-[#CFCBC2]"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className="font-mono text-[10px]">
                          +{pack.renders} RENDER
                        </Badge>
                        <Zap className="h-4 w-4 text-accent" />
                      </div>
                      <CardTitle className="pt-2 text-lg">
                        {pack.label}
                      </CardTitle>
                      <p className="font-mono-tabular text-2xl font-bold text-foreground">
                        {formatIdr(pack.amount_idr)}
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {pack.description}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() =>
                          setCheckoutTarget({
                            kind: "quota",
                            packId: pack.pack_id,
                            label: pack.label,
                            renders: pack.renders,
                            priceIdr: pack.amount_idr,
                          })
                        }
                      >
                        Top-Up {pack.renders}x Render
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            {/* Transaction History Table */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">
                  Riwayat Transaksi
                </h2>
                <span className="font-mono-tabular text-xs text-muted-foreground">
                  {summary.transactions.length} transaksi
                </span>
              </div>

              <Card className="overflow-hidden">
                {summary.transactions.length === 0 ? (
                  <div className="p-12 text-center">
                    <CreditCard className="mx-auto h-9 w-9 text-muted-foreground/50" />
                    <p className="font-display mt-3 text-base font-bold">
                      Belum Ada Transaksi
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Pembelian template satuan, upgrade Premium, atau top-up
                      kuota render Anda akan muncul di sini.
                    </p>
                    <Button asChild size="sm" className="mt-5">
                      <Link href="/store">Lihat Template Store</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/50 text-muted-foreground">
                          <th className="px-5 py-3 font-semibold">Item</th>
                          <th className="px-5 py-3 font-semibold">Ref</th>
                          <th className="px-5 py-3 font-semibold">Nominal</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                          <th className="px-5 py-3 font-semibold">Waktu</th>
                          <th className="px-5 py-3 text-right font-semibold">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {summary.transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-muted/20">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-foreground">
                                {getTxItemTitle(tx)}
                              </p>
                              <p className="font-mono text-[10px] text-muted-foreground">
                                {tx.item_type} · {tx.payment_provider}
                              </p>
                            </td>
                            <td className="font-mono px-5 py-3.5 text-[11px] text-muted-foreground">
                              {tx.payment_ref}
                            </td>
                            <td className="font-mono-tabular px-5 py-3.5 font-semibold text-foreground">
                              {formatIdr(tx.amount_idr)}
                            </td>
                            <td className="px-5 py-3.5">
                              <Badge
                                variant={
                                  tx.status === "PAID"
                                    ? "secondary"
                                    : tx.status === "PENDING"
                                      ? "outline"
                                      : "default"
                                }
                                className="font-mono text-[10px]"
                              >
                                {tx.status === "PAID" && (
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                )}
                                {tx.status === "PENDING" && (
                                  <Clock className="h-2.5 w-2.5" />
                                )}
                                {tx.status}
                              </Badge>
                            </td>
                            <td className="px-5 py-3.5 text-muted-foreground">
                              {formatRelativeDate(tx.paid_at || tx.created_at)}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              {tx.status === "PENDING" &&
                              tx.payment_provider === "mock" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() =>
                                    setCheckoutTarget({
                                      kind: "existing",
                                      transaction: tx,
                                    })
                                  }
                                >
                                  <QrCode className="h-3.5 w-3.5" />
                                  Bayar QRIS
                                </Button>
                              ) : tx.template_slug ? (
                                <Button asChild size="sm" variant="ghost">
                                  <Link href={`/store/${tx.template_slug}`}>
                                    Detail
                                  </Link>
                                </Button>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </section>
          </div>
        )}
      </main>

      <CheckoutModal
        open={checkoutTarget !== null}
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onPaid={async () => {
          await Promise.all([loadSummary(), refreshUser()]);
        }}
      />

      <PublicFooter />
    </div>
  );
}

export default function BillingPage() {
  return (
    <AuthGuard>
      <BillingContent />
    </AuthGuard>
  );
}
