"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Layers,
  Minus,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { api, type PublicPricingResponse } from "@/lib/api";
import { formatIdr } from "@/lib/format";
import { useAuthModal } from "@/components/auth/auth-modal-context";
import {
  CheckoutModal,
  type CheckoutTarget,
} from "@/components/billing/checkout-modal";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PricingPage() {
  const { isAuthenticated, user } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [pricing, setPricing] = useState<PublicPricingResponse | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );

  useEffect(() => {
    let active = true;
    api.pricing
      .get()
      .then((data) => {
        if (active) setPricing(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const premium = pricing?.premium_monthly ?? {
    price_idr: 149000,
    original_price_idr: 199000,
    ai_quota: 50,
    render_quota: 50,
    max_duration_sec: 60,
    is_active: true,
  };
  const freeDefaults = pricing?.free_defaults ?? {
    ai_quota: 1,
    render_quota: 3,
    max_duration_sec: 30,
  };
  const retentionHours = pricing?.retention_policy.render_mp4_hours ?? 48;
  const bonusRenders = pricing?.single_template_bonus_renders ?? 5;
  const starterPack = pricing?.quota_packs?.[0] ?? {
    pack_id: "render_10",
    label: "Starter +10 Render",
    renders: 10,
    amount_idr: 15000,
    description: "Tambahan 10x kuota Render MP4 60fps.",
  };

  const comparisonRows = useMemo(
    () => [
      {
        feature: "Akses Katalog Template Store",
        satuan: "Bayar per template (permanen)",
        premium: "Bisa beli satuan + buat tak terbatas via AI",
      },
      {
        feature: "Web Studio Editor Real-Time 60fps",
        satuan: true,
        premium: true,
      },
      {
        feature: "Bonus Kuota Render MP4",
        satuan: `${bonusRenders}x Render per template dibeli`,
        premium: `${premium.render_quota}x Render MP4 / bulan`,
      },
      {
        feature: "Durasi Maksimal Video",
        satuan: `Hingga ${freeDefaults.max_duration_sec} detik`,
        premium: `Hingga ${premium.max_duration_sec} detik`,
      },
      {
        feature: "Top-Up Kuota Render Tambahan",
        satuan: true,
        premium: true,
      },
      {
        feature: "AI Template Studio (/create) dari Link TikTok",
        satuan: false,
        premium: `${premium.ai_quota}x AI Generate / bulan`,
      },
      {
        feature: "AI Generate dari Prompt & Mode Hybrid",
        satuan: false,
        premium: true,
      },
      {
        feature: "Upload Aset Kustom (Frame HP, Stiker, Logo, Audio)",
        satuan: "Di Studio Editor",
        premium: "Di Studio & AI Prompt Pipeline",
      },
      {
        feature: "Auto-Refund Kuota Jika Render/AI Gagal",
        satuan: true,
        premium: true,
      },
    ],
    [
      bonusRenders,
      freeDefaults.max_duration_sec,
      premium.ai_quota,
      premium.max_duration_sec,
      premium.render_quota,
    ]
  );

  const openOrRedirectLogin = (target: CheckoutTarget) => {
    if (!isAuthenticated) {
      openAuthModal({ tab: "login", nextPath: "/pricing" });
      return;
    }
    setCheckoutTarget(target);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="default" className="mb-3">
            HARGA &amp; PAKET
          </Badge>
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Mulai dari Beli Satuan, Upgrade ke AI Studio Kapan Saja.
          </h1>
          <p className="mt-4 text-base text-muted-foreground">
            Tanpa biaya tersembunyi. Semua hasil video diekspor pada resolusi
            penuh 1080p 60fps tanpa watermark paksa.
          </p>
        </div>

        {/* 2 Flagship Pricing Cards */}
        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
          {/* Card 1: Beli Template Satuan */}
          <Card className="flex flex-col justify-between p-2">
            <div>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="outline">AKUN FREE · PAY AS YOU GO</Badge>
                  <Layers className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="pt-4 text-2xl">
                  Beli Template Satuan
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Cocok untuk kreator yang hanya butuh template tertentu dari
                  Store tanpa langganan bulanan.
                </p>
                <div className="pt-4">
                  <p className="font-mono-tabular text-4xl font-bold text-foreground">
                    Rp 29.000
                    <span className="font-sans text-sm font-normal text-muted-foreground">
                      {" "}
                      – Rp 59.000 / template
                    </span>
                  </p>
                  <p className="mt-1 text-xs font-medium text-secondary">
                    Sekali bayar · Akses permanen + Bonus {bonusRenders}x Render
                    MP4
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-2">
                {[
                  "Miliki template secara permanen di Dashboard Anda",
                  `Langsung dapat bonus ${bonusRenders}x kuota Render MP4 60fps`,
                  "Edit foto, teks, lirik, potongan kode, warna & audio di browser",
                  `Bisa Top-Up kuota render tambahan mulai ${formatIdr(starterPack.amount_idr)} (${starterPack.renders}x render)`,
                  "Proteksi auto-refund kuota jika render MP4 gagal",
                ].map((text) => (
                  <div key={text} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                    <span>{text}</span>
                  </div>
                ))}
              </CardContent>
            </div>

            <div className="p-6 pt-4">
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link href="/store">
                  Jelajahi Template Store
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </Card>

          {/* Card 2: Paket Premium Bulanan */}
          <Card className="relative flex flex-col justify-between border-2 border-accent p-2 shadow-xl">
            <div>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="default">REKOMENDASI KREATOR &amp; TIM</Badge>
                  <Terminal className="h-5 w-5 text-[#E6FF2A]" />
                </div>
                <CardTitle className="pt-4 text-2xl">
                  Paket Premium Bulanan
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Buka AI Template Studio untuk membuat template baru dari Link
                  TikTok, Prompt Teks, dan Upload Aset Kustom Anda sendiri.
                </p>
                <div className="pt-4">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <p className="font-mono-tabular text-4xl font-bold text-foreground">
                      {formatIdr(premium.price_idr)}
                      <span className="font-sans text-sm font-normal text-muted-foreground">
                        {" "}
                        / bulan
                      </span>
                    </p>
                    {premium.original_price_idr > premium.price_idr && (
                      <span className="font-mono-tabular text-base text-muted-foreground line-through">
                        {formatIdr(premium.original_price_idr)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-medium text-accent">
                    {premium.ai_quota}x AI Generate + {premium.render_quota}x
                    Render MP4 60fps setiap bulan · maks{" "}
                    {premium.max_duration_sec}s
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-2">
                {[
                  "Semua fitur Web Studio Editor & pembelian Store",
                  "Akses eksklusif AI Studio (/create): Link TikTok, Prompt, & Hybrid",
                  "Upload Aset Kustom (Frame HP PNG, Subjek, Stiker, Logo, Audio)",
                  "Tahap Storyboard Preview sebelum Blueprint JSON dikonversi",
                  `${premium.ai_quota}x kuota AI Generate & ${premium.render_quota}x kuota Render MP4 60fps/bulan`,
                  "Proteksi auto-refund penuh untuk AI Generate maupun Render MP4",
                ].map((text) => (
                  <div key={text} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <span>{text}</span>
                  </div>
                ))}
              </CardContent>
            </div>

            <div className="p-6 pt-4">
              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={!premium.is_active}
                onClick={() =>
                  openOrRedirectLogin({
                    kind: "premium",
                    priceIdr: premium.price_idr,
                  })
                }
              >
                {!premium.is_active
                  ? "Paket Premium Sedang Ditutup Sementara"
                  : user?.plan === "PREMIUM"
                    ? "Perpanjang Premium (+30 Hari)"
                    : "Upgrade ke Premium Sekarang"}
                {premium.is_active && <ArrowRight className="h-4 w-4" />}
              </Button>
            </div>
          </Card>
        </div>

        {/* Top-Up Render Banner */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-xl border border-border bg-surface p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">
                Butuh Kuota Render Tambahan?
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Baik pengguna Satuan maupun Premium dapat melakukan Top-Up paket
                kuota render kapan saja. Kuota top-up tidak hangus di akhir
                bulan.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            onClick={() =>
              openOrRedirectLogin({
                kind: "quota",
                packId: starterPack.pack_id,
                label: starterPack.label,
                renders: starterPack.renders,
                priceIdr: starterPack.amount_idr,
              })
            }
          >
            <Zap className="h-4 w-4 text-accent" />
            Top-Up +{starterPack.renders} Render ·{" "}
            {formatIdr(starterPack.amount_idr)}
          </Button>
        </div>

        {/* Comparison Table */}
        <div className="mt-16">
          <h2 className="font-display mb-6 text-center text-2xl font-bold">
            Perbandingan Lengkap Fitur
          </h2>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="px-6 py-4 font-display font-semibold">
                    Fitur
                  </th>
                  <th className="px-6 py-4 font-display font-semibold">
                    Beli Satuan (FREE)
                  </th>
                  <th className="px-6 py-4 font-display font-semibold text-accent">
                    Premium Bulanan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {comparisonRows.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-6 py-4 font-medium text-foreground">
                      {row.feature}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {typeof row.satuan === "boolean" ? (
                        row.satuan ? (
                          <Check className="h-4 w-4 text-secondary" />
                        ) : (
                          <Minus className="h-4 w-4 text-muted-foreground/50" />
                        )
                      ) : (
                        row.satuan
                      )}
                    </td>
                    <td className="px-6 py-4 font-medium text-foreground">
                      {typeof row.premium === "boolean" ? (
                        row.premium ? (
                          <Check className="h-4 w-4 text-accent" />
                        ) : (
                          <Minus className="h-4 w-4 text-muted-foreground/50" />
                        )
                      ) : (
                        row.premium
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Auto-Refund Guarantee */}
        <div className="mt-10 flex items-center gap-3 rounded-xl border border-border bg-muted/60 px-6 py-4 text-sm text-muted-foreground">
          <ShieldCheck className="h-5 w-5 shrink-0 text-secondary" />
          <span>
            <strong className="text-foreground">Proteksi Kuota Otomatis:</strong>{" "}
            Jika job render MP4 atau AI Generate berhenti dengan status{" "}
            <code className="font-mono text-xs">FAILED</code>, sistem otomatis
            mengembalikan kuota Anda. File MP4 tersimpan aman selama{" "}
            {retentionHours} jam.
          </span>
        </div>
      </main>

      <CheckoutModal
        open={checkoutTarget !== null}
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
      />

      <PublicFooter />
    </div>
  );
}
