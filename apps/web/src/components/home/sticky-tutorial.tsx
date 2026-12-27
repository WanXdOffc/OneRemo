"use client";

import React, { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  Check,
  Download,
  Film,
  Grid,
  Play,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TutorialStep {
  num: string;
  tag: string;
  title: string;
  description: string;
  metric: string;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    num: "01",
    tag: "STORE / AI STUDIO",
    title: "Pilih Template di Katalog & Checkout Cepat",
    description:
      "Pilih template 60fps terlaris di Katalog lalu bayar sekali via QRIS (+ bonus 5x kuota render MP4). Pengguna Premium juga bisa generate blueprint baru dari Link TikTok atau Prompt di AI Studio.",
    metric: "AKSES PERMANEN + 5 RND",
  },
  {
    num: "02",
    tag: "SLOT INSPECTOR",
    title: "Masuk Studio Editor & Ganti Foto, Teks, Lirik, atau Audio",
    description:
      "Form editor dinamis otomatis membaca setiap editableSlots pada template. Unggah foto utama, frame HP PNG, stiker, edit lirik atau potongan kode VS Code, dan ganti lagu secara instan.",
    metric: "ZERO AFTER EFFECTS",
  },
  {
    num: "03",
    tag: "LIVE TIMELINE",
    title: "Atur Timing & Preview 60fps Real-Time di Timeline",
    description:
      "Scrub per frame dengan timecode presisi MM:SS:FF, lompat antar babak scene, dan validasi kurva spring serta sinkronisasi beat langsung di browser sebelum merender.",
    metric: "1080×1920 // CFR 60.00",
  },
  {
    num: "04",
    tag: "RENDER WORKER",
    title: "Klik Export MP4 1080p 60fps & Download",
    description:
      "Worker BullMQ merender video H.264 + AAC dengan progress bar real-time per 2 detik. Jika render gagal karena gangguan teknis, kuota Anda otomatis dikembalikan 100%.",
    metric: "AUTO-REFUND PROTECTED",
  },
];

