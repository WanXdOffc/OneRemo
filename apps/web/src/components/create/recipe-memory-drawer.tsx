"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Database, Loader2, Search, X } from "lucide-react";
import { api, type RecipeMemoryItem } from "@/lib/api";

export interface RecipeMemoryDrawerProps {
  open: boolean;
  onClose: () => void;
  highlightedIds?: string[];
}

export function RecipeMemoryDrawer({
  open,
  onClose,
  highlightedIds = [],
}: RecipeMemoryDrawerProps) {
  const [items, setItems] = useState<RecipeMemoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadRecipes = useCallback(async (searchText?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.recipes.listMemory({
        q: searchText?.trim() || undefined,
        limit: 40,
      });
      setItems(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar Memori Resep AI."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadRecipes();
  }, [open, loadRecipes]);

  if (!open) return null;

  const highlightSet = new Set(highlightedIds);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#232732] bg-[#0B0C0F] text-[#ECEEF2] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232732] bg-[#161920] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-[#E6FF2A]" />
            <div>
              <h2 className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-white">
                MEMORI RESEP AI (PGVECTOR)
              </h2>
              <p className="font-mono text-[10px] text-[#7C8394]">
                Resep terverifikasi yang dipelajari &amp; diadaptasi oleh AI Motion Director
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup drawer memori"
            className="flex h-8 w-8 items-center justify-center border border-[#232732] bg-[#12141A] text-[#7C8394] hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Semantic Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadRecipes(query);
          }}
          className="flex items-center gap-2 border-b border-[#232732] bg-[#12141A] px-5 py-3"
        >
          <div className="flex flex-1 items-center gap-2 border border-[#232732] bg-[#0B0C0F] px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-[#7C8394]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari semantik (misal: scrapbook polaroid, jj whip, vscode)..."
              className="w-full bg-transparent text-xs text-white placeholder:text-[#5B6070] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-8 bg-[#E6FF2A] px-3 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#07080A] hover:bg-[#D4F018]"
          >
            Cari
          </button>
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                void loadRecipes("");
              }}
              className="h-8 border border-[#232732] bg-[#0B0C0F] px-2.5 font-mono text-[10px] uppercase text-[#7C8394] hover:text-white"
            >
              Reset
            </button>
          )}
        </form>

        {/* Body */}
        <div className="studio-scroll flex-1 space-y-2.5 overflow-y-auto p-5">
          {error && (
            <div className="border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-[#7C8394]">
              <Loader2 className="h-6 w-6 animate-spin text-[#E6FF2A]" />
              <span className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                MEMUAT VEKTOR MEMORI...
              </span>
            </div>
          ) : items.length === 0 ? (
            <div className="border border-dashed border-[#232732] p-8 text-center font-mono text-xs text-[#7C8394]">
              Belum ada resep terverifikasi yang cocok.
            </div>
          ) : (
            items.map((item) => {
              const wasRecalled = highlightSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className={
                    wasRecalled
                      ? "border border-[#E6FF2A]/60 bg-[#E6FF2A]/[0.04] p-3.5"
                      : "border border-[#232732] bg-[#12141A] p-3.5"
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display truncate text-sm font-bold text-white">
                          {item.title}
                        </h3>
                        {wasRecalled && (
                          <span className="bg-[#E6FF2A] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#07080A]">
                            RECALLED
                          </span>
                        )}
                        {item.uses_freeform_canvas && (
                          <span className="border border-[#E6FF2A]/50 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#E6FF2A]">
                            FREEFORM
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-[#7C8394]">
                        {item.primary_style} · {item.recipe_type}
                      </p>
                    </div>

                    <div className="shrink-0 text-right font-mono-tabular text-[10px]">
                      <div className="font-bold text-[#E6FF2A]">
                        SCORE {item.quality_score.toFixed(1)}
                      </div>
                      <div className="text-[#7C8394]">
                        {item.usage_count}x dipakai
                      </div>
                      {item.similarity_score !== null && (
                        <div className="text-emerald-400">
                          SIM {(item.similarity_score * 100).toFixed(0)}%
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-[#A1A7B5]">
                    {item.visual_description}
                  </p>

                  {item.tags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {item.tags.slice(0, 8).map((tag) => (
                        <span
                          key={tag}
                          className="border border-[#232732] bg-[#0B0C0F] px-1.5 py-0.5 font-mono text-[9px] text-[#8A909E]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#232732] bg-[#161920] px-5 py-2.5 font-mono text-[10px] text-[#7C8394]">
          <span>TOTAL VERIFIED: {items.length}</span>
          <span>RANKING: 75% COSINE + 25% QUALITY</span>
        </div>
      </div>
    </div>
  );
}
