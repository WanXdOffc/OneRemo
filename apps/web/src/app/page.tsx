"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Crown,
  Film,
  Layers,
  ShieldCheck,
  Sliders,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import {
  api,
  type TemplateDetail,
  type TemplateSummary,
} from "@/lib/api";
import { formatDurationSeconds, formatIdr } from "@/lib/format";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { TemplateCard } from "@/components/layout/template-card";
import { DynamicRemotionPlayer } from "@/components/remotion/remotion-player-dynamic";
import { Accordion, type AccordionItemData } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const HERO_SLUGS = [
  { slug: "negoro-angin", label: "Negoro Angin" },
  { slug: "jedag-jedug", label: "Jedag Jedug" },
  { slug: "lirik-vscode", label: "Lirik VS Code" },
  { slug: "lirik-video", label: "Lirik Video 1:1" },
];

const STEPS = [
  {
    number: "01",
    title: "Pilih dari Store atau Generate AI",
    description:
      "Mulai instan dari katalog template 60fps siap pakai, atau gunakan AI Studio (Premium) dari Link TikTok, Prompt, dan aset kustom Anda.",
    icon: Wand2,
  },
  {
    number: "02",
    title: "Edit Slot Real-Time di Browser",
    description:
      "Ganti foto, lirik, potongan kode, frame HP, warna tema, dan musik langsung di Web Studio dengan preview @remotion/player 60fps.",
    icon: Sliders,
  },
  {
    number: "03",
    title: "Export MP4 1080p 60fps",
    description:
      "Satu klik untuk merender video tajam siap unggah ke TikTok, Instagram Reels, dan YouTube Shorts. Kuota otomatis kembali jika render gagal.",
    icon: Film,
  },
];

const FAQ_ITEMS: AccordionItemData[] = [
  {
    id: "faq-1",
    question: "Apakah saya harus berlangganan bulanan untuk memakai OneRemo?",
    answer:
      "Tidak wajib. Pengguna FREE tetap bisa membeli template satuan di Store dengan akses permanen ke template tersebut ditambah bonus 5x kuota render MP4. Paket Premium hanya diperlukan jika Anda ingin memakai AI Studio (Link TikTok, Prompt, dan Upload Aset Kustom) dengan kuota bulanan lebih besar.",
  },
  {
    id: "faq-2",
    question: "Apakah preview di browser sama persis dengan hasil export MP4?",
    answer:
      "Ya. Preview di Web Studio maupun proses export MP4 sama-sama dijalankan oleh mesin Remotion 60fps menggunakan Blueprint JSON yang identik, sehingga timing beat, kurva fisika spring, dan tipografi 100% konsisten.",
  },
  {
    id: "faq-3",
    question: "Bagaimana jika proses render MP4 atau AI Generate gagal?",
    answer:
      "OneRemo menerapkan proteksi kuota penuh: jika render MP4 atau AI Generate mengalami kegagalan (FAILED) atau dibatalkan sebelum selesai, kuota Anda secara otomatis dikembalikan utuh.",
  },
  {
    id: "faq-4",
    question: "Aset kustom apa saja yang bisa diunggah ke Studio?",
    answer:
      "Anda dapat mengunggah foto utama (HERO_PHOTO), PNG frame HP (DEVICE_FRAME), stiker/logo transparan (STICKER/LOGO), latar belakang, hingga file audio MP3/WAV/M4A (AUDIO_TRACK).",
  },
  {
    id: "faq-5",
    question: "Berapa lama file MP4 hasil render tersimpan?",
    answer:
      "File MP4 hasil export tersimpan dan siap diunduh selama 48 jam di halaman Dashboard. Proyek editan dan template milik Anda sendiri tetap tersimpan permanen sehingga bisa di-render ulang kapan saja.",
  },
];

