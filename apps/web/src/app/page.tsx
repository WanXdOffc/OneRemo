"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, ShieldCheck } from "lucide-react";
import {
  api,
  type PublicPricingResponse,
  type StoreFilterCategory,
  type TemplateSummary,
} from "@/lib/api";
import { formatIdr, matchesStoreFilter } from "@/lib/format";
import { useAuthModal } from "@/components/auth/auth-modal-context";
import {
  CheckoutModal,
  type CheckoutTarget,
} from "@/components/billing/checkout-modal";
import { DynamicHeroThreeCanvas } from "@/components/hero/hero-three-dynamic";
import { LeaderboardSection } from "@/components/home/leaderboard-section";
import { ParallaxMarquee } from "@/components/home/parallax-marquee";
import { StickyTutorialSection } from "@/components/home/sticky-tutorial";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { TemplateCard } from "@/components/layout/template-card";
import { LenisSmoothScroll } from "@/components/motion/lenis-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { Accordion, type AccordionItemData } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

const QUICK_FILTERS: { value: StoreFilterCategory; label: string }[] = [
  { value: "ALL", label: "Semua" },
  { value: "LYRICS", label: "Lyrics" },
  { value: "VELOCITY", label: "Jedag-Jedug" },
  { value: "CODE", label: "VS Code" },
  { value: "SHOWCASE", label: "Showcase" },
];

const FAQ_ITEMS: AccordionItemData[] = [
  {
    id: "faq-1",
    question: "Apakah harus berlangganan bulanan untuk membeli template?",
    answer:
      "Tidak. Pengguna FREE bisa membeli template satuan sekali bayar dengan akses permanen ditambah bonus 5x kuota render MP4 60fps. Langganan Premium hanya diperlukan untuk membuka AI Studio (/create) dengan kuota bulanan lebih besar.",
  },
  {
    id: "faq-2",
    question: "Apakah hasil render MP4 100% identik dengan preview browser?",
    answer:
      "Ya. Preview Studio Editor dan Render Worker sama-sama mengeksekusi Blueprint JSON melalui mesin Remotion 60fps, sehingga kurva spring, beat-sync, dan tipografi tetap presisi frame demi frame.",
  },
  {
    id: "faq-3",
    question: "Bagaimana jika proses render MP4 atau AI Generate gagal?",
    answer:
      "Setiap kegagalan (FAILED) atau pembatalan otomatis mengembalikan 100% kuota Anda secara idempoten. Kuota tidak pernah hangus karena error sistem.",
  },
  {
    id: "faq-4",
    question: "Aset apa saja yang bisa diunggah ke Studio maupun AI Studio?",
    answer:
      "Anda dapat mengunggah foto utama (HERO_PHOTO), frame HP PNG (DEVICE_FRAME), stiker/logo transparan, latar belakang, serta track audio MP3/WAV/M4A.",
  },
];

function ParallaxCatalogCard({
  children,
  index,
}: {
  children: React.ReactNode;
  index: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ["start end", "end start"],
  });

  // Alternating vertical depth lanes for tactile editorial scroll parallax
  const offsetRange = index % 2 === 0 ? [28, -28] : [56, -12];
  const y = useTransform(scrollYProgress, [0, 1], offsetRange);

  return (
    <motion.div ref={cardRef} style={{ y }} className="will-change-transform">
      {children}
    </motion.div>
  );
}

