"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Layers,
  Music,
  Play,
  ShoppingBag,
  Type,
} from "lucide-react";
import { api, type TemplateDetail } from "@/lib/api";
import {
  formatDurationSeconds,
  formatIdr,
  getDisplayCategoryLabel,
} from "@/lib/format";
import { useAuthModal } from "@/components/auth/auth-modal-context";
import {
  CheckoutModal,
  type CheckoutTarget,
} from "@/components/billing/checkout-modal";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { useAuth } from "@/components/providers/auth-provider";
import { DynamicRemotionPlayer } from "@/components/remotion/remotion-player-dynamic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator, Skeleton } from "@/components/ui/separator";

export default function StoreDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const { openAuthModal } = useAuthModal();

  const [detail, setDetail] = useState<TemplateDetail | null>(null);
  const [isOwned, setIsOwned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingProject, setCreatingProject] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(
    null
  );

  const checkOwnership = useCallback(
    async (templateId: string) => {
      if (!isAuthenticated) {
        setIsOwned(false);
        return;
      }
      if (user?.role === "ADMIN") {
        setIsOwned(true);
        return;
      }
      try {
        const library = await api.library.list();
        setIsOwned(library.some((item) => item.template.id === templateId));
      } catch {
        setIsOwned(false);
      }
    },
    [isAuthenticated, user?.role]
  );

  useEffect(() => {
    if (!slug) return;
    let mounted = true;
    setLoading(true);
    api.store
      .detail(slug)
      .then((res) => {
        if (mounted) {
          setDetail(res);
          setError(null);
          void checkOwnership(res.id);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(
            err instanceof Error ? err.message : "Template tidak ditemukan."
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [slug, checkOwnership]);

  const handleOpenInStudio = async () => {
    if (!detail) return;
    if (!isAuthenticated) {
      openAuthModal({ tab: "login", nextPath: `/store/${detail.slug}` });
      return;
    }

    setCreatingProject(true);
    setActionError(null);
    try {
      const project = await api.projects.create({
        template_id: detail.id,
        title: `${detail.title.split("—")[0].trim()} Project`,
        custom_props_json: {},
      });
      router.push(`/studio/${project.id}`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal membuat proyek Studio."
      );
      setCreatingProject(false);
    }
  };

  const handleBuyNow = () => {
    if (!detail) return;
    if (!isAuthenticated) {
      openAuthModal({ tab: "login", nextPath: `/store/${detail.slug}` });
      return;
    }
    setCheckoutTarget({
      kind: "template",
      templateId: detail.id,
      templateTitle: detail.title,
      templateSlug: detail.slug,
      priceIdr: detail.price_idr,
    });
  };

  const blueprint = detail?.blueprint_json;
  const isSquare = blueprint
    ? blueprint.meta.width === blueprint.meta.height
    : false;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            href="/store"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Template Store
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Skeleton className="aspect-[9/16] w-full max-w-sm rounded-2xl" />
            </div>
            <div className="space-y-4 lg:col-span-7">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-44 w-full" />
            </div>
          </div>
        ) : error || !detail || !blueprint ? (
          <Card className="p-10 text-center">
            <h1 className="font-display text-xl font-bold">
              Template Tidak Ditemukan
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {error || "Slug template tidak tersedia di Store."}
            </p>
            <Button asChild className="mt-6">
              <Link href="/store">Lihat Katalog Lainnya</Link>
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            {/* Left: Live Remotion Preview */}
            <div className="flex flex-col items-center lg:sticky lg:top-24 lg:col-span-5">
              <div className="w-full max-w-[360px] rounded-2xl border border-border bg-surface p-3 shadow-md">
                <div className="flex items-center justify-between px-1 pb-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Play className="h-3.5 w-3.5 fill-accent text-accent" />
                    Interactive Remotion Preview
                  </span>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {blueprint.meta.width}×{blueprint.meta.height}
                  </span>
                </div>

                <div
                  className={
                    isSquare
                      ? "flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-[#0D0E11]"
                      : "flex aspect-[9/16] w-full items-center justify-center overflow-hidden rounded-xl bg-[#0D0E11]"
                  }
                >
                  <DynamicRemotionPlayer
                    blueprint={blueprint}
                    autoPlay
                    loop
                    initiallyMuted
                    showMinimalOverlay
                    className="w-full"
                    stageClassName="w-full"
                  />
                </div>
              </div>
            </div>

            {/* Right: Specifications & Purchase/Studio CTA */}
            <div className="space-y-6 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">
                    {getDisplayCategoryLabel(detail)}
                  </Badge>
                  {isOwned && (
                    <Badge variant="secondary" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      SUDAH DIMILIKI
                    </Badge>
                  )}
                  <Badge variant="outline" className="font-mono-tabular">
                    {blueprint.meta.fps} FPS
                  </Badge>
                  <Badge variant="outline" className="font-mono-tabular">
                    {formatDurationSeconds(
                      blueprint.meta.durationInFrames,
                      blueprint.meta.fps
                    )}
                  </Badge>
                  <Badge variant="outline">
                    {blueprint.scenes.length} Scene
                  </Badge>
                </div>

                <h1 className="font-display mt-3 text-3xl font-bold leading-tight text-foreground sm:text-4xl">
                  {detail.title}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {detail.description}
                </p>
              </div>

              {/* Price & Primary Action Box */}
              <Card className="border-border bg-surface">
                <CardContent className="p-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        {isOwned
                          ? "Template Tersedia di Koleksi Anda"
                          : "Beli Template Satuan (Akses Permanen)"}
                      </p>
                      <p className="font-mono-tabular mt-1 text-3xl font-bold text-foreground">
                        {formatIdr(detail.price_idr)}
                      </p>
                    </div>
                    <Badge variant="secondary" className="px-3 py-1 text-xs">
                      + Bonus 5x Kuota Render MP4
                    </Badge>
                  </div>

                  {actionError && (
                    <p className="mt-3 border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      {actionError}
                    </p>
                  )}

                  <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                    {isOwned ? (
                      <Button
                        type="button"
                        size="lg"
                        className="flex-1"
                        onClick={handleOpenInStudio}
                        disabled={creatingProject}
                      >
                        <ArrowUpRight className="h-4 w-4" />
                        {creatingProject
                          ? "Menyiapkan Web Studio..."
                          : "Buka & Edit di Studio"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="lg"
                        className="flex-1"
                        onClick={handleBuyNow}
                      >
                        <ShoppingBag className="h-4 w-4" />
                        {isAuthenticated
                          ? `Beli Template — ${formatIdr(detail.price_idr)}`
                          : `Login & Beli — ${formatIdr(detail.price_idr)}`}
                      </Button>
                    )}

                    <Button asChild variant="outline" size="lg">
                      <Link href="/pricing">Lihat Paket Premium</Link>
                    </Button>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-secondary" />
                      Edit real-time di browser
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-secondary" />
                      Export MP4 1080p 60fps
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-secondary" />
                      Auto-refund jika render gagal
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* Editable Slots Summary */}
              <div className="space-y-3">
                <h2 className="font-display text-lg font-semibold">
                  Slot yang Dapat Diedit di Studio
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-border bg-surface p-3.5">
                    <ImageIcon className="h-4 w-4 text-accent" />
                    <p className="font-mono-tabular mt-2 text-xl font-bold">
                      {blueprint.editableSlots.photos.length}
                    </p>
                    <p className="text-xs text-muted-foreground">Slot Foto</p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-3.5">
                    <Type className="h-4 w-4 text-secondary" />
                    <p className="font-mono-tabular mt-2 text-xl font-bold">
                      {blueprint.editableSlots.texts.length}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Teks / Lirik
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-3.5">
                    <Layers className="h-4 w-4 text-foreground" />
                    <p className="font-mono-tabular mt-2 text-xl font-bold">
                      {blueprint.editableSlots.assets.length}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Aset Kustom
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-3.5">
                    <Music className="h-4 w-4 text-emerald-600" />
                    <p className="font-mono-tabular mt-2 text-xl font-bold">
                      {blueprint.editableSlots.audio ? "1" : "0"}
                    </p>
                    <p className="text-xs text-muted-foreground">Track Audio</p>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Scene Breakdown */}
              <div className="space-y-3">
                <h2 className="font-display flex items-center gap-2 text-lg font-semibold">
                  <Film className="h-4 w-4 text-accent" />
                  Struktur Scene ({blueprint.scenes.length} Babak)
                </h2>
                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                  {blueprint.scenes.map((scene, idx) => (
                    <div
                      key={scene.id}
                      className="flex items-center justify-between gap-4 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular flex h-6 w-6 items-center justify-center rounded bg-muted font-semibold text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <p className="font-semibold text-foreground">
                            {scene.module.replaceAll("_", " ")}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Transisi keluar: {scene.transitionOut.type} · Tema:{" "}
                            {scene.backgroundTheme}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-muted-foreground">
                        {formatDurationSeconds(
                          scene.durationInFrames,
                          blueprint.meta.fps
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <CheckoutModal
        open={checkoutTarget !== null}
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onPaid={() => {
          if (detail) void checkOwnership(detail.id);
        }}
      />

      <PublicFooter />
    </div>
  );
}