export default function HomePage() {
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeSlug, setActiveSlug] = useState<string>(HERO_SLUGS[0].slug);
  const [heroDetail, setHeroDetail] = useState<TemplateDetail | null>(null);
  const [loadingHero, setLoadingHero] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.store
      .list()
      .then((data) => {
        if (mounted) setTemplates(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setLoadingList(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoadingHero(true);
    api.store
      .detail(activeSlug)
      .then((detail) => {
        if (mounted) setHeroDetail(detail);
      })
      .catch(() => {
        if (mounted) setHeroDetail(null);
      })
      .finally(() => {
        if (mounted) setLoadingHero(false);
      });
    return () => {
      mounted = false;
    };
  }, [activeSlug]);

  const isSquareHero = heroDetail
    ? heroDetail.blueprint_json.meta.width ===
      heroDetail.blueprint_json.meta.height
    : false;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <main>
        {/* HERO SECTION */}
        <section className="relative overflow-hidden border-b border-border">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #E6E4DD 1px, transparent 1px), linear-gradient(to bottom, #E6E4DD 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />

          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-20">
            {/* Hero Copy */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground shadow-sm">
                <span className="h-2 w-2 rounded-full bg-accent" />
                <span>Editorial Motion Engine · 60fps Remotion</span>
                <span className="font-mono-tabular text-muted-foreground">
                  9:16 &amp; 1:1
                </span>
              </div>

              <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-[56px]">
                Bikin Video Motion{" "}
                <span className="text-accent">60fps Viral</span> Langsung di
                Browser.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Marketplace template motion graphics profesional &amp; AI Studio
                untuk TikTok, Reels, dan Shorts. Ganti foto, lirik, potongan
                kode VS Code, dan musik secara real-time—lalu ekspor MP4 tajam
                tanpa After Effects.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link href="/store">
                    Jelajahi Template Store
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/pricing">Lihat Paket &amp; Harga</Link>
                </Button>
              </div>

              {/* Interactive Live Showcase Selector */}
              <div className="pt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Coba Live Preview Interaktif
                </p>
                <div className="flex flex-wrap gap-2">
                  {HERO_SLUGS.map((item) => {
                    const active = activeSlug === item.slug;
                    return (
                      <button
                        key={item.slug}
                        type="button"
                        onClick={() => setActiveSlug(item.slug)}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                          active
                            ? "border-[#141413] bg-[#141413] text-[#F8F7F4] shadow-sm"
                            : "border-border bg-surface text-muted-foreground hover:border-[#CFCBC2] hover:text-foreground"
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Technical Trust Strip */}
              <div className="grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-6">
                <div>
                  <p className="font-mono-tabular text-xl font-bold text-foreground">
                    60 FPS
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Fisika spring &amp; beat-sync
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-xl font-bold text-foreground">
                    9 Modul
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Lyrics, JJ, VS Code 3D
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-xl font-bold text-foreground">
                    100%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Auto-refund jika gagal
                  </p>
                </div>
              </div>
            </div>

            {/* Hero Interactive Player Stage */}
            <div className="flex flex-col items-center lg:col-span-5">
              <div className="w-full max-w-[330px] rounded-2xl border border-border bg-surface p-3 shadow-xl">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="truncate text-xs font-semibold text-foreground">
                      {heroDetail?.title.split("—")[0].trim() || "Live Player"}
                    </span>
                  </div>
                  <span className="font-mono-tabular rounded bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {heroDetail
                      ? `${heroDetail.blueprint_json.meta.width}×${heroDetail.blueprint_json.meta.height} · ${formatDurationSeconds(
                          heroDetail.blueprint_json.meta.durationInFrames,
                          heroDetail.blueprint_json.meta.fps
                        )}`
                      : "60FPS"}
                  </span>
                </div>

                <div className="relative flex aspect-[9/16] w-full items-center justify-center overflow-hidden rounded-xl bg-[#0D0E11]">
                  {loadingHero || !heroDetail ? (
                    <div className="flex flex-col items-center justify-center text-xs text-[#9499A6]">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#262932] border-t-[#FF4D2D]" />
                      <span className="mt-2 font-mono text-[11px]">
                        Menyiapkan blueprint...
                      </span>
                    </div>
                  ) : (
                    <DynamicRemotionPlayer
                      key={heroDetail.slug}
                      blueprint={heroDetail.blueprint_json}
                      autoPlay
                      loop
                      initiallyMuted
                      showMinimalOverlay
                      className={cn("w-full", isSquareHero && "px-1")}
                      stageClassName="w-full rounded-lg"
                    />
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between px-1">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Harga Satuan
                    </p>
                    <p className="font-mono-tabular text-sm font-bold text-foreground">
                      {heroDetail ? formatIdr(heroDetail.price_idr) : "—"}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="default">
                    <Link href={`/store/${activeSlug}`}>
                      Detail &amp; Edit
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 LANGKAH CARA KERJA */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <Badge variant="muted" className="mb-3">
              CARA KERJA
            </Badge>
            <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
              Dari Template ke Video MP4 60fps dalam 3 Langkah.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Dirancang untuk kreator konten, editor sosial media, hingga
              developer yang ingin hasil motion graphics rapi tanpa membuka
              software berat.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.number} className="relative overflow-hidden">
                  <CardHeader>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-mono-tabular text-xs font-bold text-accent">
                        STEP {step.number}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-foreground">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <CardTitle>{step.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* KATALOG UNGGULAN */}
        <section className="border-y border-border bg-surface py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <Badge variant="secondary" className="mb-3">
                  KATALOG UNGGULAN
                </Badge>
                <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
                  Template Siap Pakai 60fps
                </h2>
                <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                  Arahkan kursor pada kartu 9:16 untuk melihat preview langsung
                  dari engine Remotion. Setiap pembelian satuan sudah termasuk
                  bonus 5x render MP4.
                </p>
              </div>
              <Button asChild variant="outline">
                <Link href="/store">
                  Lihat Semua di Store
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {loadingList
                ? Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="space-y-3">
                      <Skeleton className="aspect-[9/16] w-full rounded-xl" />
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  ))
                : templates.slice(0, 4).map((tpl) => (
                    <TemplateCard key={tpl.id} template={tpl} />
                  ))}
            </div>
          </div>
        </section>

        {/* PERBANDINGAN SATUAN VS PREMIUM */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="muted" className="mb-3">
              FLEKSIBEL &amp; TRANSPARAN
            </Badge>
            <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
              Beli Satuan atau Buka AI Studio Premium
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Pilih model yang paling cocok untuk workflow Anda—bayar sekali per
              template atau berlangganan bulanan untuk generasi AI tanpa batas
              kreativitas.
            </p>
          </div>

          <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-6 md:grid-cols-2">
            {/* Satuan */}
            <Card className="flex flex-col justify-between p-2">
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">FREE / BAYAR PER TEMPLATE</Badge>
                    <Layers className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <CardTitle className="pt-3 text-2xl">
                    Beli Template Satuan
                  </CardTitle>
                  <p className="font-mono-tabular pt-1 text-2xl font-bold text-foreground">
                    Mulai Rp 29.000
                    <span className="font-sans text-xs font-normal text-muted-foreground">
                      {" "}
                      / template (sekali bayar)
                    </span>
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Akses permanen ke template yang dibeli di Dashboard",
                    "Bonus 5x kuota Render MP4 1080p 60fps per pembelian",
                    "Web Studio Editor lengkap (foto, lirik, kode, warna, audio)",
                    "Top-up kuota render kapan saja tanpa langganan bulanan",
                    "Proteksi auto-refund kuota jika proses render gagal",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                      <span className="text-foreground/90">{item}</span>
                    </div>
                  ))}
                </CardContent>
              </div>
              <div className="p-6 pt-2">
                <Button asChild variant="outline" className="w-full" size="lg">
                  <Link href="/store">Pilih Template di Store</Link>
                </Button>
              </div>
            </Card>

            {/* Premium */}
            <Card className="relative flex flex-col justify-between border-2 border-accent p-2 shadow-lg">
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant="default" className="gap-1">
                      <Crown className="h-3 w-3" />
                      PALING POPULER
                    </Badge>
                    <Sparkles className="h-5 w-5 text-accent" />
                  </div>
                  <CardTitle className="pt-3 text-2xl">
                    Paket Premium Bulanan
                  </CardTitle>
                  <p className="font-mono-tabular pt-1 text-2xl font-bold text-foreground">
                    Rp 149.000
                    <span className="font-sans text-xs font-normal text-muted-foreground">
                      {" "}
                      / bulan
                    </span>
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Akses penuh AI Template Studio (/create)",
                    "Generate template dari Link TikTok, Prompt, atau Hybrid",
                    "Upload Aset Kustom (Frame HP PNG, Foto, Stiker, Logo, Audio)",
                    "30x kuota AI Generate + 50x kuota Render MP4 60fps / bulan",
                    "Storyboard preview sebelum Blueprint JSON dibuat",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <span className="text-foreground/90">{item}</span>
                    </div>
                  ))}
                </CardContent>
              </div>
              <div className="p-6 pt-2">
                <Button asChild className="w-full" size="lg">
                  <Link href="/pricing">
                    Bandingkan Detail Paket
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </Card>
          </div>

          <div className="mx-auto mt-8 flex max-w-5xl flex-col items-center justify-between gap-4 rounded-xl border border-border bg-surface px-6 py-4 sm:flex-row">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-secondary" />
              <p className="text-sm text-muted-foreground">
                <strong className="text-foreground">
                  Jaminan Proteksi Kuota:
                </strong>{" "}
                Render MP4 atau AI Generate yang gagal tidak pernah memotong
                kuota Anda.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Upload className="h-4 w-4 text-accent" />
              <span>Mendukung aset PNG, JPG, MP3, WAV</span>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-border bg-surface/60 py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <Badge variant="muted" className="mb-3">
                FAQ
              </Badge>
              <h2 className="font-display text-3xl font-bold text-foreground">
                Pertanyaan yang Sering Diajukan
              </h2>
            </div>

            <Accordion items={FAQ_ITEMS} />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
