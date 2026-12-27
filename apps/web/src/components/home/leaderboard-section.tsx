"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { api, type LeaderboardResponse } from "@/lib/api";
import { formatIdr } from "@/lib/format";
import { cn } from "@/lib/utils";

export function LeaderboardSection() {
  const [tab, setTab] = useState<"templates" | "creators">("templates");
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.leaderboard
      .get()
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="leaderboard"
      className="border-b border-white/[0.08] bg-[#0B0D11] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header + Tab Switcher */}
        <div className="mb-10 flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-8 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E6FF2A]">
              02 // STUDIO SCOREBOARD
            </p>
            <h2 className="font-brutal mt-3 text-3xl font-extrabold uppercase tracking-[-0.04em] text-white sm:text-5xl">
              Leaderboard.
            </h2>
          </div>

          <div className="inline-flex border border-white/[0.1] bg-[#07080A] p-1">
            <button
              type="button"
              onClick={() => setTab("templates")}
              className={cn(
                "px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors",
                tab === "templates"
                  ? "bg-[#E6FF2A] text-[#07080A]"
                  : "text-[#8A909E] hover:text-white"
              )}
            >
              Top Template Terlaris
            </button>
            <button
              type="button"
              onClick={() => setTab("creators")}
              className={cn(
                "px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors",
                tab === "creators"
                  ? "bg-[#E6FF2A] text-[#07080A]"
                  : "text-[#8A909E] hover:text-white"
              )}
            >
              Top Kreator Aktif
            </button>
          </div>
        </div>

        {/* Precision Scoreboard Table */}
        <div className="overflow-x-auto border border-white/[0.08] bg-[#07080A]">
          {loading ? (
            <div className="space-y-px p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 w-full animate-pulse bg-[#0F1115]"
                />
              ))}
            </div>
          ) : tab === "templates" ? (
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0F1115] font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                  <th className="w-20 px-5 py-3.5">RANK</th>
                  <th className="px-5 py-3.5">TEMPLATE</th>
                  <th className="px-5 py-3.5">KATEGORI</th>
                  <th className="px-5 py-3.5">SPEK</th>
                  <th className="px-5 py-3.5 text-right">TERJUAL</th>
                  <th className="px-5 py-3.5 text-right">HARGA</th>
                  <th className="w-28 px-5 py-3.5 text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {(data?.top_templates ?? []).map((row) => (
                  <tr
                    key={row.id}
                    className="group transition-colors hover:bg-[#0F1115]"
                  >
                    <td className="font-mono-tabular px-5 py-4 text-sm font-bold">
                      <span
                        className={
                          row.rank === 1
                            ? "text-[#E6FF2A]"
                            : row.rank <= 3
                              ? "text-white"
                              : "text-[#8A909E]"
                        }
                      >
                        #{String(row.rank).padStart(2, "0")}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="h-11 w-8 shrink-0 overflow-hidden border border-white/[0.1] bg-[#14171E]">
                          {row.thumbnail_url &&
                          !row.thumbnail_url.endsWith(".svg") ? (
                            <img
                              src={row.thumbnail_url}
                              alt={row.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-mono text-[8px] text-[#E6FF2A]">
                              60F
                            </div>
                          )}
                        </div>
                        <Link
                          href={`/store/${row.slug}`}
                          className="font-display text-sm font-bold text-[#F4F5F7] transition-colors group-hover:text-[#E6FF2A]"
                        >
                          {row.title}
                        </Link>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-[11px] uppercase tracking-[0.08em] text-[#8A909E]">
                      {row.category}
                    </td>
                    <td className="font-mono-tabular px-5 py-4 text-[11px] text-[#8A909E]">
                      {row.aspect_ratio} · {row.fps}FPS
                    </td>
                    <td className="font-mono-tabular px-5 py-4 text-right text-sm font-bold text-white">
                      {row.purchase_count.toLocaleString("id-ID")}
                    </td>
                    <td className="font-mono-tabular px-5 py-4 text-right text-xs text-[#D7DAE2]">
                      {formatIdr(row.price_idr)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/store/${row.slug}`}
                        className="inline-flex items-center gap-1 border border-white/[0.12] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:bg-[#E6FF2A] hover:text-[#07080A]"
                      >
                        Detail
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[600px] text-left">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0F1115] font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                  <th className="w-20 px-5 py-3.5">RANK</th>
                  <th className="px-5 py-3.5">KREATOR / HANDLE</th>
                  <th className="px-5 py-3.5">PLAN</th>
                  <th className="px-5 py-3.5 text-right">KOLEKSI TEMPLATE</th>
                  <th className="px-5 py-3.5 text-right">VIDEO DIRENDER</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {(data?.top_creators ?? []).map((creator) => (
                  <tr
                    key={`${creator.rank}-${creator.handle}`}
                    className="transition-colors hover:bg-[#0F1115]"
                  >
                    <td className="font-mono-tabular px-5 py-4 text-sm font-bold">
                      <span
                        className={
                          creator.rank === 1
                            ? "text-[#E6FF2A]"
                            : creator.rank <= 3
                              ? "text-white"
                              : "text-[#8A909E]"
                        }
                      >
                        #{String(creator.rank).padStart(2, "0")}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-white/[0.12] bg-[#14171E] font-mono text-[11px] font-bold text-[#F4F5F7]">
                          {creator.initials}
                        </div>
                        <span className="font-mono text-xs font-medium text-white">
                          @{creator.handle}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={cn(
                          "inline-block border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em]",
                          creator.plan === "PREMIUM"
                            ? "border-[#E6FF2A]/45 bg-[#E6FF2A]/10 text-[#E6FF2A]"
                            : "border-white/[0.1] text-[#8A909E]"
                        )}
                      >
                        {creator.plan}
                      </span>
                    </td>
                    <td className="font-mono-tabular px-5 py-4 text-right text-xs text-[#D7DAE2]">
                      {creator.templates_owned} template
                    </td>
                    <td className="font-mono-tabular px-5 py-4 text-right text-sm font-bold text-white">
                      {creator.renders_count} MP4
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
