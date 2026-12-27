"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Crown,
  Layers,
  Minus,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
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

const COMPARISON_ROWS: {
  feature: string;
  satuan: string | boolean;
  premium: string | boolean;
}[] = [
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
    satuan: "5x Render per template dibeli",
    premium: "50x Render MP4 / bulan",
  },
  {
    feature: "Top-Up Kuota Render Tambahan",
    satuan: true,
    premium: true,
  },
  {
    feature: "AI Template Studio (/create) dari Link TikTok",
    satuan: false,
    premium: "30x AI Generate / bulan",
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
];

export default function PricingPage() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );

  const openOrRedirectLogin = (target: CheckoutTarget) => {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent("/pricing")}`);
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
                    Sekali bayar · Akses permanen + Bonus 5x Render MP4
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-2">
                {[
                  "Miliki template secara permanen di Dashboard Anda",
                  "Langsung dapat bonus 5x kuota Render MP4 60fps",
                  "Edit foto, teks, lirik, potongan kode, warna & audio di browser",
                  "Bisa Top-Up kuota render tambahan mulai Rp 15.000 (10x render)",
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
                  <Badge variant="default" className="gap-1">
                    <Crown className="h-3 w-3" />
                    REKOMENDASI KREATOR &amp; TIM
                  </Badge>
                  <Sparkles className="h-5 w-5 text-accent" />
                </div>
                <CardTitle className="pt-4 text-2xl">
                  Paket Premium Bulanan
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Buka AI Template Studio untuk membuat template baru dari Link
                  TikTok, Prompt Teks, dan Upload Aset Kustom Anda sendiri.
                </p>
                <div className="pt-4">
                  <p className="font-mono-tabular text-4xl font-bold text-foreground">
                    Rp 149.000
                    <span className="font-sans text-sm font-normal text-muted-foreground">
                      {" "}
                      / bulan
                    </span>
                  </p>
                  <p className="mt-1 text-xs font-medium text-accent">
                    30x AI Generate + 50x Render MP4 60fps setiap bulan
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-2">
                {[
                  "Semua fitur Web Studio Editor & pembelian Store",
                  "Akses eksklusif AI Studio (/create): Link TikTok, Prompt, & Hybrid",
                  "Upload Aset Kustom (Frame HP PNG, Subjek, Stiker, Logo, Audio)",
                  "Tahap Storyboard Preview sebelum Blueprint JSON dikonversi",
                  "30x kuota AI Generate & 50x kuota Render MP4 60fps/bulan",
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
                onClick={() =>
                  openOrRedirectLogin({ kind: "premium", priceIdr: 149_000 })
                }
              >
                <Crown className="h-4 w-4" />
                {user?.plan === "PREMIUM"
                  ? "Perpanjang Premium (+30 Hari)"
                  : "Upgrade ke Premium Sekarang"}
                <ArrowRight className="h-4 w-4" />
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
                packId: "render_10",
                label: "Starter +10 Render",
                renders: 10,
                priceIdr: 15_000,
              })
            }
          >
            <Zap className="h-4 w-4 text-accent" />
            Top-Up +10 Render · Rp 15.000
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
                {COMPARISON_ROWS.map((row) => (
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
            mengembalikan kuota Anda. File MP4 tersimpan aman selama 48 jam.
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
