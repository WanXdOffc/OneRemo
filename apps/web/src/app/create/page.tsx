"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Database,
  FileAudio,
  Film,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Plus,
  ShieldCheck,
  Terminal,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import {
  api,
  type AIHealthResponse,
  type AIJobMode,
  type AIJobResponse,
  type AIJobStatus,
  type AssetRole,
  type StoryboardDraft,
  type StoryboardSceneDraft,
  type UserAsset,
} from "@/lib/api";
import { formatRelativeDate } from "@/lib/format";
import {
  CheckoutModal,
  type CheckoutTarget,
} from "@/components/billing/checkout-modal";
import { RecipeMemoryDrawer } from "@/components/create/recipe-memory-drawer";
import { AuthGuard } from "@/components/layout/auth-guard";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ASSET_ROLE_OPTIONS: { value: AssetRole; label: string }[] = [
  { value: "HERO_PHOTO", label: "Foto Utama" },
  { value: "DEVICE_FRAME", label: "Gambar HP / Frame" },
  { value: "STICKER", label: "Stiker / Objek" },
  { value: "LOGO", label: "Logo / Watermark" },
  { value: "BACKGROUND", label: "Latar Belakang" },
  { value: "AUDIO_TRACK", label: "Audio / Lagu" },
];

const SCENE_MODULE_OPTIONS: StoryboardSceneDraft["module"][] = [
  "CODE_EDITOR_WINDOW",
  "SYNCED_LYRICS_VIEW",
  "KINETIC_TYPO_SOLO",
  "PHOTO_VELOCITY_CUT",
  "DEVICE_CAMERA_INTRO",
  "PHONE_MOCKUP_STAGE",
  "VINYL_TURNTABLE",
  "RIBBON_PATH_TYPOGRAPHY",
  "MUSIC_PLAYER_OUTRO",
];

const PROMPT_PRESETS = [
  {
    label: "VS Code + Lirik",
    prompt:
      "Video coding VS Code 3D makro tema dracula dengan kode Rust/TypeScript emosional dan transisi ke lirik tersinkronisasi bergaya editorial 9:16 60fps",
  },
  {
    label: "Jedag-Jedug 3 Foto",
    prompt:
      "Video Jedag-Jedug TikTok 9:16 60fps build-up caption gelap 2 baris, beat drop ayunan CapCut smooth dengan 3 foto bergantian dan outro white flash",
  },
  {
    label: "Editorial HP + Vinyl",
    prompt:
      "Video lirik lagu 9:16 60fps dibuka lensa kamera HP, masuk mockup layar foto dengan Dynamic Island, lirik plum, piringan vinyl berputar, dan music player outro",
  },
];

type PipelineStageId =
  | "QUEUED"
  | "SCRAPING"
  | "ANALYZING"
  | "PASS1_VISION"
  | "PASS2_SYNTHESIS"
  | "PASS3_POLISH";

const PIPELINE_STEPS: {
  id: PipelineStageId;
  code: string;
  label: string;
  desc: string;
}[] = [
  {
    id: "QUEUED",
    code: "01",
    label: "Queued",
    desc: "Masuk antrean ARQ Redis",
  },
  {
    id: "SCRAPING",
    code: "02",
    label: "Scraping & Keyframes",
    desc: "Unduh video referensi, ekstrak audio permanen & keyframe 540px",
  },
  {
    id: "ANALYZING",
    code: "03",
    label: "Audio & Beat Analysis",
    desc: "Ekstrak BPM, sub-bass dropFrame, beatFrames 60fps & scene cuts",
  },
  {
    id: "PASS1_VISION",
    code: "04",
    label: "Pass 1 · Vision Deconstruction",
    desc: "Bedah motion grammar, pacing, cutout, lirik verbatim & pilih skill",
  },
  {
    id: "PASS2_SYNTHESIS",
    code: "05",
    label: "Pass 2 · Skill Composer + Blueprint Synthesis",
    desc: "Rakit Core(3) + Dynamic Skills + adaptasi resep pgvector",
  },
  {
    id: "PASS3_POLISH",
    code: "06",
    label: "Pass 3 · Visual QA & Self-Polish",
    desc: "Render still 540px, inspeksi visual side-by-side & auto-polish",
  },
];

interface AttachedAssetItem {
  asset: UserAsset;
  role: AssetRole;
  file?: File;
}

function guessInitialRole(file: File): AssetRole {
  if (file.type.startsWith("audio/")) return "AUDIO_TRACK";
  const lower = file.name.toLowerCase();
  if (lower.includes("phone") || lower.includes("iphone") || lower.includes("hp") || lower.includes("frame")) {
    return "DEVICE_FRAME";
  }
  if (lower.includes("logo") || lower.includes("watermark")) return "LOGO";
  if (lower.includes("sticker") || lower.includes("stiker") || lower.includes("icon")) {
    return "STICKER";
  }
  return "HERO_PHOTO";
}

function getActiveStageIndex(job: AIJobResponse): number {
  switch (job.status) {
    case "QUEUED":
      return 0;
    case "SCRAPING":
      return 1;
    case "ANALYZING":
      return 2;
    case "GENERATING": {
      if (job.mode === "PROMPT") return 4;
      const detail = (job.progress_detail || "").toLowerCase();
      if (
        detail.startsWith("pass 2") ||
        detail.startsWith("memory recall") ||
        (job.active_skills?.length ?? 0) > 0
      ) {
        return 4;
      }
      return 3;
    }
    case "POLISHING":
      return 5;
    case "DONE":
      return 6;
    case "FAILED":
    case "CANCELLED":
      return -1;
  }
}

function formatTimerMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function isTerminalAIStatus(status: AIJobStatus): boolean {
  return status === "DONE" || status === "FAILED" || status === "CANCELLED";
}

function FreePaywallView({ onUpgraded }: { onUpgraded: () => void }) {
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl border border-[#262932] bg-[#0D0E11] p-8 text-[#F4F5F7] shadow-2xl sm:p-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge variant="default" className="px-3 py-1">
              FITUR EKSKLUSIF PREMIUM
            </Badge>
            <span className="font-mono text-xs text-[#9499A6]">
              AI TEMPLATE STUDIO · 60FPS
            </span>
          </div>

          <h1 className="font-display mt-5 text-3xl font-bold leading-tight sm:text-4xl">
            Ubah Link TikTok &amp; Prompt Teks Menjadi Template Remotion Siap
            Edit.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9499A6] sm:text-base">
            Akun Anda saat ini berstatus <strong className="text-white">FREE</strong>.
            Upgrade ke <strong className="text-[#E6FF2A]">Paket Premium Bulanan</strong>{" "}
            untuk membuka AI Studio lengkap dengan analisis beat otomatis,
            Storyboard Preview, dan Upload Aset Kustom.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                icon: Link2,
                title: "Link TikTok & Hybrid",
                desc: "Ekstrak BPM, beatFrames 60fps & scene cut otomatis via FFmpeg, PySceneDetect, dan librosa.",
              },
              {
                icon: Upload,
                title: "Upload Aset Kustom",
                desc: "Sematkan frame HP PNG, foto utama, stiker, logo, & lagu Anda langsung ke Blueprint AI.",
              },
              {
                icon: Terminal,
                title: "30x AI + 50x Render",
                desc: "Kuota bulanan besar dengan proteksi auto-refund penuh jika generate atau render gagal.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="border border-white/[0.08] bg-[#0F1115] p-4"
                >
                  <Icon className="h-5 w-5 text-[#E6FF2A]" />
                  <h2 className="font-display mt-3 text-sm font-bold text-white">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#9499A6]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="lg"
              onClick={() =>
                setCheckoutTarget({ kind: "premium", priceIdr: 149_000 })
              }
            >
              Upgrade Premium — Rp 149.000/bln
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button asChild size="lg" variant="studioOutline">
              <Link href="/pricing">Lihat Detail Paket di /pricing</Link>
            </Button>
          </div>
        </div>
      </main>

      <CheckoutModal
        open={checkoutTarget !== null}
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onPaid={() => onUpgraded()}
      />
    </div>
  );
}

