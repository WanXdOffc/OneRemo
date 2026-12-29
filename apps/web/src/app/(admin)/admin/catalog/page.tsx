"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  RefreshCw,
  Search,
  Sliders,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  type AdminRecipeItem,
  type RecipeStatus,
  type TemplateCategory,
  type TemplateDetail,
  type TemplateStatus,
} from "@/lib/api";
import { formatIdr } from "@/lib/format";
import { cn } from "@/lib/utils";

const CATEGORIES: TemplateCategory[] = [
  "LYRICS",
  "SHOWCASE",
  "VELOCITY",
  "MINIMALIST",
  "PROMO",
];

export default function AdminCatalogAndMemoryPage() {
  const [subTab, setSubTab] = useState<"templates" | "recipes">("templates");
  const [q, setQ] = useState("");
  const [tplStatusFilter, setTplStatusFilter] = useState<"" | TemplateStatus>("");
  const [recipeStatusFilter, setRecipeStatusFilter] = useState<"" | RecipeStatus>("");

  const [templates, setTemplates] = useState<TemplateDetail[]>([]);
  const [recipes, setRecipes] = useState<AdminRecipeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Edit Template Modal
  const [editingTpl, setEditingTpl] = useState<TemplateDetail | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCategory, setEditCategory] = useState<TemplateCategory>("SHOWCASE");
  const [editPrice, setEditPrice] = useState(0);
  const [editOriginalPrice, setEditOriginalPrice] = useState("");
  const [editPublic, setEditPublic] = useState(true);
  const [editFeatured, setEditFeatured] = useState(false);
  const [editStatus, setEditStatus] = useState<TemplateStatus>("PUBLISHED");
  const [editSortOrder, setEditSortOrder] = useState(0);
  const [saving, setSaving] = useState(false);

  // Score edits for recipes
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "recipes") {
        setSubTab("recipes");
      }
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.admin.listTemplates({
        status: tplStatusFilter || undefined,
        q: q.trim() || undefined,
        limit: 100,
      });
      setTemplates(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat katalog template.");
    } finally {
      setLoading(false);
    }
  }, [tplStatusFilter, q]);

  const loadRecipes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.admin.listRecipes({
        status: recipeStatusFilter || undefined,
        q: q.trim() || undefined,
        limit: 100,
      });
      setRecipes(data);
      const nextDrafts: Record<string, string> = {};
      for (const r of data) {
        nextDrafts[r.id] = String(r.quality_score);
      }
      setScoreDrafts(nextDrafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat memori resep pgvector.");
    } finally {
      setLoading(false);
    }
  }, [recipeStatusFilter, q]);

  useEffect(() => {
    if (subTab === "templates") void loadTemplates();
    else void loadRecipes();
  }, [subTab, loadTemplates, loadRecipes]);

  const openEditTemplate = (t: TemplateDetail) => {
    setEditingTpl(t);
    setEditTitle(t.title);
    setEditDesc(t.description);
    setEditCategory(t.category);
    setEditPrice(t.price_idr);
    setEditOriginalPrice(
      t.original_price_idr != null ? String(t.original_price_idr) : ""
    );
    setEditPublic(t.is_public_store);
    setEditFeatured(Boolean(t.is_featured));
    setEditStatus(t.status || "PUBLISHED");
    setEditSortOrder(t.sort_order ?? 0);
  };

  const handleSaveTemplate = async () => {
    if (!editingTpl) return;
    setSaving(true);
    setError(null);
    try {
      await api.admin.updateTemplate(editingTpl.id, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        category: editCategory,
        price_idr: Math.max(0, Number(editPrice) || 0),
        original_price_idr: editOriginalPrice.trim()
          ? Math.max(0, Number(editOriginalPrice) || 0)
          : null,
        is_public_store: editPublic,
        is_featured: editFeatured,
        status: editStatus,
        sort_order: Number(editSortOrder) || 0,
      });
      setEditingTpl(null);
      setToast("Template berhasil diperbarui.");
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui template.");
    } finally {
      setSaving(false);
    }
  };

  const quickToggleStatus = async (tpl: TemplateDetail) => {
    const nextStatus: TemplateStatus =
      tpl.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    try {
      await api.admin.updateTemplate(tpl.id, { status: nextStatus });
      setToast(`${tpl.title} -> ${nextStatus}`);
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status template.");
    }
  };

  const quickToggleFeatured = async (tpl: TemplateDetail) => {
    try {
      await api.admin.updateTemplate(tpl.id, { is_featured: !tpl.is_featured });
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah badge Featured.");
    }
  };

  const handleArchiveOrDeleteTemplate = async (
    tpl: TemplateDetail,
    hardDelete: boolean
  ) => {
    if (hardDelete && !window.confirm(`Hapus permanen template "${tpl.title}"?`)) {
      return;
    }
    try {
      if (hardDelete) {
        await api.admin.deleteTemplate(tpl.id);
        setToast(`Template "${tpl.title}" dihapus.`);
      } else {
        await api.admin.updateTemplate(tpl.id, {
          status: "ARCHIVED",
          is_public_store: false,
        });
        setToast(`Template "${tpl.title}" diarsipkan.`);
      }
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses template.");
    }
  };

  const handleUpdateRecipe = async (
    recipeId: string,
    patch: { status?: RecipeStatus; quality_score?: number }
  ) => {
    try {
      await api.admin.updateRecipe(recipeId, patch);
      setToast("Resep AI pgvector diperbarui.");
      await loadRecipes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui resep.");
    }
  };

  const handleDeleteRecipe = async (recipe: AdminRecipeItem) => {
    if (!window.confirm(`Hapus permanen resep "${recipe.title}" dari pgvector?`)) {
      return;
    }
    try {
      await api.admin.deleteRecipe(recipe.id);
      setToast(`Resep "${recipe.title}" dihapus dari memori AI.`);
      await loadRecipes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus resep.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E6FF2A]">
            03 // STORE &amp; VECTOR MEMORY
          </p>
          <h1 className="font-brutal mt-2 text-3xl font-extrabold uppercase tracking-[-0.04em] text-[#F4F5F7]">
            Katalog &amp; Memori AI.
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("templates")}
            className={cn(
              "h-9 border px-4 font-mono text-[11px] font-bold uppercase tracking-[0.08em]",
              subTab === "templates"
                ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                : "border-white/[0.12] bg-[#0F1115] text-[#8A909E] hover:text-white"
            )}
          >
            Katalog Template
          </button>
          <button
            type="button"
            onClick={() => setSubTab("recipes")}
            className={cn(
              "h-9 border px-4 font-mono text-[11px] font-bold uppercase tracking-[0.08em]",
              subTab === "recipes"
                ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                : "border-white/[0.12] bg-[#0F1115] text-[#8A909E] hover:text-white"
            )}
          >
            Memori Resep AI (pgvector)
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 font-mono text-xs text-emerald-300">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Search & Filter */}
      <div className="grid grid-cols-1 gap-3 border border-white/[0.08] bg-[#0F1115] p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8A909E]" />
          <input
            type="text"
            placeholder={
              subTab === "templates"
                ? "Cari judul atau slug template..."
                : "Cari judul, style, atau deskripsi resep..."
            }
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-9 w-full border border-white/[0.12] bg-[#07080A] pl-9 pr-3 text-xs text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-[#E6FF2A] focus:outline-none"
          />
        </div>

        {subTab === "templates" ? (
          <select
            value={tplStatusFilter}
            onChange={(e) =>
              setTplStatusFilter(e.target.value as "" | TemplateStatus)
            }
            className="h-9 border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
          >
            <option value="">SEMUA STATUS</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="DRAFT">DRAFT</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        ) : (
          <select
            value={recipeStatusFilter}
            onChange={(e) =>
              setRecipeStatusFilter(e.target.value as "" | RecipeStatus)
            }
            className="h-9 border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
          >
            <option value="">SEMUA STATUS</option>
            <option value="VERIFIED">VERIFIED</option>
            <option value="CANDIDATE">CANDIDATE</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        )}

        <button
          type="button"
          onClick={() =>
            subTab === "templates" ? void loadTemplates() : void loadRecipes()
          }
          className="inline-flex h-9 items-center justify-center gap-2 border border-white/[0.12] bg-[#07080A] font-mono text-[11px] uppercase text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang
        </button>
      </div>

      {/* SUB-TAB 1: TEMPLATES */}
      {subTab === "templates" && (
        <div className="border border-white/[0.08] bg-[#0F1115]">
          {loading ? (
            <div className="p-12 text-center font-mono text-xs text-[#8A909E]">
              MEMUAT TEMPLATE...
            </div>
          ) : templates.length === 0 ? (
            <div className="p-12 text-center font-mono text-xs text-[#8A909E]">
              TIDAK ADA TEMPLATE.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#0B0D11] font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                    <th className="px-4 py-3">Template</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Harga</th>
                    <th className="px-4 py-3">Status &amp; Featured</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {templates.map((tpl) => (
                    <tr key={tpl.id} className="hover:bg-[#161921]/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#F4F5F7]">{tpl.title}</p>
                        <p className="font-mono text-[10px] text-[#8A909E]">
                          /{tpl.slug} · ORDER #{tpl.sort_order ?? 0} ·{" "}
                          {tpl.is_public_store ? "STORE" : "PRIVATE"}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] uppercase text-[#8A909E]">
                        {tpl.category}
                      </td>
                      <td className="font-mono-tabular px-4 py-3">
                        <span className="font-bold text-[#F4F5F7]">
                          {formatIdr(tpl.price_idr)}
                        </span>
                        {tpl.original_price_idr ? (
                          <span className="ml-2 text-[10px] text-[#5C6270] line-through">
                            {formatIdr(tpl.original_price_idr)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void quickToggleStatus(tpl)}
                            className={cn(
                              "border px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                              tpl.status === "PUBLISHED"
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                : tpl.status === "DRAFT"
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                  : "border-white/[0.12] bg-[#07080A] text-[#8A909E]"
                            )}
                          >
                            {tpl.status || "PUBLISHED"}
                          </button>

                          <button
                            type="button"
                            onClick={() => void quickToggleFeatured(tpl)}
                            className={cn(
                              "border px-2 py-0.5 font-mono text-[10px] uppercase",
                              tpl.is_featured
                                ? "border-[#E6FF2A] bg-[#E6FF2A] font-bold text-[#07080A]"
                                : "border-white/[0.12] bg-[#07080A] text-[#8A909E] hover:text-white"
                            )}
                          >
                            {tpl.is_featured ? "FEATURED" : "STANDARD"}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditTemplate(tpl)}
                            className="inline-flex h-7 items-center gap-1 border border-white/[0.14] bg-[#07080A] px-2.5 font-mono text-[10px] uppercase text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                          >
                            <Sliders className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleArchiveOrDeleteTemplate(tpl, false)
                            }
                            className="inline-flex h-7 items-center border border-white/[0.12] bg-[#07080A] px-2 font-mono text-[10px] uppercase text-[#8A909E] hover:text-amber-300"
                          >
                            Arsip
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleArchiveOrDeleteTemplate(tpl, true)
                            }
                            title="Hapus permanen"
                            className="flex h-7 w-7 items-center justify-center border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: AI MEMORY PGVECTOR RECIPES */}
      {subTab === "recipes" && (
        <div className="border border-white/[0.08] bg-[#0F1115]">
          {loading ? (
            <div className="p-12 text-center font-mono text-xs text-[#8A909E]">
              MEMUAT MEMORI RESEP PGVECTOR...
            </div>
          ) : recipes.length === 0 ? (
            <div className="p-12 text-center font-mono text-xs text-[#8A909E]">
              TIDAK ADA RESEP AI DITEMUKAN.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#0B0D11] font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                    <th className="px-4 py-3">Resep &amp; Style</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Pin Skor Kualitas</th>
                    <th className="px-4 py-3">Vote / Pakai</th>
                    <th className="px-4 py-3 text-right">Kurasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {recipes.map((r) => (
                    <tr key={r.id} className="hover:bg-[#161921]/60">
                      <td className="max-w-md px-4 py-3">
                        <p className="font-semibold text-[#F4F5F7]">{r.title}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-[#E6FF2A]">
                          {r.primary_style} · {r.recipe_type}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[11px] text-[#8A909E]">
                          {r.visual_description}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "border px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                            r.status === "VERIFIED"
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              : r.status === "REJECTED"
                                ? "border-red-500/40 bg-red-500/15 text-red-400"
                                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                          )}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.5"
                            value={scoreDrafts[r.id] ?? String(r.quality_score)}
                            onChange={(e) =>
                              setScoreDrafts((prev) => ({
                                ...prev,
                                [r.id]: e.target.value,
                              }))
                            }
                            className="font-mono-tabular h-7 w-16 border border-white/[0.14] bg-[#07080A] px-2 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateRecipe(r.id, {
                                quality_score:
                                  Number(scoreDrafts[r.id]) || r.quality_score,
                              })
                            }
                            className="h-7 border border-white/[0.14] bg-[#07080A] px-2 font-mono text-[9px] uppercase text-[#8A909E] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                          >
                            Pin
                          </button>
                        </div>
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[11px] text-[#8A909E]">
                        <span className="text-emerald-400">+{r.upvotes}</span> /{" "}
                        <span className="text-red-400">-{r.downvotes}</span> ·{" "}
                        <span className="text-[#F4F5F7]">{r.usage_count}x</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateRecipe(r.id, {
                                status: "VERIFIED",
                                quality_score: Math.max(r.quality_score, 5.0),
                              })
                            }
                            className="h-7 border border-emerald-500/40 bg-emerald-500/10 px-2.5 font-mono text-[10px] font-bold uppercase text-emerald-300 hover:bg-emerald-500/20"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateRecipe(r.id, {
                                status: "REJECTED",
                              })
                            }
                            className="h-7 border border-amber-500/40 bg-amber-500/10 px-2.5 font-mono text-[10px] font-bold uppercase text-amber-300 hover:bg-amber-500/20"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteRecipe(r)}
                            title="Hapus resep"
                            className="flex h-7 w-7 items-center justify-center border border-red-500/35 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Edit Template Modal */}
      {editingTpl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg border border-white/[0.12] bg-[#0F1115] p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6FF2A]">
                  EDIT TEMPLATE KATALOG
                </p>
                <p className="font-mono text-xs text-[#8A909E]">
                  /{editingTpl.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTpl(null)}
                className="text-[#8A909E] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                  Judul Template
                </span>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                  Deskripsi
                </span>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full border border-white/[0.12] bg-[#07080A] p-2.5 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                    Kategori
                  </span>
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as TemplateCategory)
                    }
                    className="h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                    Status Publikasi
                  </span>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as TemplateStatus)
                    }
                    className="h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7]"
                  >
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                    Harga (IDR)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="font-mono-tabular h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 text-xs text-[#F4F5F7]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                    Harga Coret
                  </span>
                  <input
                    type="number"
                    min={0}
                    placeholder="Opsional"
                    value={editOriginalPrice}
                    onChange={(e) => setEditOriginalPrice(e.target.value)}
                    className="font-mono-tabular h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 text-xs text-[#F4F5F7]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                    Urutan Tampil
                  </span>
                  <input
                    type="number"
                    value={editSortOrder}
                    onChange={(e) => setEditSortOrder(Number(e.target.value))}
                    className="font-mono-tabular h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 text-xs text-[#F4F5F7]"
                  />
                </label>
              </div>

              <div className="flex items-center gap-6 pt-1 font-mono text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editPublic}
                    onChange={(e) => setEditPublic(e.target.checked)}
                    className="accent-[#E6FF2A]"
                  />
                  <span>Tampil di Store Publik</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editFeatured}
                    onChange={(e) => setEditFeatured(e.target.checked)}
                    className="accent-[#E6FF2A]"
                  />
                  <span>Featured / Terlaris</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingTpl(null)}
                  className="h-9 border border-white/[0.14] px-4 font-mono text-xs uppercase text-[#8A909E] hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveTemplate()}
                  className="inline-flex h-9 items-center gap-1.5 bg-[#E6FF2A] px-5 font-mono text-xs font-bold uppercase text-[#07080A] hover:bg-[#D4F018] disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
