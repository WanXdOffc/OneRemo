"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Download,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
} from "lucide-react";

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
}: TopAppBarProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#232732] bg-[#161920] px-2.5 text-[#ECEEF2] select-none">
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
          className="font-display min-w-[110px] max-w-[220px] truncate border border-transparent bg-transparent px-2 py-1 text-xs font-bold text-[#ECEEF2] hover:border-[#232732] focus:border-[#E6FF2A]/60 focus:bg-[#0B0C0F] focus:outline-none sm:text-sm"
        />

        <span className="font-mono-tabular hidden shrink-0 border border-[#232732] bg-[#0B0C0F] px-2 py-0.5 text-[10px] font-medium text-[#7C8394] md:inline-block">
          {width}×{height} · {fps}fps
        </span>
      </div>

      {/* Center: Save status + Undo / Redo */}
      <div className="hidden items-center gap-2 lg:flex">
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

      {/* Right: Quota + Reset + Save + Sharp Export CTA */}
      <div className="flex shrink-0 items-center gap-1.5">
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
