"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  Download,
  Loader2,
  Redo2,
  RotateCcw,
  Save,
  ThumbsDown,
  ThumbsUp,
  Undo2,
  X,
} from "lucide-react";
import type { RecipeFeedbackRating } from "@/lib/api";
import { cn } from "@/lib/utils";

const QUICK_DOWN_REASONS = [
  "Timing meleset",
  "Gerakan kaku",
  "Gaya tidak mirip",
  "Teks/lirik kurang pas",
];

export interface TopAppBarProps {
  title: string;
  onTitleChange: (nextTitle: string) => void;
  width: number;
  height: number;
  fps: number;
  quotaLeft: number;
  saving: boolean;
  hasUnsavedChanges: boolean;
  justSaved: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onSave: () => void;
  onOpenExport: () => void;
  activeRenderPercent: number | null;
  showRecipeFeedback?: boolean;
  feedbackSubmitted?: RecipeFeedbackRating | null;
  feedbackBusy?: boolean;
  onFeedbackUp?: () => void;
  onFeedbackDown?: (reason: string) => void;
  onOpenSaveRecipe?: () => void;
}

export function TopAppBar({
  title,
  onTitleChange,
  width,
  height,
  fps,
  quotaLeft,
  saving,
  hasUnsavedChanges,
  justSaved,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onReset,
  onSave,
  onOpenExport,
  activeRenderPercent,
  showRecipeFeedback = false,
  feedbackSubmitted = null,
  feedbackBusy = false,
  onFeedbackUp,
  onFeedbackDown,
  onOpenSaveRecipe,
}: TopAppBarProps) {
  const [downOpen, setDownOpen] = useState(false);
  const [downReason, setDownReason] = useState("");
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!downOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setDownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [downOpen]);

  return (
    <header className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#232732] bg-[#161920] px-2.5 text-[#ECEEF2] select-none">
      {/* Left: Back icon-only + Inline Editable Title + Technical Spec Badge */}
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/dashboard"
          title="Kembali ke Dashboard"
          aria-label="Kembali ke Dashboard"
          className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#232732] bg-[#12141A] text-[#7C8394] transition-colors hover:border-white/25 hover:text-[#ECEEF2]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </Link>

        <div className="h-5 w-px bg-[#232732]" />

        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          aria-label="Judul proyek"
          className="font-display min-w-[110px] max-w-[200px] truncate border border-transparent bg-transparent px-2 py-1 text-xs font-bold text-[#ECEEF2] hover:border-[#232732] focus:border-[#E6FF2A]/60 focus:bg-[#0B0C0F] focus:outline-none sm:text-sm"
        />

        <span className="font-mono-tabular hidden shrink-0 border border-[#232732] bg-[#0B0C0F] px-2 py-0.5 text-[10px] font-medium text-[#7C8394] md:inline-block">
          {width}×{height} · {fps}fps
        </span>
      </div>

      {/* Center: Save status + Undo / Redo */}
      <div className="hidden items-center gap-2 xl:flex">
        <div className="flex items-center border border-[#232732] bg-[#12141A]">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="flex h-7 w-8 items-center justify-center text-[#ECEEF2] transition-colors hover:bg-[#1E222C] disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <div className="h-4 w-px bg-[#232732]" />
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="flex h-7 w-8 items-center justify-center text-[#ECEEF2] transition-colors hover:bg-[#1E222C] disabled:opacity-30"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em]">
          {saving ? (
            <span className="text-[#E6FF2A]">Menyimpan...</span>
          ) : hasUnsavedChanges ? (
            <span className="inline-flex items-center gap-1.5 text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Belum disimpan
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#7C8394]">
              <Check className="h-3 w-3 text-emerald-400" />
              {justSaved ? "Tersimpan" : "Tersimpan"}
            </span>
          )}
        </div>
      </div>

      {/* Right: AI Feedback & Save Style + Quota + Reset + Save + Sharp Export CTA */}
      <div className="flex shrink-0 items-center gap-1.5">
        {showRecipeFeedback && (
          <div
            ref={popoverRef}
            className="relative flex items-center border border-[#232732] bg-[#0B0C0F]"
          >
            <button
              type="button"
              onClick={onFeedbackUp}
              disabled={feedbackBusy || feedbackSubmitted !== null}
              title="Hasil bagus — simpan ke memori kualitas AI"
              aria-label="Rating bagus untuk memori AI"
              className={cn(
                "flex h-8 w-8 items-center justify-center transition-colors disabled:cursor-default",
                feedbackSubmitted === "UP" || feedbackSubmitted === "SAVE_STYLE"
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "text-[#7C8394] hover:bg-[#161920] hover:text-emerald-400 disabled:opacity-40"
              )}
            >
              {feedbackBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ThumbsUp className="h-3.5 w-3.5" />
              )}
            </button>

            <div className="h-4 w-px bg-[#232732]" />

            <button
              type="button"
              onClick={() => setDownOpen((prev) => !prev)}
              disabled={feedbackBusy || feedbackSubmitted !== null}
              title="Kurang cocok — tandai agar AI tidak mengulang pola ini"
              aria-label="Rating kurang cocok"
              className={cn(
                "flex h-8 w-8 items-center justify-center transition-colors disabled:cursor-default",
                feedbackSubmitted === "DOWN"
                  ? "bg-red-500/15 text-red-400"
                  : "text-[#7C8394] hover:bg-[#161920] hover:text-red-400 disabled:opacity-40"
              )}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            <div className="h-4 w-px bg-[#232732]" />

            <button
              type="button"
              onClick={onOpenSaveRecipe}
              disabled={feedbackBusy || feedbackSubmitted !== null}
              title="Simpan Gaya & Resep ini ke Memori AI"
              className={cn(
                "inline-flex h-8 items-center gap-1.5 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors",
                feedbackSubmitted === "SAVE_STYLE"
                  ? "bg-[#E6FF2A]/15 text-[#E6FF2A]"
                  : "text-[#ECEEF2] hover:bg-[#161920] hover:text-[#E6FF2A] disabled:opacity-45"
              )}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {feedbackSubmitted === "SAVE_STYLE"
                  ? "Gaya Tersimpan"
                  : "Simpan Gaya"}
              </span>
            </button>

            {/* ThumbsDown Optional Reason Popover */}
            {downOpen && (
              <div className="absolute right-0 top-10 z-50 w-72 border border-[#2E3342] bg-[#0B0C0F] p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#ECEEF2]">
                    ALASAN KURANG COCOK
                  </span>
                  <button
                    type="button"
                    onClick={() => setDownOpen(false)}
                    className="text-[#7C8394] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_DOWN_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setDownReason(reason)}
                      className={cn(
                        "border px-2 py-1 font-mono text-[10px] transition-colors",
                        downReason === reason
                          ? "border-red-400/70 bg-red-500/15 text-red-200"
                          : "border-[#232732] bg-[#12141A] text-[#7C8394] hover:border-white/25 hover:text-white"
                      )}
                    >
                      {reason}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={downReason}
                  onChange={(e) => setDownReason(e.target.value)}
                  placeholder="Catatan singkat (opsional)..."
                  className="mt-2.5 w-full border border-[#232732] bg-[#12141A] px-2.5 py-1.5 text-[11px] text-white placeholder:text-[#5B6070] focus:border-red-400/70 focus:outline-none"
                />

                <div className="mt-2.5 flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDownOpen(false)}
                    className="border border-[#232732] bg-[#12141A] px-2.5 py-1 font-mono text-[10px] uppercase text-[#7C8394] hover:text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDownOpen(false);
                      onFeedbackDown?.(downReason.trim());
                      setDownReason("");
                    }}
                    className="bg-red-500 px-3 py-1 font-mono text-[10px] font-bold uppercase text-white hover:bg-red-600"
                  >
                    Kirim Feedback
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <Link
          href="/billing"
          title="Sisa kuota render MP4"
          className="font-mono-tabular hidden h-8 items-center border border-[#232732] bg-[#0B0C0F] px-2.5 text-[11px] text-[#7C8394] transition-colors hover:border-white/25 hover:text-white sm:inline-flex"
        >
          Kuota: <span className="ml-1 font-bold text-[#ECEEF2]">{quotaLeft}</span>
        </Link>

        <button
          type="button"
          onClick={onReset}
          title="Reset semua slot ke default"
          className="inline-flex h-8 items-center gap-1.5 border border-[#232732] bg-[#12141A] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7C8394] transition-colors hover:border-white/25 hover:text-[#ECEEF2]"
        >
          <RotateCcw className="h-3 w-3" />
          <span className="hidden xl:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          title="Simpan proyek (Ctrl+S)"
          className="inline-flex h-8 items-center gap-1.5 border border-[#232732] bg-[#12141A] px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#ECEEF2] transition-colors hover:border-white/30 hover:bg-[#1B1F29] disabled:opacity-45"
        >
          <Save className="h-3 w-3" />
          <span className="hidden sm:inline">Simpan</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex h-8 items-center gap-1.5 bg-[#E6FF2A] px-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#07080A] transition-colors hover:bg-[#D4F018]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>
            {activeRenderPercent !== null
              ? `Export ${activeRenderPercent}%`
              : "Export"}
          </span>
        </button>
      </div>
    </header>
  );
}
