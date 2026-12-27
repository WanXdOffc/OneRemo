"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  api,
  type RenderJobResponse,
  type UserResponse,
} from "@/lib/api";
import { formatDurationSeconds, formatRelativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  blueprint: MotionTemplateBlueprint;
  user: UserResponse | null;
  onSaveBeforeRender: () => Promise<boolean>;
  onQuotaChanged?: () => Promise<unknown> | void;
  onActivePercentChange?: (pct: number | null) => void;
}

export function ExportModal({
  open,
  onClose,
  projectId,
  projectTitle,
  blueprint,
  user,
  onSaveBeforeRender,
  onQuotaChanged,
  onActivePercentChange,
}: ExportModalProps) {
  const [mode, setMode] = useState<"full" | "quick5s">("full");
  const [submitting, setSubmitting] = useState(false);
  const [activeJob, setActiveJob] = useState<RenderJobResponse | null>(null);
  const [projectHistory, setProjectHistory] = useState<RenderJobResponse[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { width, height, fps, durationInFrames } = blueprint.meta;
  const quotaLeft = user?.render_quota_left ?? 0;

  // Load project render history on mount & whenever modal opens
  useEffect(() => {
    let active = true;
    api.renders
      .history()
      .then((jobs) => {
        if (!active) return;
        const matching = jobs.filter((j) => j.project_id === projectId);
        setProjectHistory(matching.slice(0, 6));
        if (matching[0] && !activeJob) {
          setActiveJob(matching[0]);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [projectId, open]);

  // Poll active render job every 2 seconds while QUEUED or RENDERING
  useEffect(() => {
    if (
      !activeJob ||
      (activeJob.status !== "QUEUED" && activeJob.status !== "RENDERING")
    ) {
      onActivePercentChange?.(null);
      return;
    }

    onActivePercentChange?.(activeJob.progress_percent);
    const jobId = activeJob.id;
    let cancelled = false;

    const timer = window.setInterval(async () => {
      try {
        const updated = await api.renders.get(jobId);
        if (cancelled) return;
        setActiveJob(updated);
        if (updated.status === "QUEUED" || updated.status === "RENDERING") {
          onActivePercentChange?.(updated.progress_percent);
        } else {
          onActivePercentChange?.(null);
          window.clearInterval(timer);
          await onQuotaChanged?.();
          const hist = await api.renders.history().catch(() => []);
          if (!cancelled) {
            setProjectHistory(
              hist.filter((j) => j.project_id === projectId).slice(0, 6)
            );
          }
        }
      } catch {
        // transient
      }
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeJob?.id, activeJob?.status, activeJob?.progress_percent, onActivePercentChange, onQuotaChanged, projectId]);

  if (!open) return null;

  const isRendering =
    submitting ||
    activeJob?.status === "QUEUED" ||
    activeJob?.status === "RENDERING";

  const handleStartExport = async () => {
    setErrorMessage(null);
    if (quotaLeft <= 0) {
      setErrorMessage(
        "Kuota render MP4 habis. Top-up kuota atau upgrade ke Premium di halaman Billing."
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = await onSaveBeforeRender();
      if (!saved) {
        setErrorMessage("Gagal menyimpan perubahan proyek sebelum export.");
        return;
      }

      const maxFrames =
        mode === "quick5s" ? Math.min(durationInFrames, fps * 5) : undefined;

      const created = await api.renders.create({
        project_id: projectId,
        max_duration_frames: maxFrames,
      });
      setActiveJob(created);
      onActivePercentChange?.(0);
      await onQuotaChanged?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal memulai render MP4."
      );
      await onQuotaChanged?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040507]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-lg border border-[#232732] bg-[#12141A] text-[#ECEEF2] shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232732] bg-[#161920] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-[#E6FF2A]" />
            <h2
              id="export-modal-title"
              className="font-mono text-xs font-bold uppercase tracking-[0.12em]"
            >
              Export Master MP4
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal export"
            className="flex h-7 w-7 items-center justify-center border border-[#232732] text-[#7C8394] hover:border-white/25 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {/* Output Spec Grid */}
          <div className="grid grid-cols-2 gap-px border border-[#232732] bg-[#232732] sm:grid-cols-4">
            {[
              { label: "RESOLUSI", val: `${width}×${height}` },
              { label: "FRAME RATE", val: `${fps} FPS` },
              { label: "CODEC", val: "H.264 / AAC" },
              {
                label: "DURASI",
                val:
                  mode === "quick5s"
                    ? "5.0s (300f)"
                    : `${formatDurationSeconds(durationInFrames, fps)}`,
              },
            ].map((item) => (
              <div key={item.label} className="bg-[#0B0C0F] p-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8394]">
                  {item.label}
                </p>
                <p className="font-mono-tabular mt-1 text-xs font-semibold text-[#ECEEF2]">
                  {item.val}
                </p>
              </div>
            ))}
          </div>

          {/* Mode Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isRendering}
              onClick={() => setMode("full")}
              className={cn(
                "border p-3 text-left transition-colors",
                mode === "full"
                  ? "border-[#E6FF2A] bg-[#E6FF2A]/[0.07]"
                  : "border-[#232732] bg-[#0B0C0F] hover:border-white/20"
              )}
            >
              <p className="font-mono text-[11px] font-bold uppercase text-[#ECEEF2]">
                Full Master 1080p
              </p>
              <p className="mt-0.5 text-[11px] text-[#7C8394]">
                Seluruh {durationInFrames} frame · kualitas maksimal
              </p>
            </button>
            <button
              type="button"
              disabled={isRendering}
              onClick={() => setMode("quick5s")}
              className={cn(
                "border p-3 text-left transition-colors",
                mode === "quick5s"
                  ? "border-[#E6FF2A] bg-[#E6FF2A]/[0.07]"
                  : "border-[#232732] bg-[#0B0C0F] hover:border-white/20"
              )}
            >
              <p className="font-mono text-[11px] font-bold uppercase text-[#ECEEF2]">
                Tes Cepat 5 Detik
              </p>
              <p className="mt-0.5 text-[11px] text-[#7C8394]">
                300 frame pertama · cepat untuk cek hasil
              </p>
            </button>
          </div>

          {/* Quota & Protection Strip */}
          <div className="flex items-center justify-between border border-[#232732] bg-[#0B0C0F] px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 text-[#7C8394]">
              <ShieldCheck className="h-4 w-4 text-[#E6FF2A]" />
              Auto-refund 100% jika render gagal
            </span>
            <span className="font-mono-tabular font-semibold text-white">
              Sisa: {quotaLeft} RND
            </span>
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2 border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="flex-1">
                <p>{errorMessage}</p>
                {quotaLeft <= 0 && (
                  <Link
                    href="/billing"
                    className="mt-1 inline-block font-mono text-[11px] text-[#E6FF2A] underline"
                  >
                    Buka Halaman Billing →
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Active Render Progress */}
          {activeJob &&
            (activeJob.status === "QUEUED" ||
              activeJob.status === "RENDERING") && (
              <div className="space-y-2 border border-[#E6FF2A]/40 bg-[#0B0C0F] p-3.5">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="inline-flex items-center gap-2 text-[#E6FF2A]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {activeJob.status === "QUEUED"
                      ? "MENUNGGU WORKER..."
                      : "MERENDER H.264 60FPS..."}
                  </span>
                  <span className="font-mono-tabular font-bold text-white">
                    {activeJob.progress_percent}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#232732]">
                  <div
                    className="h-full bg-[#E6FF2A] transition-all duration-500"
                    style={{ width: `${Math.max(4, activeJob.progress_percent)}%` }}
                  />
                </div>
              </div>
            )}

          {activeJob?.status === "DONE" && activeJob.output_mp4_url && (
            <div className="flex flex-col gap-2.5 border border-emerald-500/35 bg-emerald-500/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>Master MP4 siap diunduh!</span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activeJob.output_mp4_url}
                  download={`${projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.mp4`}
                  className="inline-flex h-8 items-center gap-1.5 bg-[#E6FF2A] px-3 font-mono text-[10px] font-bold uppercase text-[#07080A] hover:bg-[#D4F018]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download MP4
                </a>
                <a
                  href={activeJob.output_mp4_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-8 w-8 items-center justify-center border border-white/15 text-[#ECEEF2] hover:border-white/40"
                  title="Putar di tab baru"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* Start Export Action */}
          <button
            type="button"
            disabled={isRendering}
            onClick={() => void handleStartExport()}
            className="flex h-11 w-full items-center justify-center gap-2 bg-[#E6FF2A] font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#07080A] transition-colors hover:bg-[#D4F018] disabled:opacity-45"
          >
            {isRendering ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sedang Merender...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Mulai Export MP4 (1 Kuota)</span>
              </>
            )}
          </button>

          {/* Compact Download History for This Project */}
          {projectHistory.length > 0 && (
            <div className="border-t border-[#232732] pt-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7C8394]">
                Riwayat Export Proyek Ini
              </p>
              <div className="studio-scroll max-h-36 space-y-1.5 overflow-y-auto">
                {projectHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between border border-[#232732] bg-[#0B0C0F] px-3 py-2 text-[11px]"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "font-mono text-[9px] font-bold uppercase",
                          item.status === "DONE"
                            ? "text-emerald-400"
                            : item.status === "FAILED"
                              ? "text-red-400"
                              : "text-[#E6FF2A]"
                        )}
                      >
                        {item.status}
                      </span>
                      <span className="text-[#7C8394]">
                        {formatRelativeDate(item.created_at)}
                      </span>
                    </div>
                    {item.status === "DONE" && item.output_mp4_url ? (
                      <a
                        href={item.output_mp4_url}
                        download={`oneremo-${item.id.slice(0, 8)}.mp4`}
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-[#E6FF2A] hover:underline"
                      >
                        <Download className="h-3 w-3" />
                        MP4
                      </a>
                    ) : (
                      <span className="font-mono-tabular text-[10px] text-[#7C8394]">
                        {item.progress_percent}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
