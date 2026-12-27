"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Play } from "lucide-react";
import { api, type TemplateDetail, type TemplateSummary } from "@/lib/api";
import {
  formatIdr,
  getDisplayCategoryLabel,
  isCodeTemplate,
} from "@/lib/format";
import { DynamicRemotionPlayer } from "@/components/remotion/remotion-player-dynamic";
import { cn } from "@/lib/utils";

const blueprintCache = new Map<string, TemplateDetail>();

export function TemplateCard({
  template,
  isOwned = false,
  onBuyClick,
  rankIndex,
}: {
  template: TemplateSummary;
  isOwned?: boolean;
  onBuyClick?: (template: TemplateSummary) => void;
  rankIndex?: number;
}) {
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [detail, setDetail] = useState<TemplateDetail | null>(
    () => blueprintCache.get(template.slug) ?? null
  );
  const [loadingPreview, setLoadingPreview] = useState(false);
  const fetchedRef = useRef(false);

  const ensureDetail = async () => {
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

  const handleMouseEnter = () => {
    setIsPreviewing(true);
    void ensureDetail();
  };

  const displayCategory = getDisplayCategoryLabel(template);
  const isCode = isCodeTemplate(template);
  const isSquare = template.slug.includes("lirik-video");

  return (
    <article
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setIsPreviewing(false)}
      className="group flex flex-col border border-white/[0.08] bg-[#0F1115] transition-colors duration-200 hover:border-white/25"
    >
      {/* Portrait 9:16 Stage — Clean Hover Preview Only */}
      <div className="relative aspect-[9/16] w-full overflow-hidden border-b border-white/[0.08] bg-[#07080A]">
        <Link href={`/store/${template.slug}`} className="block h-full w-full">
          {isPreviewing && detail?.blueprint_json ? (
            <div className="flex h-full w-full items-center justify-center bg-[#07080A]">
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
              {template.thumbnail_url &&
              !template.thumbnail_url.endsWith(".svg") ? (
                <img
                  src={template.thumbnail_url}
                  alt={template.title}
                  className="h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-[#090B0F] p-6 text-center">
                  <div className="border border-white/[0.12] bg-[#0F1115] px-3 py-2 font-mono text-[11px] text-[#E6FF2A]">
                    {isCode ? "fn december() -> Pain {" : "KINETIC // 60FPS"}
                  </div>
                  <p className="font-display mt-3 text-base font-bold text-white">
                    {template.title.split("—")[0].trim()}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    HOVER UNTUK PREVIEW
                  </p>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#07080A]/90 via-transparent to-[#07080A]/45" />

              {/* Top Technical Readouts */}
              <div className="absolute left-3 right-3 top-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em]">
                <span className="border border-white/15 bg-[#07080A]/80 px-2 py-0.5 text-[#F4F5F7] backdrop-blur-sm">
                  {rankIndex !== undefined
                    ? `#0${rankIndex + 1} · ${displayCategory}`
                    : displayCategory}
                </span>
                <span className="font-mono-tabular border border-white/15 bg-[#07080A]/80 px-2 py-0.5 text-[#8A909E] backdrop-blur-sm">
                  {isSquare ? "1:1" : "9:16"} · 60F
                </span>
              </div>

              {/* Minimal Center Play Cue */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center border border-white/25 bg-[#07080A]/75 text-white backdrop-blur-sm transition-all duration-200 group-hover:border-[#E6FF2A] group-hover:bg-[#E6FF2A] group-hover:text-[#07080A]"
                  )}
                >
                  {loadingPreview ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-[1px] fill-current" />
                  )}
                </div>
              </div>

              {/* Bottom Sales Counter Badge */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em]">
                <span className="font-mono-tabular border border-white/15 bg-[#07080A]/85 px-2 py-1 text-[#E6FF2A] backdrop-blur-sm">
                  {template.purchase_count.toLocaleString("id-ID")} terjual
                </span>
                <span className="font-mono-tabular bg-[#07080A]/80 px-2 py-1 text-[#8A909E]">
                  +5 RND
                </span>
              </div>
            </div>
          )}
        </Link>
      </div>

      {/* Editorial Card Footer */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <Link
            href={`/store/${template.slug}`}
            className="font-display line-clamp-1 text-base font-bold text-[#F4F5F7] transition-colors hover:text-[#E6FF2A]"
          >
            {template.title}
          </Link>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#8A909E]">
            {template.description}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3.5">
          <div>
            {isOwned ? (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold uppercase text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                DIMILIKI
              </span>
            ) : (
              <p className="font-mono-tabular text-sm font-bold text-white">
                {formatIdr(template.price_idr)}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {!isOwned && onBuyClick ? (
              <button
                type="button"
                onClick={() => onBuyClick(template)}
                className="inline-flex h-8 items-center gap-1 bg-[#E6FF2A] px-3 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#07080A] transition-colors hover:bg-[#D4F018]"
              >
                Detail &amp; Beli
                <ArrowUpRight className="h-3 w-3" />
              </button>
            ) : (
              <Link
                href={`/store/${template.slug}`}
                className="inline-flex h-8 items-center gap-1 border border-white/[0.14] px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:bg-[#E6FF2A] hover:text-[#07080A]"
              >
                Detail &amp; Beli
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
