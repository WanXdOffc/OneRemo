"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Play, ShoppingBag, Sparkles } from "lucide-react";
import { api, type TemplateDetail, type TemplateSummary } from "@/lib/api";
import { formatIdr, getDisplayCategoryLabel, isCodeTemplate } from "@/lib/format";
import { DynamicRemotionPlayer } from "@/components/remotion/remotion-player-dynamic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const blueprintCache = new Map<string, TemplateDetail>();

export function TemplateCard({
  template,
  isOwned = false,
  onBuyClick,
}: {
  template: TemplateSummary;
  isOwned?: boolean;
  onBuyClick?: (template: TemplateSummary) => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [detail, setDetail] = useState<TemplateDetail | null>(
    () => blueprintCache.get(template.slug) ?? null
  );
  const [loadingPreview, setLoadingPreview] = useState(false);
  const fetchedRef = useRef(false);

  const handleMouseEnter = async () => {
    setIsHovered(true);
    if (detail || fetchedRef.current) return;
    fetchedRef.current = true;
    setLoadingPreview(true);
    try {
      const loaded = await api.store.detail(template.slug);
      blueprintCache.set(template.slug, loaded);
      setDetail(loaded);
    } catch {
      fetchedRef.current = false;
    } finally {
      setLoadingPreview(false);
    }
  };

  const displayCategory = getDisplayCategoryLabel(template);
  const isCode = isCodeTemplate(template);
  const isSquare = template.slug.includes("lirik-video");

  return (
    <article
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setIsHovered(false)}
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CFCBC2] hover:shadow-md"
    >
      {/* Portrait 9:16 Stage */}
      <Link
        href={`/store/${template.slug}`}
        className="relative block aspect-[9/16] w-full overflow-hidden bg-[#0D0E11]"
      >
        {isHovered && detail?.blueprint_json ? (
          <div className="flex h-full w-full items-center justify-center bg-[#090A0D]">
            <DynamicRemotionPlayer
              blueprint={detail.blueprint_json}
              autoPlay
              loop
              initiallyMuted
              clickToPlay={false}
              showMinimalOverlay={false}
              className="w-full"
              stageClassName="w-full"
            />
          </div>
        ) : (
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
            {template.thumbnail_url && !template.thumbnail_url.endsWith(".svg") ? (
              <img
                src={template.thumbnail_url}
                alt={template.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-[#0D0E11] p-6 text-center">
                <div className="rounded-lg border border-[#262932] bg-[#16181D] px-3 py-2 font-mono text-[11px] text-[#56B6C2]">
                  {isCode ? "fn december() -> Pain {" : "3D KINETIC 60FPS"}
                </div>
                <p className="mt-3 font-display text-lg font-bold text-[#F4F5F7]">
                  {template.title.split("—")[0].trim()}
                </p>
                <p className="mt-1 text-xs text-[#9499A6]">
                  Hover untuk live preview Remotion
                </p>
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/25" />

            {/* Top Badges */}
            <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
              <Badge
                variant={isCode ? "dark" : "default"}
                className="border-white/15 bg-black/70 text-[10px] text-white backdrop-blur-sm"
              >
                {displayCategory}
              </Badge>
              <span className="font-mono-tabular rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                {isSquare ? "1:1" : "9:16"} · 60FPS
              </span>
            </div>

            {/* Center Play Cue */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#141413] shadow-lg transition-transform duration-200 group-hover:scale-110">
                {loadingPreview ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#141413]/25 border-t-[#FF4D2D]" />
                ) : (
                  <Play className="h-4 w-4 translate-x-[1px] fill-current" />
                )}
              </div>
            </div>

            {/* Bottom Live Hint */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-white/90">
              <span className="inline-flex items-center gap-1 rounded bg-black/50 px-2 py-0.5 backdrop-blur-sm">
                <Sparkles className="h-3 w-3 text-[#FF4D2D]" />
                Live Remotion
              </span>
              <span className="rounded bg-black/50 px-2 py-0.5 font-mono text-[10px] backdrop-blur-sm">
                +5x Render
              </span>
            </div>
          </div>
        )}
      </Link>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <Link
            href={`/store/${template.slug}`}
            className="font-display line-clamp-1 text-base font-semibold text-foreground transition-colors hover:text-accent"
          >
            {template.title}
          </Link>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {template.description}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/80 pt-3">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {isOwned ? "Status Koleksi" : "Beli Satuan"}
            </p>
            {isOwned ? (
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Sudah Dimiliki
              </p>
            ) : (
              <p className="font-mono-tabular text-sm font-bold text-foreground">
                {formatIdr(template.price_idr)}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button asChild size="sm" variant="outline">
              <Link href={`/store/${template.slug}`}>
                Preview
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            {!isOwned && onBuyClick && (
              <Button
                type="button"
                size="sm"
                onClick={() => onBuyClick(template)}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Beli
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
