"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal, Sparkles } from "lucide-react";
import {
  api,
  type StoreFilterCategory,
  type TemplateSummary,
} from "@/lib/api";
import { matchesStoreFilter } from "@/lib/format";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { TemplateCard } from "@/components/layout/template-card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const CATEGORIES: { value: StoreFilterCategory; label: string }[] = [
  { value: "ALL", label: "ALL" },
  { value: "LYRICS", label: "LYRICS" },
  { value: "VELOCITY", label: "VELOCITY" },
  { value: "CODE", label: "CODE" },
  { value: "SHOWCASE", label: "SHOWCASE" },
];

export default function StorePage() {
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<StoreFilterCategory>("ALL");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api.store
      .list()
      .then((data) => {
        if (mounted) {
          setTemplates(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat katalog Store dari backend API."
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (!matchesStoreFilter(tpl, category)) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.slug.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      );
    });
  }, [templates, category, query]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 md:flex-row md:items-end">
          <div>
            <Badge variant="default" className="mb-3 gap-1">
              <Sparkles className="h-3 w-3" />
              TEMPLATE STORE
            </Badge>
            <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
              Katalog Motion Graphics 60fps
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Semua template siap diedit real-time di Web Studio (ganti foto,
              lirik, potongan kode VS Code, frame HP, warna tema, &amp; audio).
              Arahkan kursor ke kartu untuk live preview.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, gaya, atau slug..."
              className="pl-9"
              aria-label="Cari template"
            />
          </div>
        </div>

        {/* Category Filters */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Kategori:
            </span>
            {CATEGORIES.map((cat) => {
              const active = category === cat.value;
              const count = templates.filter((t) =>
                matchesStoreFilter(t, cat.value)
              ).length;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "border-[#141413] bg-[#141413] text-[#F8F7F4]"
                      : "border-border bg-surface text-muted-foreground hover:border-[#CFCBC2] hover:text-foreground"
                  )}
                >
                  <span>{cat.label}</span>
                  <span
                    className={cn(
                      "font-mono-tabular rounded-full px-1.5 py-0.2 text-[10px]",
                      active
                        ? "bg-white/15 text-white"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="font-mono-tabular text-xs text-muted-foreground">
            Menampilkan {filteredTemplates.length} dari {templates.length}{" "}
            template
          </p>
        </div>

        {/* Grid */}
        {error && (
          <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            <p className="font-semibold">Tidak dapat terhubung ke Store API</p>
            <p className="mt-1 text-xs opacity-90">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="aspect-[9/16] w-full rounded-xl" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="mt-12 rounded-xl border border-dashed border-border bg-surface py-16 text-center">
            <p className="font-display text-lg font-semibold text-foreground">
              Tidak ada template yang cocok
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Coba ganti filter kategori atau kata kunci pencarian Anda.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredTemplates.map((tpl) => (
              <TemplateCard key={tpl.id} template={tpl} />
            ))}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
