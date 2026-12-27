"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import {
  api,
  type StoreFilterCategory,
  type TemplateSummary,
} from "@/lib/api";
import { matchesStoreFilter } from "@/lib/format";
import { useAuthModal } from "@/components/auth/auth-modal-context";
import {
  CheckoutModal,
  type CheckoutTarget,
} from "@/components/billing/checkout-modal";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { TemplateCard } from "@/components/layout/template-card";
import { useAuth } from "@/components/providers/auth-provider";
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
  const { isAuthenticated, user } = useAuth();
  const { openAuthModal } = useAuthModal();

  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [ownedIds, setOwnedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<StoreFilterCategory>("ALL");
  const [query, setQuery] = useState("");
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );

  const loadOwned = useCallback(async () => {
    if (!isAuthenticated) {
      setOwnedIds(new Set());
      return;
    }
    try {
      const lib = await api.library.list();
      setOwnedIds(new Set(lib.map((item) => item.template.id)));
    } catch {
      // Ignore transient errors
    }
  }, [isAuthenticated]);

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

  useEffect(() => {
    void loadOwned();
  }, [loadOwned]);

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

  const handleBuyTemplate = (tpl: TemplateSummary) => {
    if (!isAuthenticated) {
      openAuthModal({ tab: "login", nextPath: "/store" });
      return;
    }
    setCheckoutTarget({
      kind: "template",
      templateId: tpl.id,
      templateTitle: tpl.title,
      templateSlug: tpl.slug,
      priceIdr: tpl.price_idr,
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E6FF2A]">
              KATALOG // 60FPS MOTION ENGINE
            </p>
            <h1 className="font-brutal mt-2 text-3xl font-extrabold uppercase tracking-[-0.04em] text-foreground sm:text-5xl">
              Katalog Template.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Beli template satuan sekali bayar untuk akses permanen + bonus 5x
              kuota render MP4 60fps. Arahkan kursor ke kartu 9:16 untuk live
              preview.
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
                    "inline-flex items-center gap-1.5 border px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-all",
                    active
                      ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                      : "border-white/[0.1] bg-[#0F1115] text-[#8A909E] hover:border-white/25 hover:text-white"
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
          <div className="mt-8 border border-red-500/35 bg-red-500/10 p-5 text-sm text-red-200">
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
              <TemplateCard
                key={tpl.id}
                template={tpl}
                isOwned={user?.role === "ADMIN" || ownedIds.has(tpl.id)}
                onBuyClick={handleBuyTemplate}
              />
            ))}
          </div>
        )}
      </main>

      <CheckoutModal
        open={checkoutTarget !== null}
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onPaid={() => void loadOwned()}
      />

      <PublicFooter />
    </div>
  );
}