function TutorialStageMockup({ stepIndex }: { stepIndex: number }) {
  return (
    <div className="overflow-hidden border border-white/[0.1] bg-[#0F1115]">
      {/* Window Chrome Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#0B0D11] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 bg-[#E6FF2A]" />
          STAGE // STEP_{TUTORIAL_STEPS[stepIndex].num}
        </span>
        <span className="text-[#F4F5F7]">
          {TUTORIAL_STEPS[stepIndex].tag}
        </span>
      </div>

      {/* Animated Step Visual */}
      <div className="relative min-h-[340px] p-6 sm:min-h-[380px]">
        <AnimatePresence mode="wait">
          {stepIndex === 0 && (
            <motion.div
              key="step-0"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.28 }}
              className="space-y-4"
            >
              <div className="grid grid-cols-3 gap-3">
                {[
                  { name: "Jedag Jedug", price: "Rp 35.000", sold: "248" },
                  { name: "Negoro Angin", price: "Rp 49.000", sold: "194", active: true },
                  { name: "Lirik VS Code", price: "Rp 59.000", sold: "167" },
                ].map((item) => (
                  <div
                    key={item.name}
                    className={cn(
                      "border p-3",
                      item.active
                        ? "border-[#E6FF2A] bg-[#E6FF2A]/[0.06]"
                        : "border-white/[0.08] bg-[#07080A]"
                    )}
                  >
                    <div className="mb-2 aspect-[9/12] border border-white/[0.06] bg-[#14171E] p-2">
                      <div className="font-mono text-[9px] text-[#8A909E]">
                        9:16 · 60FPS
                      </div>
                    </div>
                    <p className="truncate font-display text-xs font-bold text-white">
                      {item.name}
                    </p>
                    <p className="font-mono-tabular mt-1 text-[10px] text-[#E6FF2A]">
                      {item.price}
                    </p>
                    <p className="font-mono-tabular text-[9px] text-[#8A909E]">
                      {item.sold} terjual
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border border-white/[0.08] bg-[#07080A] px-4 py-3">
                <div>
                  <p className="font-mono text-[10px] text-[#8A909E]">
                    CHECKOUT INSTAN // QRIS
                  </p>
                  <p className="text-xs font-semibold text-white">
                    Negoro Angin + Bonus 5x Render MP4
                  </p>
                </div>
                <span className="bg-[#E6FF2A] px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-[#07080A]">
                  PAID · +5 RND
                </span>
              </div>
            </motion.div>
          )}

          {stepIndex === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.28 }}
              className="grid grid-cols-1 gap-4 sm:grid-cols-12"
            >
              <div className="space-y-3 border border-white/[0.08] bg-[#07080A] p-4 sm:col-span-7">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 font-mono text-[10px] text-[#8A909E]">
                  <span className="inline-flex items-center gap-1.5 text-[#E6FF2A]">
                    <Sliders className="h-3 w-3" />
                    EDITABLE_SLOTS
                  </span>
                  <span>LIVE BINDING</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="border border-white/[0.08] bg-[#0F1115] p-2.5">
                    <span className="font-mono text-[9px] uppercase text-[#8A909E]">
                      photoSlot: hero_photo
                    </span>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-white">
                        portrait_user_01.png
                      </span>
                      <span className="border border-[#E6FF2A]/50 px-1.5 py-0.5 font-mono text-[9px] text-[#E6FF2A]">
                        UPLOADED
                      </span>
                    </div>
                  </div>

                  <div className="border border-white/[0.08] bg-[#0F1115] p-2.5">
                    <span className="font-mono text-[9px] uppercase text-[#8A909E]">
                      textSlot: code_snippet
                    </span>
                    <p className="mt-1 font-mono text-[11px] text-[#D7DAE2]">
                      fn december() -&gt; Pain {"{"} ... {"}"}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="border border-white/[0.08] bg-[#0F1115] p-2">
                      <span className="font-mono text-[9px] text-[#8A909E]">
                        ACCENT
                      </span>
                      <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px]">
                        <span className="h-3 w-3 bg-[#E6FF2A]" />
                        #E6FF2A
                      </div>
                    </div>
                    <div className="border border-white/[0.08] bg-[#0F1115] p-2">
                      <span className="font-mono text-[9px] text-[#8A909E]">
                        AUDIO_TRACK
                      </span>
                      <p className="mt-1 truncate font-mono text-[10px] text-white">
                        master_128bpm.mp3
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center border border-white/[0.08] bg-[#07080A] p-4 sm:col-span-5">
                <div className="flex aspect-[9/16] w-32 flex-col justify-between border border-[#E6FF2A]/60 bg-[#0F1115] p-2.5">
                  <div className="font-mono text-[8px] text-[#E6FF2A]">
                    SYNCED
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 w-3/4 bg-white/80" />
                    <div className="h-1.5 w-1/2 bg-[#E6FF2A]" />
                  </div>
                  <div className="font-mono text-[8px] text-[#8A909E]">
                    1080×1920
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {stepIndex === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.28 }}
              className="space-y-5"
            >
              <div className="flex items-center justify-between border border-white/[0.08] bg-[#07080A] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center bg-[#E6FF2A] text-[#07080A]">
                    <Play className="h-4 w-4 translate-x-[1px] fill-current" />
                  </div>
                  <div>
                    <p className="font-mono-tabular text-lg font-bold text-white">
                      00:08:24
                      <span className="ml-2 text-xs font-normal text-[#8A909E]">
                        / 00:24:48
                      </span>
                    </p>
                    <p className="font-mono text-[10px] text-[#8A909E]">
                      FRAME 504 · SCENE 03 SYNCED_LYRICS_VIEW
                    </p>
                  </div>
                </div>
                <span className="border border-white/[0.12] px-2.5 py-1 font-mono text-[10px] text-[#E6FF2A]">
                  60.00 FPS
                </span>
              </div>

              {/* Scene Segmented Timeline Bar */}
              <div className="space-y-2 border border-white/[0.08] bg-[#07080A] p-4">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#8A909E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Grid className="h-3 w-3" />
                    TIMELINE_TRACKS
                  </span>
                  <span>BEAT_SYNC: 128 BPM</span>
                </div>

                <div className="grid grid-cols-6 gap-1 pt-1">
                  {[
                    "01 INTRO",
                    "02 STAGE",
                    "03 LYRICS",
                    "04 VINYL",
                    "05 RIBBON",
                    "06 OUTRO",
                  ].map((label, i) => (
                    <div
                      key={label}
                      className={cn(
                        "border px-2 py-3 font-mono text-[9px] font-semibold",
                        i === 2
                          ? "border-[#E6FF2A] bg-[#E6FF2A]/15 text-[#E6FF2A]"
                          : "border-white/[0.08] bg-[#0F1115] text-[#8A909E]"
                      )}
                    >
                      {label}
                    </div>
                  ))}
                </div>

                {/* Beat ticks */}
                <div className="flex items-end gap-1 pt-2">
                  {Array.from({ length: 32 }).map((_, i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex-1",
                        i % 4 === 0
                          ? "h-4 bg-[#E6FF2A]/75"
                          : "h-2 bg-white/[0.14]"
                      )}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {stepIndex === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.28 }}
              className="space-y-4"
            >
              <div className="border border-white/[0.08] bg-[#07080A] p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Film className="h-4 w-4 text-[#E6FF2A]" />
                    <span className="font-mono text-xs font-semibold text-white">
                      RENDER_JOB // H.264 MP4
                    </span>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-[#E6FF2A]">
                    100%
                  </span>
                </div>

                <div className="mt-3 h-2 w-full bg-[#161921]">
                  <motion.div
                    initial={{ width: "20%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full bg-[#E6FF2A]"
                  />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-[10px]">
                  <div className="border border-white/[0.08] bg-[#0F1115] p-2.5">
                    <span className="text-[#8A909E]">CODEC</span>
                    <p className="mt-0.5 text-white">H.264 / AAC</p>
                  </div>
                  <div className="border border-white/[0.08] bg-[#0F1115] p-2.5">
                    <span className="text-[#8A909E]">OUTPUT</span>
                    <p className="mt-0.5 text-white">1080×1920</p>
                  </div>
                  <div className="border border-white/[0.08] bg-[#0F1115] p-2.5">
                    <span className="text-[#8A909E]">STATUS</span>
                    <p className="mt-0.5 text-emerald-400">DONE</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between bg-[#E6FF2A] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-[#07080A]">
                  <span className="inline-flex items-center gap-2">
                    <Download className="h-4 w-4" />
                    Download MP4 (60fps)
                  </span>
                  <span className="font-mono text-[10px]">4.45 MB</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 border border-white/[0.08] bg-[#07080A] px-4 py-3 text-xs text-[#8A909E]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#E6FF2A]" />
                <span>
                  Proteksi kuota aktif: jika job gagal, 1 kuota render langsung
                  dikembalikan otomatis.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Metric Strip */}
      <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#0B0D11] px-4 py-2.5 font-mono text-[10px] text-[#8A909E]">
        <span>{TUTORIAL_STEPS[stepIndex].metric}</span>
        <span>0{stepIndex + 1} / 04</span>
      </div>
    </div>
  );
}

export function StickyTutorialSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start center", "end center"],
  });

  const lineHeight = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const idx = Math.min(
      TUTORIAL_STEPS.length - 1,
      Math.max(0, Math.floor(latest * TUTORIAL_STEPS.length))
    );
    setActiveStep(idx);
  });

  return (
    <section
      id="tutorial"
      ref={sectionRef}
      className="relative border-b border-white/[0.08] bg-[#07080A] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Section Header */}
        <div className="mb-14 flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-8 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E6FF2A]">
              01 // WORKFLOW TUTORIAL
            </p>
            <h2 className="font-brutal mt-3 text-3xl font-extrabold uppercase tracking-[-0.04em] text-white sm:text-5xl">
              Dari Beli Sampai Export MP4.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#8A909E]">
            Empat tahap terstruktur tanpa instalasi software berat. Scroll atau
            klik langkah di kiri untuk melihat simulasi antarmuka Studio.
          </p>
        </div>

        {/* Split Sticky Grid */}
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Vertical Progress Line + Steps */}
          <div className="relative pl-8 lg:col-span-5">
            {/* Base vertical hairline */}
            <div className="absolute bottom-2 left-2.5 top-2 w-[1px] bg-white/[0.1]" />
            {/* Animated scroll progress fill */}
            <motion.div
              style={{ height: lineHeight }}
              className="absolute left-2.5 top-2 w-[2px] -translate-x-[0.5px] bg-[#E6FF2A]"
            />

            <div className="space-y-6">
              {TUTORIAL_STEPS.map((step, idx) => {
                const isActive = activeStep === idx;
                const isPast = activeStep > idx;

                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={cn(
                      "group relative block w-full border p-5 text-left transition-all",
                      isActive
                        ? "border-[#E6FF2A]/70 bg-[#0F1115]"
                        : "border-white/[0.08] bg-[#07080A] hover:border-white/20"
                    )}
                  >
                    {/* Node dot on rail */}
                    <span
                      className={cn(
                        "absolute -left-[27px] top-6 flex h-4 w-4 items-center justify-center border text-[9px]",
                        isActive
                          ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                          : isPast
                            ? "border-[#E6FF2A] bg-[#07080A] text-[#E6FF2A]"
                            : "border-white/25 bg-[#07080A] text-[#8A909E]"
                      )}
                    >
                      {isPast ? <Check className="h-2.5 w-2.5" /> : null}
                    </span>

                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
                      <span
                        className={
                          isActive ? "text-[#E6FF2A]" : "text-[#8A909E]"
                        }
                      >
                        STEP {step.num} // {step.tag}
                      </span>
                    </div>

                    <h3 className="font-display mt-2 text-lg font-bold text-white">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#8A909E]">
                      {step.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Sticky Live Interactive Stage Mockup */}
          <div className="lg:sticky lg:top-24 lg:col-span-7">
            <TutorialStageMockup stepIndex={activeStep} />
          </div>
        </div>
      </div>
    </section>
  );
}