export default function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const { openAuthModal } = useAuthModal();

  const heroRef = useRef<HTMLElement>(null);
  const scrollProgressRef = useRef(0);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  useMotionValueEvent(heroScroll, "change", (v) => {
    scrollProgressRef.current = v;
  });

  const heroTextY = useTransform(heroScroll, [0, 1], [0, -70]);
  const heroTextOpacity = useTransform(heroScroll, [0, 0.85], [1, 0.15]);

  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [pricing, setPricing] = useState<PublicPricingResponse | null>(null);
  const [ownedIds, setOwnedIds] = useState<Set<string>>(new Set());
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [filter, setFilter] = useState<StoreFilterCategory>("ALL");
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );

  const loadOwned = useCallback(async () => {
    if (!isAuthenticated) {
      setOwnedIds(new Set());
      return;
    }
    try {
      const lib = await api.library.list();
      setOwnedIds(new Set(lib.map((item) => item.template.id)));
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    let active = true;
    api.store
      .list({ sort: "popular", limit: 12 })
      .then((data) => {
        if (active) setTemplates(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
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

  const premiumPriceIdr = pricing?.premium_monthly.price_idr ?? 149000;
  const premiumOriginalPriceIdr =
    pricing?.premium_monthly.original_price_idr ?? 0;
  const premiumAiQuota = pricing?.premium_monthly.ai_quota ?? 50;
  const premiumRenderQuota = pricing?.premium_monthly.render_quota ?? 50;
  const bonusRenders = pricing?.single_template_bonus_renders ?? 5;

  useEffect(() => {
    void loadOwned();
  }, [loadOwned]);

  const bestSellers = useMemo(() => {
    return templates
      .filter((t) => matchesStoreFilter(t, filter))
      .sort((a, b) => b.purchase_count - a.purchase_count)
      .slice(0, 4);
  }, [templates, filter]);

  const handleBuyTemplate = (tpl: TemplateSummary) => {
    if (!isAuthenticated) {
      openAuthModal({ tab: "login", nextPath: `/store/${tpl.slug}` });
      return;
    }
    setCheckoutTarget({
      kind: "template",
      templateId: tpl.id,
      templateTitle: tpl.title,
      templateSlug: tpl.slug,
      priceIdr: tpl.price_idr,
    });
  };

  return (
    <LenisSmoothScroll>
      <div className="min-h-screen bg-[#07080A] text-[#F4F5F7]">
        <PublicNavbar />

        <main>
          {/* ===============================================================
              1. THREE.JS 3D INTERACTIVE BRUTALIST HERO (NO VIDEO PLAYER)
             =============================================================== */}
          <section
            ref={heroRef}
            className="relative flex min-h-[calc(100vh-4rem)] flex-col justify-between overflow-hidden bg-[#07080A]"
          >
            {/* Interactive Three.js Spatial Glass Slabs & Grid */}
            <DynamicHeroThreeCanvas scrollProgressRef={scrollProgressRef} />

            {/* Subtle left editorial vignette for ultra-crisp text legibility */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07080A]/92 via-[#07080A]/55 to-transparent"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#07080A] to-transparent"
            />

            {/* Main Asymmetric Typography Layer */}
            <motion.div
              style={{ y: heroTextY, opacity: heroTextOpacity }}
              className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-20 sm:px-6 lg:px-8"
            >
              <div className="max-w-3xl">
                <h1 className="font-brutal text-[clamp(3.1rem,8.4vw,7.4rem)] font-extrabold uppercase leading-[0.91] tracking-[-0.045em] text-[#F4F5F7]">
                  MOTION
                  <br />
                  <span className="text-[#E6FF2A]">ENGINE</span>
                  <br />
                  60FPS.
                </h1>

                <p className="mt-7 max-w-lg text-sm leading-relaxed text-[#A3A8B5] sm:text-base">
                  Studio motion graphics berbasis Remotion untuk TikTok, Reels,
                  dan Shorts. Pilih template terlaris atau generate blueprint
                  baru via AI—edit slot real-time dan ekspor MP4 1080p 60fps.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-3.5">
                  <Link
                    href="#katalog"
                    className="inline-flex h-12 items-center gap-2.5 bg-[#E6FF2A] px-6 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#07080A] transition-colors hover:bg-[#D4F018]"
                  >
                    <span>Jelajahi Katalog</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>

                  <Link
                    href="/create"
                    className="inline-flex h-12 items-center gap-2.5 border border-white/25 bg-[#07080A]/65 px-6 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[#F4F5F7] backdrop-blur-sm transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                  >
                    <span>Buka AI Studio</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Bottom Architectural Telemetry Strip */}
            <div className="relative z-10 border-t border-white/[0.08] bg-[#07080A]/80 backdrop-blur-md">
              <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-white/[0.08] sm:grid-cols-4">
                {[
                  { label: "OUTPUT", value: "1080×1920 · 60FPS" },
                  { label: "SCENE ENGINE", value: "09 MODUL FISIKA" },
                  { label: "EXPORT CODEC", value: "H.264 + AAC MP4" },
                  { label: "PROTEKSI", value: "100% AUTO-REFUND" },
                ].map((metric) => (
                  <div key={metric.label} className="px-4 py-3.5 sm:px-6">
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#5C6270]">
                      {metric.label}
                    </p>
                    <p className="font-mono-tabular mt-1 text-xs font-semibold text-[#F4F5F7]">
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ===============================================================
              2. OPPOSITE-DIRECTION GIANT PARALLAX MARQUEE
             =============================================================== */}
          <ParallaxMarquee />

          {/* ===============================================================
              3. INTERACTIVE STICKY SCROLL TUTORIAL (01 -> 04)
             =============================================================== */}
          <StickyTutorialSection />

          {/* ===============================================================
              4. EDITORIAL SCOREBOARD LEADERBOARD
             =============================================================== */}
          <LeaderboardSection />

          {/* ===============================================================
              5. KATALOG TERLARIS (BEST SELLERS) — BOTTOM SHOWCASE
             =============================================================== */}
          <section
            id="katalog"
            className="border-b border-white/[0.08] bg-[#07080A] py-24 sm:py-32"
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-8 md:flex-row md:items-end">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E6FF2A]">
                    03 // BEST SELLERS
                  </p>
                  <h2 className="font-brutal mt-3 text-3xl font-extrabold uppercase tracking-[-0.04em] text-white sm:text-5xl">
                    Katalog Terlaris.
                  </h2>
                </div>

                <Link
                  href="/store"
                  className="inline-flex h-10 items-center gap-2 border border-white/[0.16] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                >
                  <span>Lihat Semua Katalog</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Quick Category Filter Bar */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {QUICK_FILTERS.map((item) => {
                    const active = filter === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setFilter(item.value)}
                        className={cn(
                          "border px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors",
                          active
                            ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                            : "border-white/[0.1] bg-[#0F1115] text-[#8A909E] hover:border-white/25 hover:text-white"
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                <p className="font-mono text-[11px] text-[#8A909E]">
                  HOVER KARTU 9:16 UNTUK PREVIEW LANGSUNG
                </p>
              </div>

              {/* Parallax 9:16 Best Sellers Grid */}
              <div className="mt-10 grid grid-cols-1 gap-6 pb-8 sm:grid-cols-2 lg:grid-cols-4">
                {loadingCatalog ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-[9/16] animate-pulse border border-white/[0.08] bg-[#0F1115]"
                    />
                  ))
                ) : bestSellers.length === 0 ? (
                  <div className="col-span-full border border-white/[0.08] bg-[#0F1115] py-16 text-center font-mono text-xs text-[#8A909E]">
                    TIDAK ADA TEMPLATE PADA KATEGORI INI.
                  </div>
                ) : (
                  bestSellers.map((tpl, idx) => (
                    <ParallaxCatalogCard key={tpl.id} index={idx}>
                      <TemplateCard
                        template={tpl}
                        rankIndex={idx}
                        isOwned={user?.role === "ADMIN" || ownedIds.has(tpl.id)}
                        onBuyClick={handleBuyTemplate}
                      />
                    </ParallaxCatalogCard>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* ===============================================================
              6. PRICING SPLIT & FAQ
             =============================================================== */}
          <section className="border-b border-white/[0.08] bg-[#0B0D11] py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E6FF2A]">
                    04 // MODEL AKSES
                  </p>
                  <h2 className="font-brutal mt-3 text-3xl font-extrabold uppercase tracking-[-0.04em] text-white sm:text-4xl">
                    Beli Satuan atau Premium.
                  </h2>
                </div>
                <Link
                  href="/pricing"
                  className="font-mono text-xs uppercase tracking-[0.1em] text-[#E6FF2A] hover:underline"
                >
                  Bandingkan Tabel Lengkap →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="flex flex-col justify-between border border-white/[0.08] bg-[#0F1115] p-8">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                      PLAN_01 // PAY AS YOU GO
                    </p>
                    <h3 className="font-display mt-3 text-2xl font-bold text-white">
                      Beli Template Satuan
                    </h3>
                    <p className="font-mono-tabular mt-2 text-3xl font-bold text-white">
                      Mulai Rp 29.000
                    </p>
                    <div className="mt-6 space-y-2.5 border-t border-white/[0.08] pt-6 text-sm text-[#A3A8B5]">
                      {[
                        "Akses permanen ke template di Dashboard",
                        `Bonus ${bonusRenders}x kuota Render MP4 1080p 60fps`,
                        "Edit slot foto, lirik, kode & audio real-time",
                        "Top-up kuota render kapan saja",
                      ].map((line) => (
                        <div key={line} className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 shrink-0 text-[#E6FF2A]" />
                          <span>{line}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Link
                    href="/store"
                    className="mt-8 inline-flex h-11 w-full items-center justify-center border border-white/20 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                  >
                    Buka Katalog Store
                  </Link>
                </div>

                <div className="flex flex-col justify-between border border-[#E6FF2A] bg-[#0F1115] p-8">
                  <div>
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
                      <span className="text-[#E6FF2A]">
                        PLAN_02 // FULL AI STUDIO
                      </span>
                      <span className="bg-[#E6FF2A] px-2 py-0.5 font-bold text-[#07080A]">
                        REKOMENDASI
                      </span>
                    </div>
                    <h3 className="font-display mt-3 text-2xl font-bold text-white">
                      Paket Premium Bulanan
                    </h3>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
                      <p className="font-mono-tabular text-3xl font-bold text-[#E6FF2A]">
                        {formatIdr(premiumPriceIdr)}
                        <span className="font-sans text-xs font-normal text-[#8A909E]">
                          {" "}
                          / 30 hari
                        </span>
                      </p>
                      {premiumOriginalPriceIdr > premiumPriceIdr && (
                        <span className="font-mono-tabular text-sm text-[#8A909E] line-through">
                          {formatIdr(premiumOriginalPriceIdr)}
                        </span>
                      )}
                    </div>
                    <div className="mt-6 space-y-2.5 border-t border-white/[0.08] pt-6 text-sm text-[#D7DAE2]">
                      {[
                        "Akses penuh AI Studio: Link TikTok, Prompt & Hybrid",
                        "Upload aset kustom (Frame HP, Foto, Stiker, Logo, Audio)",
                        `${premiumAiQuota}x AI Generate + ${premiumRenderQuota}x Render MP4 60fps per bulan`,
                        "Storyboard Preview editable sebelum Blueprint dibuat",
                      ].map((line) => (
                        <div key={line} className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 shrink-0 text-[#E6FF2A]" />
                          <span>{line}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Link
                    href="/pricing"
                    className="mt-8 inline-flex h-11 w-full items-center justify-center gap-2 bg-[#E6FF2A] font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#07080A] transition-colors hover:bg-[#D4F018]"
                  >
                    <span>Aktifkan Premium</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3 border border-white/[0.08] bg-[#07080A] px-5 py-3.5 text-xs text-[#8A909E]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#E6FF2A]" />
                <span>
                  <strong className="text-white">Jaminan Kuota:</strong> Setiap
                  render MP4 atau AI Generate yang gagal otomatis mengembalikan
                  kuota ke akun Anda.
                </span>
              </div>
            </div>
          </section>

          {/* FAQ */}
          <section className="bg-[#07080A] py-24">
            <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
              <div className="mb-10">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E6FF2A]">
                  05 // FAQ
                </p>
                <h2 className="font-brutal mt-3 text-3xl font-extrabold uppercase tracking-[-0.04em] text-white">
                  Pertanyaan Teknis.
                </h2>
              </div>
              <Accordion items={FAQ_ITEMS} />
            </div>
          </section>
        </main>

        <CheckoutModal
          open={checkoutTarget !== null}
          target={checkoutTarget}
          onClose={() => setCheckoutTarget(null)}
          onPaid={() => void loadOwned()}
        />

        <PublicFooter />
      </div>
    </LenisSmoothScroll>
  );
}
