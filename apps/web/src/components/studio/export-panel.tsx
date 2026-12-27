"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import {
  CheckCircle2,
  Clock,
  Crown,
  Film,
  Info,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { UserResponse } from "@/lib/api";
import { formatDurationSeconds } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ExportPanelProps {
  blueprint: MotionTemplateBlueprint;
  user: UserResponse | null;
  hasUnsavedChanges: boolean;
  onSaveBeforeRender: () => Promise<boolean>;
}

export function ExportPanel({
  blueprint,
  user,
  hasUnsavedChanges,
  onSaveBeforeRender,
}: ExportPanelProps) {
  const [renderState, setRenderState] = useState<
    "idle" | "saving" | "queued" | "no_quota" | "error"
  >("idle");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const { width, height, fps, durationInFrames } = blueprint.meta;
  const quotaLeft = user?.render_quota_left ?? 0;

  const handleRenderClick = async () => {
    if (quotaLeft <= 0) {
      setRenderState("no_quota");
      setStatusMessage(
        "Kuota render MP4 Anda habis. Lakukan top-up atau upgrade paket Premium untuk melanjutkan."
      );
      return;
    }

    setRenderState("saving");
    setStatusMessage("Menyimpan perubahan proyek ke PostgreSQL...");
    const saved = await onSaveBeforeRender();
    if (!saved) {
      setRenderState("error");
      setStatusMessage(
        "Gagal menyimpan perubahan proyek sebelum memulai render."
      );
      return;
    }

    setRenderState("queued");
    setStatusMessage(
      "Proyek tersimpan & siap dirender. Worker BullMQ (@remotion/renderer) akan memproses antrean MP4 60fps pada tahap Render Worker berikutnya."
    );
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
              {formatDurationSeconds(durationInFrames, fps)} ({durationInFrames}f)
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

        {/* Primary Export Button */}
        <Button
          type="button"
          size="lg"
          className="w-full font-semibold"
          onClick={handleRenderClick}
          disabled={renderState === "saving"}
        >
          <Sparkles className="h-4 w-4" />
          {renderState === "saving"
            ? "Menyimpan Proyek..."
            : "Render MP4 60fps"}
        </Button>

        {hasUnsavedChanges && renderState === "idle" && (
          <p className="text-center text-[11px] text-[#9499A6]">
            Perubahan belum disimpan akan tersimpan otomatis saat klik Render.
          </p>
        )}

        {/* Status Box */}
        {statusMessage && (
          <div
            className={
              renderState === "queued"
                ? "rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
                : renderState === "no_quota" || renderState === "error"
                  ? "rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200"
                  : "rounded-xl border border-[#262932] bg-[#0D0E11] p-3 text-xs text-[#9499A6]"
            }
          >
            <div className="flex items-start gap-2">
              {renderState === "queued" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <p className="leading-relaxed">{statusMessage}</p>
            </div>
            {renderState === "no_quota" && (
              <Button asChild size="sm" variant="studioOutline" className="mt-3 w-full">
                <Link href="/pricing">Lihat Top-Up &amp; Premium</Link>
              </Button>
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
          File MP4 hasil export dapat diunduh di Dashboard selama 48 jam. Proyek
          editan ini tetap tersimpan permanen.
        </p>
      </div>
    </aside>
  );
}