function CreateStudioContent() {
  const { user, refreshUser } = useAuth();
  const isPremium = user?.plan === "PREMIUM";

  const [mode, setMode] = useState<AIJobMode>("PROMPT");
  const [tiktokUrl, setTiktokUrl] = useState("");
  const [promptText, setPromptText] = useState("");
  const [attachedAssets, setAttachedAssets] = useState<AttachedAssetItem[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadingRefVideo, setUploadingRefVideo] = useState(false);

  const [storyboard, setStoryboard] = useState<StoryboardDraft | null>(null);
  const [loadingStoryboard, setLoadingStoryboard] = useState(false);

  const [activeJob, setActiveJob] = useState<AIJobResponse | null>(null);
  const [recentJobs, setRecentJobs] = useState<AIJobResponse[]>([]);
  const [submittingJob, setSubmittingJob] = useState(false);
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);
  const [pipelineHealth, setPipelineHealth] = useState<AIHealthResponse | null>(
    null
  );
  const [jobElapsedSec, setJobElapsedSec] = useState(0);
  const [memoryDrawerOpen, setMemoryDrawerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dropInputRef = useRef<HTMLInputElement>(null);

  const loadPipelineHealth = useCallback(async () => {
    try {
      const health = await api.ai.health();
      setPipelineHealth(health);
    } catch {
      // ignore transient network check
    }
  }, []);

  const loadRecentJobs = useCallback(async () => {
    if (!isPremium) return;
    try {
      const list = await api.ai.listJobs();
      setRecentJobs(list);
    } catch {
      // ignore
    }
  }, [isPremium]);

  useEffect(() => {
    void loadRecentJobs();
    void loadPipelineHealth();
    const healthTimer = window.setInterval(() => {
      void loadPipelineHealth();
    }, 15000);
    return () => window.clearInterval(healthTimer);
  }, [loadRecentJobs, loadPipelineHealth]);

  // Live 1s elapsed timer while an AI job is running (QUEUED / SCRAPING / ANALYZING / GENERATING / POLISHING)
  useEffect(() => {
    if (!activeJob || isTerminalAIStatus(activeJob.status)) {
      if (activeJob?.completed_at && activeJob?.created_at) {
        const startMs = Date.parse(activeJob.created_at);
        const endMs = Date.parse(activeJob.completed_at);
        if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
          setJobElapsedSec(Math.max(0, Math.floor((endMs - startMs) / 1000)));
          return;
        }
      }
      setJobElapsedSec(0);
      return;
    }

    const computeElapsed = () => {
      const createdMs = Date.parse(activeJob.created_at);
      if (Number.isNaN(createdMs)) return 0;
      return Math.max(0, Math.floor((Date.now() - createdMs) / 1000));
    };

    setJobElapsedSec(computeElapsed());
    const tick = window.setInterval(() => {
      setJobElapsedSec(computeElapsed());
    }, 1000);
    return () => window.clearInterval(tick);
  }, [activeJob?.id, activeJob?.status, activeJob?.created_at, activeJob?.completed_at]);

  // Poll active AI job every 2s until DONE, FAILED, or CANCELLED
  useEffect(() => {
    if (!activeJob || isTerminalAIStatus(activeJob.status)) {
      return;
    }

    const jobId = activeJob.id;
    let cancelled = false;

    const timer = window.setInterval(async () => {
      try {
        const updated = await api.ai.getJob(jobId);
        if (cancelled) return;
        setActiveJob(updated);
        if (isTerminalAIStatus(updated.status)) {
          window.clearInterval(timer);
          await Promise.all([
            refreshUser(),
            loadRecentJobs(),
            loadPipelineHealth(),
          ]);
        }
      } catch {
        // transient polling failure
      }
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    activeJob?.id,
    activeJob?.status,
    refreshUser,
    loadRecentJobs,
    loadPipelineHealth,
  ]);

  if (!isPremium) {
    return <FreePaywallView onUpgraded={() => void refreshUser()} />;
  }

  const handleMultiFileUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingFiles(true);
    setError(null);
    try {
      const files = Array.from(fileList);
      const uploadedItems: AttachedAssetItem[] = [];
      for (const file of files) {
        const initialRole = guessInitialRole(file);
        const uploaded = await api.assets.upload(file, initialRole);
        uploadedItems.push({ asset: uploaded, role: initialRole, file });
      }
      setAttachedAssets((prev) => [...prev, ...uploadedItems]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengunggah aset kustom."
      );
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleChangeAssetRole = async (idx: number, newRole: AssetRole) => {
    const item = attachedAssets[idx];
    if (!item || item.role === newRole) return;
    if (item.file) {
      setUploadingFiles(true);
      try {
        const reuploaded = await api.assets.upload(item.file, newRole);
        setAttachedAssets((prev) =>
          prev.map((entry, i) =>
            i === idx ? { ...entry, asset: reuploaded, role: newRole } : entry
          )
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal mengubah role aset."
        );
      } finally {
        setUploadingFiles(false);
      }
    } else {
      setAttachedAssets((prev) =>
        prev.map((entry, i) =>
          i === idx ? { ...entry, role: newRole } : entry
        )
      );
    }
  };

  const handleUploadLocalRefVideo = async (file: File) => {
    setUploadingRefVideo(true);
    setError(null);
    try {
      const uploaded = await api.assets.upload(file, "BACKGROUND");
      setTiktokUrl(uploaded.public_url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengunggah video referensi."
      );
    } finally {
      setUploadingRefVideo(false);
    }
  };

  const handleGenerateStoryboard = async () => {
    setError(null);
    setLoadingStoryboard(true);
    try {
      const draft = await api.ai.storyboard({
        mode,
        prompt_text: promptText.trim() || undefined,
        tiktok_url: tiktokUrl.trim() || undefined,
        attached_asset_ids: attachedAssets.map((a) => a.asset.id),
      });
      setStoryboard(draft);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membuat draft storyboard."
      );
    } finally {
      setLoadingStoryboard(false);
    }
  };

  const handleGenerateBlueprint = async () => {
    setError(null);
    setSubmittingJob(true);
    try {
      const job = await api.ai.generate({
        mode,
        prompt_text: promptText.trim() || undefined,
        tiktok_url: tiktokUrl.trim() || undefined,
        attached_asset_ids: attachedAssets.map((a) => a.asset.id),
        storyboard_json: mode === "TIKTOK_URL" ? null : storyboard,
      });
      setActiveJob(job);
      await refreshUser();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memulai pipeline AI Generate."
      );
    } finally {
      setSubmittingJob(false);
    }
  };

  const updateStoryboardScene = (
    idx: number,
    patch: Partial<StoryboardSceneDraft>
  ) => {
    setStoryboard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        scenes: prev.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
      };
    });
  };

  const addStoryboardScene = () => {
    setStoryboard((prev) => {
      if (!prev) return prev;
      const nextIndex = prev.scenes.length + 1;
      return {
        ...prev,
        scenes: [
          ...prev.scenes,
          {
            index: nextIndex,
            module: "KINETIC_TYPO_SOLO",
            duration_sec: 3.0,
            visual_description: "Transisi teks kinetik penutup dengan bloom halus",
            text_or_lyrics: "OneRemo 60FPS",
            camera_note: "expoOut zoom punch",
          },
        ],
      };
    });
  };

  const removeStoryboardScene = (idx: number) => {
    setStoryboard((prev) => {
      if (!prev || prev.scenes.length <= 1) return prev;
      const remaining = prev.scenes
        .filter((_, i) => i !== idx)
        .map((s, i) => ({ ...s, index: i + 1 }));
      return { ...prev, scenes: remaining };
    });
  };

  const handleCancelJob = async (jobId: string) => {
    setError(null);
    setCancellingJobId(jobId);
    try {
      const res = await api.ai.cancelJob(jobId);
      if (activeJob?.id === jobId) {
        setActiveJob(res.job);
      }
      await Promise.all([refreshUser(), loadRecentJobs(), loadPipelineHealth()]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membatalkan job AI."
      );
    } finally {
      setCancellingJobId(null);
    }
  };

  const isRunningJob =
    submittingJob ||
    (activeJob !== null && !isTerminalAIStatus(activeJob.status));

  const activeStageIdx = activeJob ? getActiveStageIndex(activeJob) : -2;
  const showCancelBanner =
    activeJob !== null &&
    !isTerminalAIStatus(activeJob.status) &&
    ((activeJob.status === "QUEUED" && jobElapsedSec >= 15) ||
      (activeJob.status !== "QUEUED" && jobElapsedSec >= 45));

  const healthLabel = !pipelineHealth
    ? "PIPELINE: CHECKING"
    : pipelineHealth.arq_worker_alive && pipelineHealth.redis_ok
      ? "WORKER: ARQ ONLINE"
      : pipelineHealth.effective_mode === "inline"
        ? "MODE: LOCAL INLINE"
        : "WORKER: ARQ OFFLINE";

  const healthTone = !pipelineHealth
    ? "border-white/10 bg-[#0D0E11] text-[#7C8394]"
    : pipelineHealth.arq_worker_alive && pipelineHealth.redis_ok
      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
      : pipelineHealth.effective_mode === "inline"
        ? "border-[#E6FF2A]/40 bg-[#E6FF2A]/10 text-[#E6FF2A]"
        : "border-red-500/40 bg-red-500/10 text-red-300";

  return (
    <div className="studio-dark flex min-h-screen flex-col bg-[#0D0E11] text-[#F4F5F7]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#262932] bg-[#16181D] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Button asChild size="sm" variant="studioGhost" className="px-2">
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
          </Button>
          <div className="h-5 w-px bg-[#262932]" />
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#E6FF2A]" />
            <span className="font-display text-sm font-bold sm:text-base">
              AI Template Studio
            </span>
            <Badge variant="default" className="px-2 py-0 text-[10px]">
              PREMIUM
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMemoryDrawerOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 border border-[#262932] bg-[#0D0E11] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#ECEEF2] transition-colors hover:border-[#E6FF2A]/70 hover:text-[#E6FF2A]"
          >
            <Database className="h-3.5 w-3.5 text-[#E6FF2A]" />
            <span className="hidden sm:inline">Memori Resep AI</span>
          </button>
          <div className="rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-1 text-xs">
            <span className="text-[#9499A6]">AI Quota: </span>
            <span className="font-mono-tabular font-bold text-white">
              {user?.ai_quota_left ?? 0}
            </span>
          </div>
          <Button asChild size="sm" variant="studioOutline">
            <Link href="/billing">Billing</Link>
          </Button>
        </div>
      </header>

      {/* 2-Column Dark Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Mode, Inputs, Asset Dropzone */}
        <section className="space-y-5 lg:col-span-6">
          <div className="rounded-2xl border border-[#262932] bg-[#16181D] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h1 className="font-display text-lg font-bold">
                1. Pilih Mode &amp; Instruksi AI
              </h1>
              <span className="font-mono text-[10px] text-[#9499A6]">
                GEMINI + ARQ PIPELINE
              </span>
            </div>

            {/* Mode Tabs */}
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#262932] bg-[#0D0E11] p-1.5">
              {(
                [
                  { id: "TIKTOK_URL", label: "Link TikTok", icon: Link2 },
                  { id: "PROMPT", label: "Prompt Teks", icon: Terminal },
                  { id: "HYBRID", label: "Hybrid", icon: Layers },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-all",
                      active
                        ? "bg-[#E6FF2A] text-[#07080A]"
                        : "text-[#8A909E] hover:bg-[#1E2129] hover:text-white"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* TikTok Link / Reference Video Input */}
            {(mode === "TIKTOK_URL" || mode === "HYBRID") && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#D7DAE2]">
                    Link Video TikTok (atau Upload Video Referensi .mp4)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#60A5FA] hover:underline">
                    <Film className="h-3 w-3" />
                    {uploadingRefVideo ? "Mengunggah..." : "Upload MP4 Lokal"}
                    <input
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm"
                      className="hidden"
                      disabled={uploadingRefVideo}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadLocalRefVideo(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/@username/video/... atau path/URL video lokal"
                  className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2.5 text-xs text-white placeholder:text-[#5B6070] focus:border-[#1F6FEB] focus:outline-none"
                />
                <p className="text-[11px] text-[#9499A6]">
                  Video hasil scrape otomatis dihapus segera setelah analisis
                  beat &amp; Blueprint JSON selesai.
                </p>
              </div>
            )}

            {/* Prompt Input */}
            {(mode === "PROMPT" || mode === "HYBRID") && (
              <div className="mt-4 space-y-2">
                <label className="block text-xs font-medium text-[#D7DAE2]">
                  Deskripsi Gaya, Lirik, Kode, &amp; Alur Video
                </label>
                <textarea
                  rows={4}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder="Contoh: Buat video coding VS Code 3D makro tema dracula dengan potongan kode Rust + lirik galau 9:16 60fps..."
                  className="studio-scroll w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2.5 text-xs leading-relaxed text-white placeholder:text-[#5B6070] focus:border-[#1F6FEB] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {PROMPT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPromptText(preset.prompt)}
                      className="border border-white/[0.1] bg-[#07080A] px-2.5 py-1 font-mono text-[10px] text-[#8A909E] transition hover:border-[#E6FF2A]/70 hover:text-[#E6FF2A]"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Multi-File Asset Dropzone */}
          <div className="rounded-2xl border border-[#262932] bg-[#16181D] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold">
                  2. Asset Dropzone (Opsional)
                </h2>
                <p className="text-xs text-[#9499A6]">
                  Upload gambar HP PNG, foto utama, stiker, logo, atau audio —
                  AI otomatis mengikatnya ke{" "}
                  <code className="font-mono text-[10px]">editableSlots</code>.
                </p>
              </div>
              <Badge variant="studio" className="font-mono text-[10px]">
                {attachedAssets.length} aset
              </Badge>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleMultiFileUpload(e.dataTransfer.files);
              }}
              onClick={() => dropInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-white/20 bg-[#07080A] px-4 py-6 text-center transition hover:border-[#E6FF2A]/70 hover:bg-[#0B0D11]"
            >
              {uploadingFiles ? (
                <Loader2 className="h-6 w-6 animate-spin text-[#E6FF2A]" />
              ) : (
                <Upload className="h-6 w-6 text-[#E6FF2A]" />
              )}
              <p className="mt-2 text-xs font-semibold text-white">
                {uploadingFiles
                  ? "Mengunggah aset..."
                  : "Klik atau tarik banyak file ke sini"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#9499A6]">
                PNG, JPG, WEBP, SVG, MP3, WAV (maks 50 MB / file)
              </p>
              <input
                ref={dropInputRef}
                type="file"
                multiple
                accept="image/*,audio/*"
                className="hidden"
                onChange={(e) => {
                  void handleMultiFileUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {attachedAssets.length > 0 && (
              <div className="mt-3 space-y-2">
                {attachedAssets.map((item, idx) => (
                  <div
                    key={`${item.asset.id}-${idx}`}
                    className="flex items-center justify-between gap-2.5 rounded-lg border border-[#262932] bg-[#0D0E11] p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#262932] bg-[#16181D]">
                        {item.asset.file_type === "IMAGE" ? (
                          <img
                            src={item.asset.public_url}
                            alt={item.asset.original_name}
                            className="h-full w-full object-cover"
                          />
                        ) : item.asset.file_type === "AUDIO" ? (
                          <FileAudio className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-[#9499A6]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">
                          {item.asset.original_name}
                        </p>
                        <p className="font-mono text-[10px] text-[#9499A6]">
                          {item.asset.file_type}
                          {item.asset.width
                            ? ` · ${item.asset.width}×${item.asset.height}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <select
                        value={item.role}
                        onChange={(e) =>
                          void handleChangeAssetRole(
                            idx,
                            e.target.value as AssetRole
                          )
                        }
                        aria-label="Pilih role aset"
                        className="rounded-md border border-[#262932] bg-[#16181D] px-2 py-1 text-[11px] text-[#F4F5F7] focus:border-[#1F6FEB] focus:outline-none"
                      >
                        {ASSET_ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachedAssets((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label="Hapus aset"
                        className="rounded p-1.5 text-[#9499A6] hover:bg-[#1E2129] hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            {(mode === "PROMPT" || mode === "HYBRID") && (
              <Button
                type="button"
                size="lg"
                variant="studioOutline"
                className="flex-1"
                onClick={() => void handleGenerateStoryboard()}
                disabled={loadingStoryboard || isRunningJob}
              >
                {loadingStoryboard ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyusun Storyboard...
                  </>
                ) : (
                  <>
                    <Layers className="h-4 w-4 text-[#E6FF2A]" />
                    {storyboard ? "Regenerate Storyboard" : "Buat Draft Storyboard"}
                  </>
                )}
              </Button>
            )}

            <Button
              type="button"
              size="lg"
              className="flex-1 font-semibold"
              onClick={() => void handleGenerateBlueprint()}
              disabled={isRunningJob || loadingStoryboard}
            >
              {isRunningJob ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menjalankan AI Pipeline...
                </>
              ) : (
                <>
                  Generate Blueprint 60fps
                  <ArrowUpRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#9499A6]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#60A5FA]" />
            <span>
              1 generate = 1 AI Quota. Kuota otomatis dikembalikan utuh jika
              pipeline gagal.
            </span>
          </div>
        </section>

        {/* RIGHT COLUMN: Editable Storyboard + Live Pipeline Progress Tracker */}
        <section className="space-y-5 lg:col-span-6">
          {/* Live Pipeline Progress Tracker */}
          <div className="rounded-2xl border border-[#262932] bg-[#16181D] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-base font-bold">
                  Live Pipeline Progress
                </h2>
                <span
                  title={
                    pipelineHealth?.detail ||
                    `Queue: ${pipelineHealth?.queue_name ?? "arq:oneremo-ai"} · Mode: ${pipelineHealth?.execution_mode ?? "auto"}`
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em]",
                    healthTone
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      pipelineHealth?.arq_worker_alive &&
                        pipelineHealth?.redis_ok
                        ? "bg-emerald-400"
                        : pipelineHealth?.effective_mode === "inline"
                          ? "bg-[#E6FF2A]"
                          : "bg-red-400"
                    )}
                  />
                  {healthLabel}
                </span>
              </div>
              {activeJob ? (
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular border border-white/[0.1] bg-[#07080A] px-2 py-0.5 font-mono text-[10px] text-[#D7DAE2]">
                    {formatTimerMMSS(jobElapsedSec)}
                  </span>
                  <Badge
                    variant={
                      activeJob.status === "DONE"
                        ? "secondary"
                        : activeJob.status === "FAILED" ||
                            activeJob.status === "CANCELLED"
                          ? "default"
                          : "studioAccent"
                    }
                    className="font-mono text-[10px]"
                  >
                    {activeJob.status}
                  </Badge>
                </div>
              ) : (
                <span className="font-mono text-[10px] text-[#9499A6]">
                  SIAP BERJALAN
                </span>
              )}
            </div>

            {/* Live Granular Sub-Status Strip */}
            {activeJob && !isTerminalAIStatus(activeJob.status) && (
              <div className="mb-3 flex items-center justify-between gap-2.5 border border-[#E6FF2A]/35 bg-[#E6FF2A]/8 px-3 py-2 font-mono text-[11px]">
                <div className="flex min-w-0 items-center gap-2 text-[#ECEEF2]">
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#E6FF2A]" />
                  <span className="truncate">
                    {activeJob.progress_detail ||
                      "Menjalankan pipeline AI 60fps..."}
                  </span>
                </div>
                <span className="font-mono-tabular shrink-0 text-[10px] font-bold text-[#E6FF2A]">
                  {formatTimerMMSS(jobElapsedSec)}
                </span>
              </div>
            )}

            <div className="space-y-2">
              {PIPELINE_STEPS.map((step, idx) => {
                const isPromptMode = activeJob?.mode === "PROMPT";
                const isSkipped =
                  Boolean(activeJob) &&
                  isPromptMode &&
                  (step.id === "SCRAPING" ||
                    step.id === "ANALYZING" ||
                    step.id === "PASS1_VISION") &&
                  activeStageIdx >= 4;

                const isCurrent =
                  !isSkipped &&
                  activeJob !== null &&
                  !isTerminalAIStatus(activeJob.status) &&
                  idx === activeStageIdx;

                const isDone =
                  !isSkipped &&
                  !isCurrent &&
                  (activeJob?.status === "DONE" || activeStageIdx > idx);

                const qa = activeJob?.qa_report_json;
                const qaBadgeText =
                  step.id === "PASS3_POLISH" &&
                  activeJob?.status === "DONE" &&
                  qa &&
                  qa.overall_score !== null
                    ? `QA ${qa.overall_score}/10 · ${qa.revised ? "Auto-polished" : "Passed"}`
                    : step.id === "PASS3_POLISH" && activeJob?.status === "DONE"
                      ? "QA · Pass 2 Validated"
                      : null;

                return (
                  <div
                    key={step.id}
                    className={cn(
                      "flex flex-col gap-1.5 border px-3.5 py-2.5 transition-all",
                      isCurrent
                        ? "border-[#E6FF2A]/60 bg-[#E6FF2A]/10"
                        : isDone
                          ? "border-emerald-500/25 bg-emerald-500/5"
                          : "border-white/[0.08] bg-[#07080A]"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center font-mono text-[10px] font-bold",
                          isDone
                            ? "bg-emerald-500 text-black"
                            : isCurrent
                              ? "bg-[#E6FF2A] text-[#07080A]"
                              : "bg-[#161921] text-[#8A909E]"
                        )}
                      >
                        {isDone ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : isCurrent ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          step.code
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-mono text-xs font-semibold text-white">
                            {step.label}
                            {isSkipped && (
                              <span className="ml-2 text-[10px] font-normal text-[#7C8394]">
                                [SKIPPED · PROMPT MODE]
                              </span>
                            )}
                          </p>
                          {qaBadgeText && (
                            <span
                              className={cn(
                                "border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                                qa?.revised
                                  ? "border-[#E6FF2A]/60 bg-[#E6FF2A]/15 text-[#E6FF2A]"
                                  : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              )}
                            >
                              {qaBadgeText}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#9499A6]">{step.desc}</p>
                      </div>
                    </div>

                    {/* Pass 2 Active Skills & pgvector Recipe Count */}
                    {step.id === "PASS2_SYNTHESIS" &&
                      activeJob &&
                      (activeJob.active_skills?.length ?? 0) > 0 && (
                        <div className="ml-9 flex flex-wrap items-center gap-1 pt-0.5">
                          <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                            SKILLS ({activeJob.active_skills.length}):
                          </span>
                          {activeJob.active_skills.map((sid) => (
                            <span
                              key={sid}
                              className="border border-white/[0.1] bg-[#12141A] px-1.5 py-0.5 font-mono text-[9px] text-[#D7DAE2]"
                            >
                              {sid.replace(/^\d+-/, "")}
                            </span>
                          ))}
                          <span className="ml-1 font-mono text-[9px] text-[#E6FF2A]">
                            · {activeJob.recalled_recipe_ids?.length ?? 0} pgvector
                          </span>
                        </div>
                      )}

                    {/* Pass 3 Reference Match & Issues Summary */}
                    {step.id === "PASS3_POLISH" &&
                      activeJob?.status === "DONE" &&
                      qa &&
                      qa.overall_score !== null && (
                        <div className="ml-9 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#9499A6]">
                          {qa.reference_match_score !== null && (
                            <span>
                              REF MATCH:{" "}
                              <strong className="text-white">
                                {qa.reference_match_score}/10
                              </strong>
                            </span>
                          )}
                          {qa.took_sec !== undefined && (
                            <span>· {qa.took_sec.toFixed(1)}s</span>
                          )}
                          {qa.issues?.length > 0 && (
                            <span className="truncate text-[#C8CDD8]">
                              · {qa.issues[0]}
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>

            {/* AI Recipe Memory Transparency Indicator */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border border-[#232732] bg-[#0B0C0F] px-3 py-2 font-mono text-[10px]">
              <div className="flex min-w-0 items-center gap-2 text-[#B5BAC9]">
                <Database className="h-3.5 w-3.5 shrink-0 text-[#E6FF2A]" />
                <span className="truncate">
                  {activeJob?.status === "DONE" ? (
                    <>
                      Memory Recall:{" "}
                      <strong className="text-white">
                        {activeJob.recalled_recipe_ids?.length ?? 0} resep
                        relevan diadaptasi
                      </strong>
                      {activeJob.used_freeform_canvas && (
                        <span className="ml-1.5 text-[#E6FF2A]">
                          · Freeform Canvas aktif
                        </span>
                      )}
                    </>
                  ) : activeJob && !isTerminalAIStatus(activeJob.status) ? (
                    <>
                      Memory Recall:{" "}
                      <span className="text-[#E6FF2A]">
                        Mencari resep relevan di pgvector...
                      </span>
                    </>
                  ) : (
                    <>
                      Memory Recall:{" "}
                      <span className="text-[#8A909E]">
                        pgvector aktif — AI mengadaptasi resep terverifikasi
                      </span>
                    </>
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setMemoryDrawerOpen(true)}
                className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#E6FF2A] underline-offset-4 hover:underline"
              >
                Lihat Memori Resep AI
              </button>
            </div>

            {/* Stuck / Long-Running Diagnostic + Cancel & Refund Control (QUEUED >15s or Active >45s) */}
            {showCancelBanner && activeJob && (
              <div className="mt-4 flex flex-col gap-3 border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-amber-300">
                    {activeJob.status === "QUEUED"
                      ? `Antrean > ${jobElapsedSec}s · Diagnostik Pipeline`
                      : `${activeJob.status} · ${formatTimerMMSS(jobElapsedSec)} Berjalan`}
                  </p>
                  <p className="text-[11px] text-amber-100/85">
                    {activeJob.status === "QUEUED"
                      ? `Job masih menunggu worker (${healthLabel}). Anda dapat membatalkan sekarang untuk langsung mengembalikan +1 kuota AI (auto-timeout 90 detik).`
                      : `Tahap aktif: ${activeJob.progress_detail || activeJob.status}. Jika terasa terlalu lama, Anda bisa membatalkan sekarang dan kuota AI langsung dikembalikan.`}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="studioOutline"
                  disabled={cancellingJobId === activeJob.id}
                  onClick={() => void handleCancelJob(activeJob.id)}
                  className="shrink-0 border-amber-400/50 bg-[#0D0E11] font-mono text-[10px] uppercase tracking-[0.06em] text-amber-200 hover:border-red-400 hover:text-red-300"
                >
                  {cancellingJobId === activeJob.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  Batalkan &amp; Kembalikan Kuota
                </Button>
              </div>
            )}

            {/* Completed CTA -> Buka di Studio Editor */}
            {activeJob?.status === "DONE" && activeJob.project_id && (
              <div className="mt-4 space-y-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-display text-sm font-bold text-white">
                      Blueprint Valid &amp; Proyek Studio Siap!
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-200/90">
                      {activeJob.result_template_title || "Template AI Baru"} telah
                      ditambahkan ke Dashboard Anda.
                    </p>
                  </div>
                </div>
                <Button asChild size="lg" className="w-full font-semibold">
                  <Link href={`/studio/${activeJob.project_id}`}>
                    Buka di Studio Editor
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            )}

            {/* Cancelled Refund Box */}
            {activeJob?.status === "CANCELLED" && (
              <div className="mt-4 border border-white/15 bg-[#0D0E11] p-3.5 text-xs text-[#D7DAE2]">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#E6FF2A]">
                  Job Dibatalkan — 1 Kuota AI Dikembalikan
                </p>
                {activeJob.error_message && (
                  <p className="mt-1 text-[11px] text-[#9499A6]">
                    {activeJob.error_message}
                  </p>
                )}
              </div>
            )}

            {/* Failed Auto-Refund Box */}
            {activeJob?.status === "FAILED" && (
              <div className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-200">
                <p className="font-semibold text-red-300">
                  AI Generate gagal — 1 kuota AI dikembalikan otomatis
                </p>
                {activeJob.error_message && (
                  <p className="mt-1 break-words text-[11px] text-red-200/80">
                    {activeJob.error_message}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Editable Storyboard Preview (Prompt / Hybrid) */}
          {(mode === "PROMPT" || mode === "HYBRID") && (
            <div className="rounded-2xl border border-[#262932] bg-[#16181D] p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold">
                    Storyboard Preview (Editable)
                  </h2>
                  <p className="text-xs text-[#9499A6]">
                    Koreksi urutan scene, modul, durasi, atau teks sebelum
                    dikonversi menjadi Blueprint JSON.
                  </p>
                </div>
                {storyboard && (
                  <Button
                    type="button"
                    size="sm"
                    variant="studioOutline"
                    onClick={addStoryboardScene}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Scene
                  </Button>
                )}
              </div>

              {!storyboard ? (
                <div className="rounded-xl border border-dashed border-[#262932] bg-[#0D0E11] px-4 py-8 text-center text-xs text-[#9499A6]">
                  Klik <strong className="text-white">Buat Draft Storyboard</strong>{" "}
                  di sebelah kiri untuk melihat dan mengedit rancangan scene AI
                  terlebih dahulu, atau langsung klik{" "}
                  <strong className="text-white">Generate Blueprint 60fps</strong>.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      value={storyboard.title}
                      onChange={(e) =>
                        setStoryboard({ ...storyboard, title: e.target.value })
                      }
                      className="font-display rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-1.5 text-xs font-bold text-white sm:col-span-2 focus:border-[#1F6FEB] focus:outline-none"
                    />
                    <div className="flex items-center gap-2 rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-1.5 font-mono text-xs text-[#D7DAE2]">
                      <span>{storyboard.aspect_ratio}</span>
                      <span className="text-[#5B6070]">·</span>
                      <span>{Math.round(storyboard.bpm_estimate)} BPM</span>
                    </div>
                  </div>

                  <div className="studio-scroll max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                    {storyboard.scenes.map((scene, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-xl border border-[#262932] bg-[#0D0E11] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular flex h-5 w-5 items-center justify-center bg-[#161921] text-[10px] font-bold text-[#E6FF2A]">
                              {idx + 1}
                            </span>
                            <select
                              value={scene.module}
                              onChange={(e) =>
                                updateStoryboardScene(idx, {
                                  module: e.target
                                    .value as StoryboardSceneDraft["module"],
                                })
                              }
                              className="rounded border border-[#262932] bg-[#16181D] px-2 py-1 font-mono text-[11px] text-white focus:border-[#1F6FEB] focus:outline-none"
                            >
                              {SCENE_MODULE_OPTIONS.map((mod) => (
                                <option key={mod} value={mod}>
                                  {mod}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              max={30}
                              step={0.5}
                              value={scene.duration_sec}
                              onChange={(e) =>
                                updateStoryboardScene(idx, {
                                  duration_sec: Math.max(
                                    1,
                                    Number(e.target.value) || 3
                                  ),
                                })
                              }
                              className="font-mono-tabular w-16 rounded border border-[#262932] bg-[#16181D] px-2 py-1 text-right text-[11px] text-white"
                            />
                            <span className="text-[10px] text-[#9499A6]">s</span>
                            {storyboard.scenes.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeStoryboardScene(idx)}
                                className="rounded p-1 text-[#9499A6] hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <input
                          type="text"
                          value={scene.visual_description}
                          onChange={(e) =>
                            updateStoryboardScene(idx, {
                              visual_description: e.target.value,
                            })
                          }
                          placeholder="Deskripsi visual scene..."
                          className="w-full rounded border border-[#262932] bg-[#16181D] px-2.5 py-1.5 text-xs text-[#F4F5F7] focus:border-[#1F6FEB] focus:outline-none"
                        />

                        <input
                          type="text"
                          value={scene.text_or_lyrics}
                          onChange={(e) =>
                            updateStoryboardScene(idx, {
                              text_or_lyrics: e.target.value,
                            })
                          }
                          placeholder="Teks / lirik / kode yang tampil..."
                          className="w-full rounded border border-[#262932] bg-[#16181D] px-2.5 py-1.5 font-mono text-[11px] text-[#9CE5F4] focus:border-[#1F6FEB] focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recent AI Jobs History */}
          {recentJobs.length > 0 && (
            <div className="rounded-2xl border border-[#262932] bg-[#16181D] p-5">
              <h3 className="font-display mb-3 text-sm font-bold text-[#D7DAE2]">
                Riwayat Generate AI Terakhir
              </h3>
              <div className="space-y-2">
                {recentJobs.slice(0, 5).map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="studio" className="font-mono text-[9px]">
                          {job.status}
                        </Badge>
                        <span className="truncate font-medium text-white">
                          {job.result_template_title ||
                            job.prompt_text?.slice(0, 48) ||
                            job.mode}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-[#9499A6]">
                        {formatRelativeDate(job.created_at)}
                      </p>
                    </div>

                    {job.status === "DONE" && job.project_id ? (
                      <Button asChild size="sm" variant="studioOutline">
                        <Link href={`/studio/${job.project_id}`}>Studio</Link>
                      </Button>
                    ) : !isTerminalAIStatus(job.status) ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="studioOutline"
                          onClick={() => setActiveJob(job)}
                          className="font-mono text-[10px]"
                        >
                          Pantau
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="studioOutline"
                          disabled={cancellingJobId === job.id}
                          onClick={() => void handleCancelJob(job.id)}
                          className="font-mono text-[10px] text-amber-300 hover:text-red-300"
                        >
                          {cancellingJobId === job.id ? "..." : "Batal"}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      <RecipeMemoryDrawer
        open={memoryDrawerOpen}
        onClose={() => setMemoryDrawerOpen(false)}
        highlightedIds={activeJob?.recalled_recipe_ids ?? []}
      />
    </div>
  );
}

export default function CreatePage() {
  return (
    <AuthGuard dark>
      <CreateStudioContent />
    </AuthGuard>
  );
}
