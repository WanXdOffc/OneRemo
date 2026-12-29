"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  BookmarkPlus,
  Check,
  Layers,
  Loader2,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { api, type RecipeFeedbackResponse } from "@/lib/api";

const SUGGESTED_TAGS = [
  "jj",
  "smooth",
  "freeform",
  "editorial",
  "lyrics",
  "scrapbook",
  "cinematic",
  "vhs",
];

export interface SaveRecipeModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  blueprint: MotionTemplateBlueprint;
  customProps: CustomBlueprintProps;
  onSaved: (resp: RecipeFeedbackResponse) => void;
}

export function SaveRecipeModal({
  open,
  onClose,
  projectId,
  projectTitle,
  blueprint,
  customProps,
  onSaved,
}: SaveRecipeModalProps) {
  const [recipeTitle, setRecipeTitle] = useState(projectTitle);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const modules = Array.from(new Set(blueprint.scenes.map((s) => s.module)));
    const usesFreeform = modules.includes("FREEFORM_MOTION_CANVAS");
    const fontHeading =
      customProps.theme?.fontHeading ?? blueprint.theme.fontHeading;
    const fontBody = customProps.theme?.fontBody ?? blueprint.theme.fontBody;
    const colorGrade = customProps.colorGrade ?? blueprint.colorGrade ?? "none";
    return {
      sceneCount: blueprint.scenes.length,
      modules,
      usesFreeform,
      fontHeading,
      fontBody,
      colorGrade,
    };
  }, [blueprint, customProps]);

  useEffect(() => {
    if (!open) return;
    setRecipeTitle(projectTitle || blueprint.meta.title);
    const initialTags: string[] = [];
    if (summary.usesFreeform) initialTags.push("freeform");
    if (
      summary.modules.some(
        (m) => m === "PHOTO_VELOCITY_CUT" || m === "JJ_MULTICAM_VELOCITY"
      )
    ) {
      initialTags.push("jj");
    }
    if (
      summary.modules.some(
        (m) =>
          m === "SCRAPBOOK_COLLAGE_JOURNEY" ||
          m === "POLAROID_TABLE_SHOWCASE" ||
          m === "NEWSPAPER_MAGAZINE_COLLAGE"
      )
    ) {
      initialTags.push("editorial");
    }
    if (initialTags.length === 0) initialTags.push("smooth");
    setTags(initialTags);
    setTagInput("");
    setNote("");
    setError(null);
  }, [open, projectTitle, blueprint.meta.title, summary.usesFreeform, summary.modules]);

  if (!open) return null;

  const addTag = (raw: string) => {
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28);
    if (!cleaned || tags.includes(cleaned) || tags.length >= 12) return;
    setTags((prev) => [...prev, cleaned]);
  };

  const removeTag = (t: string) => {
    setTags((prev) => prev.filter((item) => item !== t));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipeTitle.trim()) {
      setError("Nama gaya / resep wajib diisi.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const resp = await api.recipes.submitFeedback(projectId, {
        rating: "SAVE_STYLE",
        custom_title: recipeTitle.trim(),
        tags,
        note: note.trim() || undefined,
      });
      onSaved(resp);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan gaya ke Memori AI."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-lg border border-[#232732] bg-[#0B0C0F] text-[#ECEEF2] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232732] bg-[#161920] px-4 py-3">
          <div className="flex items-center gap-2">
            <BookmarkPlus className="h-4 w-4 text-[#E6FF2A]" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em]">
              SIMPAN GAYA KE MEMORI AI
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup modal"
            className="flex h-7 w-7 items-center justify-center text-[#7C8394] hover:bg-[#1E222C] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Name Input */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7C8394]">
              Nama Gaya / Resep
            </label>
            <input
              type="text"
              value={recipeTitle}
              onChange={(e) => setRecipeTitle(e.target.value)}
              placeholder="Contoh: Velocity Whip + Glass Caption"
              maxLength={160}
              className="w-full border border-[#232732] bg-[#12141A] px-3 py-2 text-xs text-white placeholder:text-[#5B6070] focus:border-[#E6FF2A] focus:outline-none"
            />
          </div>

          {/* Tags Chips + Input */}
          <div className="space-y-2">
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7C8394]">
              Tags ({tags.length}/12)
            </label>

            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 border border-[#E6FF2A]/50 bg-[#E6FF2A]/10 px-2 py-0.5 font-mono text-[10px] text-[#E6FF2A]"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => removeTag(t)}
                    aria-label={`Hapus tag ${t}`}
                    className="hover:text-white"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag(tagInput);
                    setTagInput("");
                  }
                }}
                placeholder="Tambah tag (Enter)..."
                className="flex-1 border border-[#232732] bg-[#12141A] px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-[#5B6070] focus:border-[#E6FF2A] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  addTag(tagInput);
                  setTagInput("");
                }}
                className="inline-flex items-center gap-1 border border-[#232732] bg-[#161920] px-2.5 font-mono text-[10px] uppercase text-[#ECEEF2] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              {SUGGESTED_TAGS.filter((s) => !tags.includes(s)).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addTag(s)}
                  className="border border-[#232732] bg-[#12141A] px-2 py-0.5 font-mono text-[9px] text-[#7C8394] hover:border-white/25 hover:text-[#ECEEF2]"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Short Note */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7C8394]">
              Catatan Teknik (Opsional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Cocok untuk beat 124 BPM dengan transisi sunlight flare"
              maxLength={300}
              className="w-full border border-[#232732] bg-[#12141A] px-3 py-1.5 text-xs text-white placeholder:text-[#5B6070] focus:border-[#E6FF2A] focus:outline-none"
            />
          </div>

          {/* Read-Only Technical Telemetry Summary */}
          <div className="space-y-2.5 border border-[#232732] bg-[#12141A] p-3 font-mono text-[10px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.1em] text-[#7C8394]">
                <Layers className="h-3 w-3 text-[#E6FF2A]" />
                RINGKASAN TEKNIS RESEP
              </span>
              {summary.usesFreeform && (
                <span className="border border-[#E6FF2A]/60 bg-[#E6FF2A]/15 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.08em] text-[#E6FF2A]">
                  FREEFORM ENGINE
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-px bg-[#232732]">
              <div className="bg-[#0B0C0F] p-2">
                <span className="block text-[8px] text-[#7C8394]">SCENES</span>
                <span className="font-mono-tabular text-[#ECEEF2]">
                  {summary.sceneCount} BABAK
                </span>
              </div>
              <div className="bg-[#0B0C0F] p-2">
                <span className="block text-[8px] text-[#7C8394]">FONTS</span>
                <span className="block truncate text-[#ECEEF2]">
                  {summary.fontHeading}
                </span>
              </div>
              <div className="bg-[#0B0C0F] p-2">
                <span className="block text-[8px] text-[#7C8394]">GRADE</span>
                <span className="block truncate text-[#ECEEF2]">
                  {summary.colorGrade}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 pt-0.5">
              {summary.modules.map((mod) => (
                <span
                  key={mod}
                  className="border border-[#232732] bg-[#0B0C0F] px-1.5 py-0.5 text-[9px] text-[#B5BAC9]"
                >
                  {mod}
                </span>
              ))}
            </div>

            <div className="flex items-start gap-2 border-t border-[#232732] pt-2 text-[10px] text-[#8A909E]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                Foto &amp; audio pribadi Anda otomatis disanitasi sebelum
                disimpan ke memori AI.
              </span>
            </div>
          </div>

          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-[#232732] pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 border border-[#232732] bg-[#12141A] px-4 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7C8394] hover:border-white/25 hover:text-white"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-2 bg-[#E6FF2A] px-4 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#07080A] hover:bg-[#D4F018] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Simpan ke Memori AI
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
