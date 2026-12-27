"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  ExternalLink,
  Film,
  Loader2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  api,
  type RenderJobResponse,
  type UserResponse,
} from "@/lib/api";
import { formatDurationSeconds, formatRelativeDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ExportPanelProps {
  projectId: string;
  blueprint: MotionTemplateBlueprint;
  user: UserResponse | null;
  hasUnsavedChanges: boolean;
  onSaveBeforeRender: () => Promise<boolean>;
  onQuotaChanged?: () => Promise<unknown> | void;
}

export function ExportPanel({
  projectId,
  blueprint,
  user,
  hasUnsavedChanges,
  onSaveBeforeRender,
  onQuotaChanged,
}: ExportPanelProps) {
  const [activeJob, setActiveJob] = useState<RenderJobResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quickPreview5s, setQuickPreview5s] = useState(false);

  const { width, height, fps, durationInFrames } = blueprint.meta;
  const quotaLeft = user?.render_quota_left ?? 0;

  // Hydrate latest render job for this project (if any) on mount
  useEffect(() => {
    let active = true;
    api.renders
      .history()
      .then((jobs) => {
        if (!active) return;
        const latestForProject = jobs.find((j) => j.project_id === projectId);
        if (latestForProject) {
          setActiveJob(latestForProject);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [projectId]);

  // Poll render job status every 2 seconds while QUEUED or RENDERING
  useEffect(() => {
    if (
      !activeJob ||
      (activeJob.status !== "QUEUED" && activeJob.status !== "RENDERING")
    ) {
      return;
    }

    const jobId = activeJob.id;
    let cancelled = false;

    const timer = window.setInterval(async () => {
      try {
        const updated = await api.renders.get(jobId);
        if (cancelled) return;
        setActiveJob(updated);
        if (updated.status === "DONE" || updated.status === "FAILED") {
          window.clearInterval(timer);
          await onQuotaChanged?.();
        }
      } catch {
        // Keep polling transiently if backend reloads
      }
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeJob?.id, activeJob?.status, onQuotaChanged]);

  const isRendering =
    submitting ||
    activeJob?.status === "QUEUED" ||
    activeJob?.status === "RENDERING";

  const handleRenderClick = async () => {
    setErrorMessage(null);

    if (quotaLeft <= 0) {
      setErrorMessage(
        "Kuota render MP4 Anda habis. Lakukan top-up atau upgrade ke Premium untuk melanjutkan."
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = await onSaveBeforeRender();
      if (!saved) {
        setErrorMessage(
          "Gagal menyimpan perubahan proyek sebelum memulai render."
        );
        return;
      }

      const maxFrames = quickPreview5s
        ? Math.min(durationInFrames, fps * 5)
        : undefined;

      const createdJob = await api.renders.create({
        project_id: projectId,
        max_duration_frames: maxFrames,
      });
      setActiveJob(createdJob);
      await onQuotaChanged?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal mengirim antrean render MP4."
      );
      await onQuotaChanged?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="studio-scroll flex h-full flex-col justify-between overflow-y-auto border-l border-[#262932] bg-[#16181D] p-4 text-[#F4F5F7]">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold">
            <Film className="h-4 w-4 text-[#FF4D2D]" />
            Export MP4
          </h2>
          <Badge variant="studioAccent" className="font-mono-tabular text-[10px]">
            {fps} FPS
          </Badge>
        </div>

        {/* Output Spec Card */}
        <div className="space-y-2.5 rounded-xl border border-[#262932] bg-[#0D0E11] p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#9499A6]">Resolusi</span>
            <span className="font-mono-tabular font-semibold text-[#F4F5F7]">
              {width} × {height}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9499A6]">Rasio</span>
            <span className="font-mono-tabular font-semibold text-[#F4F5F7]">
              {width === height ? "1:1 Square" : "9:16 Vertical"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9499A6]">Frame Rate</span>
            <span className="font-mono-tabular font-semibold text-[#F4F5F7]">
              {fps} fps (CFR)
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9499A6]">Durasi</span>
            <span className="font-mono-tabular font-semibold text-[#F4F5F7]">
              {quickPreview5s
                ? `5.0s (${Math.min(durationInFrames, fps * 5)}f tes)`
                : `${formatDurationSeconds(durationInFrames, fps)} (${durationInFrames}f)`}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9499A6]">Format</span>
            <span className="font-mono-tabular font-semibold text-[#F4F5F7]">
              MP4 · H.264 + AAC
            </span>
          </div>
        </div>

        {/* Render Quota Card */}
        <div className="rounded-xl border border-[#262932] bg-[#0D0E11] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#9499A6]">
              Sisa Kuota Render
            </span>
            {user?.plan === "PREMIUM" ? (
              <Badge variant="default" className="gap-1 px-2 py-0 text-[9px]">
                <Crown className="h-2.5 w-2.5" />
                PREMIUM
              </Badge>
            ) : (
              <Badge variant="studio" className="px-2 py-0 text-[9px]">
                FREE
              </Badge>
            )}
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono-tabular text-2xl font-bold text-white">
              {quotaLeft}
            </span>
            <span className="text-[11px] text-[#9499A6]">
              1 render = 1 kuota
            </span>
          </div>
          <div className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#9499A6]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
            <span>
              Kuota otomatis dikembalikan utuh jika proses render gagal.
            </span>
          </div>
        </div>

        {/* Optional Fast 5-Second Test Toggle */}
        {durationInFrames > fps * 5 && (
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-[11px]">
            <span className="flex items-center gap-1.5 text-[#D7DAE2]">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              Tes Cepat 5 Detik (300f)
            </span>
            <input
              type="checkbox"
              checked={quickPreview5s}
              disabled={isRendering}
              onChange={(e) => setQuickPreview5s(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#FF4D2D]"
            />
          </label>
        )}

        {/* Primary Export Button */}
        <Button
          type="button"
          size="lg"
          className="w-full font-semibold"
          onClick={handleRenderClick}
          disabled={isRendering}
        >
          {isRendering ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {submitting
                ? "Mengirim ke Antrean..."
                : activeJob?.status === "QUEUED"
                  ? "Menunggu Worker..."
                  : `Merender ${activeJob?.progress_percent ?? 0}%`}
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Render MP4 60fps
            </>
          )}
        </Button>

        {hasUnsavedChanges && !isRendering && (
          <p className="text-center text-[11px] text-[#9499A6]">
            Perubahan belum disimpan akan tersimpan otomatis saat klik Render.
          </p>
        )}

        {/* Request Error */}
        {errorMessage && (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
            {quotaLeft <= 0 && (
              <Button
                asChild
                size="sm"
                variant="studioOutline"
                className="mt-3 w-full"
              >
                <Link href="/pricing">Lihat Top-Up &amp; Premium</Link>
              </Button>
            )}
          </div>
        )}

        {/* Live Render Job Progress & Download Card */}
        {activeJob && (
          <div className="space-y-3 rounded-xl border border-[#262932] bg-[#0D0E11] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F5F7]">
                Status Render
              </span>
              <Badge
                variant={
                  activeJob.status === "DONE"
                    ? "secondary"
                    : activeJob.status === "FAILED"
                      ? "default"
                      : "studioAccent"
                }
                className="font-mono text-[10px]"
              >
                {activeJob.status}
              </Badge>
            </div>

            {/* Progress Bar */}
            {(activeJob.status === "QUEUED" ||
              activeJob.status === "RENDERING") && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#9499A6]">
                    {activeJob.status === "QUEUED"
                      ? "Menunggu render-worker..."
                      : "Merender frame H.264 60fps..."}
                  </span>
                  <span className="font-mono-tabular font-semibold text-white">
                    {activeJob.progress_percent}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E2129]">
                  <div
                    className="h-full rounded-full bg-[#FF4D2D] transition-all duration-500"
                    style={{
                      width: `${Math.max(4, activeJob.progress_percent)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Completed Download CTA */}
            {activeJob.status === "DONE" && activeJob.output_mp4_url && (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    Render selesai 100%! File MP4 60fps siap diunduh.
                  </span>
                </div>

                <Button asChild size="default" variant="secondary" className="w-full">
                  <a
                    href={activeJob.output_mp4_url}
                    download={`oneremo-${activeJob.id.slice(0, 8)}.mp4`}
                  >
                    <Download className="h-4 w-4" />
                    Download MP4
                  </a>
                </Button>

                <a
                  href={activeJob.output_mp4_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 text-[11px] text-[#9499A6] hover:text-white"
                >
                  <ExternalLink className="h-3 w-3" />
                  Putar di tab baru
                </a>

                {activeJob.expires_at && (
                  <p className="text-center text-[10px] text-[#9499A6]">
                    Tersedia hingga {formatRelativeDate(activeJob.expires_at)}
                  </p>
                )}
              </div>
            )}

            {/* Failed + Auto-Refund Notice */}
            {activeJob.status === "FAILED" && (
              <div className="space-y-1.5 rounded-lg border border-red-500/35 bg-red-500/10 p-2.5 text-[11px] text-red-200">
                <p className="font-semibold text-red-300">
                  Render gagal — 1 kuota dikembalikan otomatis
                </p>
                {activeJob.error_message && (
                  <p className="break-words text-[10px] text-red-200/80">
                    {activeJob.error_message}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Retention Footer */}
      <div className="mt-6 rounded-lg border border-[#262932] bg-[#0D0E11] p-3 text-[11px] leading-relaxed text-[#9499A6]">
        <div className="flex items-center gap-1.5 font-medium text-[#D7DAE2]">
          <Clock className="h-3.5 w-3.5 text-[#FF4D2D]" />
          Retensi File 48 Jam
        </div>
        <p className="mt-1">
          File MP4 hasil export dapat diunduh di Studio maupun Dashboard selama
          48 jam. Proyek editan tetap tersimpan permanen.
        </p>
      </div>
    </aside>
  );
}
