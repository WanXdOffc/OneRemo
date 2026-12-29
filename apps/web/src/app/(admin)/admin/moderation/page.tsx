"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Music,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  API_BASE_URL,
  type ModerationAssetItem,
  type ModerationMediaResponse,
  type ModerationProjectItem,
} from "@/lib/api";
import { formatRelativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type ModerationTab = "assets" | "projects" | "renders";
type AssetFileFilter = "ALL" | "IMAGE" | "VIDEO" | "AUDIO";

type ConfirmDeleteState =
  | {
      kind: "asset";
      item: ModerationAssetItem;
      banUser: boolean;
    }
  | {
      kind: "project";
      item: ModerationProjectItem;
      banUser: boolean;
    };

function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

export default function AdminModerationPage() {
  const [tab, setTab] = useState<ModerationTab>("assets");
  const [fileFilter, setFileFilter] = useState<AssetFileFilter>("ALL");
  const [userIdFilter, setUserIdFilter] = useState("");
  const [safeBlurMode, setSafeBlurMode] = useState(true);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const [data, setData] = useState<ModerationMediaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [confirmModal, setConfirmModal] = useState<ConfirmDeleteState | null>(
    null
  );
  const [banReason, setBanReason] = useState(
    "Pelanggaran konten / media tidak pantas (moderasi Admin)."
  );
  const [executing, setExecuting] = useState(false);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.admin.listModerationMedia({
        kind: "all",
        file_type: fileFilter === "ALL" ? undefined : fileFilter,
        user_id: userIdFilter.trim() || undefined,
        limit: 60,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar media moderasi."
      );
    } finally {
      setLoading(false);
    }
  }, [fileFilter, userIdFilter]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isBlurred = (id: string) => safeBlurMode && !revealedIds[id];

  const handleConfirmDelete = async () => {
    if (!confirmModal) return;
    setExecuting(true);
    setError(null);
    setNotice(null);
    try {
      const options = confirmModal.banUser
        ? {
            also_ban_user: true,
            ban_reason:
              banReason.trim() ||
              "Pelanggaran kebijakan konten (moderasi Admin).",
          }
        : { also_ban_user: false };

      if (confirmModal.kind === "asset") {
        await api.admin.deleteModerationAsset(confirmModal.item.id, options);
        setNotice(
          confirmModal.banUser
            ? `Aset ${confirmModal.item.original_name} dihapus permanen dan pemilik akun telah di-BAN.`
            : `Aset ${confirmModal.item.original_name} berhasil dihapus permanen (DB + file fisik).`
        );
      } else {
        await api.admin.deleteModerationProject(confirmModal.item.id, options);
        setNotice(
          confirmModal.banUser
            ? `Proyek "${confirmModal.item.title}" dihapus atomik (DB + render + resep AI) dan pemilik akun di-BAN.`
            : `Proyek "${confirmModal.item.title}" berhasil dihapus permanen (DB + file fisik + resep AI).`
        );
      }
      setConfirmModal(null);
      await loadMedia();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengeksekusi penghapusan moderasi."
      );
    } finally {
      setExecuting(false);
    }
  };

  const assets = data?.assets ?? [];
  const projects = data?.projects ?? [];
  const renders = data?.renders ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E6FF2A]">
            TRUST_&_SAFETY // CASCADING HARD DELETE
          </p>
          <h1 className="font-brutal mt-2 text-2xl font-extrabold uppercase tracking-[-0.03em] text-[#F4F5F7] sm:text-3xl">
            Moderasi Media &amp; Proyek
          </h1>
          <p className="mt-1 text-xs text-[#8A909E]">
            Inspeksi upload aset, proyek user, dan hasil render MP4. Hapus
            atomik langsung membersihkan record DB, file fisik, dan resep
            pgvector terkait.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSafeBlurMode((v) => !v);
              setRevealedIds({});
            }}
            className={cn(
              "inline-flex h-9 items-center gap-2 border px-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors",
              safeBlurMode
                ? "border-[#E6FF2A]/50 bg-[#E6FF2A]/15 text-[#E6FF2A]"
                : "border-white/[0.12] bg-[#0F1115] text-[#8A909E] hover:text-white"
            )}
          >
            {safeBlurMode ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>Safe Blur: {safeBlurMode ? "ON" : "OFF"}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadMedia()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-2 border border-white/[0.12] bg-[#0F1115] px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A] disabled:opacity-50"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-start gap-2.5 border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2.5 border border-[#E6FF2A]/40 bg-[#E6FF2A]/10 px-4 py-3 text-xs text-[#E6FF2A]">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-tabs & Filters */}
      <div className="flex flex-col justify-between gap-4 border border-white/[0.08] bg-[#0F1115] p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: "assets" as const,
                label: `Media Upload (${assets.length})`,
                icon: ImageIcon,
              },
              {
                id: "projects" as const,
                label: `Proyek User (${projects.length})`,
                icon: Layers,
              },
              {
                id: "renders" as const,
                label: `Render MP4 (${renders.length})`,
                icon: Film,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 border px-3.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors",
                  active
                    ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                    : "border-white/[0.1] bg-[#07080A] text-[#8A909E] hover:border-white/25 hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === "assets" && (
            <select
              value={fileFilter}
              onChange={(e) => setFileFilter(e.target.value as AssetFileFilter)}
              className="font-mono h-9 border border-white/[0.1] bg-[#161921] px-2.5 text-[11px] text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
            >
              <option value="ALL">TIPE: SEMUA</option>
              <option value="IMAGE">IMAGE</option>
              <option value="VIDEO">VIDEO</option>
              <option value="AUDIO">AUDIO</option>
            </select>
          )}

          <input
            type="text"
            placeholder="Filter User UUID..."
            value={userIdFilter}
            onChange={(e) => setUserIdFilter(e.target.value)}
            className="font-mono h-9 w-56 border border-white/[0.1] bg-[#161921] px-3 text-[11px] text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-[#E6FF2A] focus:outline-none"
          />
        </div>
      </div>

      {/* CONTENT AREA */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse border border-white/[0.08] bg-[#0F1115]"
            />
          ))}
        </div>
      ) : tab === "assets" ? (
        assets.length === 0 ? (
          <div className="border border-white/[0.08] bg-[#0F1115] py-16 text-center font-mono text-xs text-[#8A909E]">
            TIDAK ADA ASET UPLOAD USER YANG COCOK DENGAN FILTER.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {assets.map((asset) => {
              const blurred = isBlurred(asset.id);
              const mediaUrl = resolveMediaUrl(asset.public_url);
              return (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between border border-white/[0.08] bg-[#0F1115]"
                >
                  {/* Visual Preview Box */}
                  <div className="relative flex h-52 items-center justify-center overflow-hidden border-b border-white/[0.08] bg-[#07080A]">
                    {asset.file_type === "IMAGE" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={mediaUrl}
                        alt={asset.original_name}
                        className={cn(
                          "h-full w-full object-contain transition-all duration-200",
                          blurred && "scale-105 blur-xl"
                        )}
                      />
                    ) : asset.file_type === "VIDEO" ? (
                      <video
                        src={mediaUrl}
                        controls={!blurred}
                        muted
                        className={cn(
                          "h-full w-full object-contain transition-all duration-200",
                          blurred && "scale-105 blur-xl"
                        )}
                      />
                    ) : (
                      <div className="flex w-full flex-col items-center gap-3 px-5">
                        <Music className="h-8 w-8 text-[#E6FF2A]" />
                        <audio src={mediaUrl} controls className="w-full" />
                      </div>
                    )}

                    {/* Top badges */}
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <span className="border border-white/[0.15] bg-[#07080A]/90 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#E6FF2A]">
                        {asset.file_type}
                      </span>
                      <span className="border border-white/[0.12] bg-[#07080A]/90 px-2 py-0.5 font-mono text-[9px] uppercase text-[#A3A8B5]">
                        {asset.role}
                      </span>
                    </div>

                    {/* Reveal Overlay Button */}
                    {asset.file_type !== "AUDIO" && safeBlurMode && (
                      <button
                        type="button"
                        onClick={() => toggleReveal(asset.id)}
                        className="absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 border border-white/[0.2] bg-[#07080A]/90 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                      >
                        {blurred ? (
                          <>
                            <Eye className="h-3 w-3" />
                            <span>Reveal</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            <span>Blur</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Metadata & Actions */}
                  <div className="space-y-3 p-4">
                    <div>
                      <p
                        className="truncate font-mono text-xs font-semibold text-[#F4F5F7]"
                        title={asset.original_name}
                      >
                        {asset.original_name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#8A909E]">
                        <span className="truncate">
                          {asset.user_email || asset.user_id.slice(0, 8)}
                        </span>
                        {asset.user_is_banned && (
                          <span className="border border-red-500/50 bg-red-500/15 px-1.5 py-0.2 text-[9px] font-bold text-red-400">
                            BANNED
                          </span>
                        )}
                        <span>· {formatRelativeDate(asset.created_at)}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            kind: "asset",
                            item: asset,
                            banUser: false,
                          })
                        }
                        className="inline-flex h-8 items-center justify-center gap-1.5 border border-red-500/40 bg-red-500/10 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-red-300 transition-colors hover:border-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Hapus Permanen</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            kind: "asset",
                            item: asset,
                            banUser: true,
                          })
                        }
                        className="inline-flex h-8 items-center justify-center gap-1.5 border border-red-500 bg-red-600 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-red-500"
                      >
                        <Ban className="h-3 w-3" />
                        <span>Hapus &amp; Ban</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : tab === "projects" ? (
        projects.length === 0 ? (
          <div className="border border-white/[0.08] bg-[#0F1115] py-16 text-center font-mono text-xs text-[#8A909E]">
            BELUM ADA PROYEK USER YANG DITEMUKAN.
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/[0.08] bg-[#0F1115]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#07080A] font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                  <th className="px-4 py-3">Proyek</th>
                  <th className="px-4 py-3">Pemilik</th>
                  <th className="px-4 py-3">Preview</th>
                  <th className="px-4 py-3">Render</th>
                  <th className="px-4 py-3">Diperbarui</th>
                  <th className="px-4 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {projects.map((proj) => {
                  const blurred = isBlurred(proj.id);
                  return (
                    <tr
                      key={proj.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#F4F5F7]">
                          {proj.title}
                        </p>
                        <p className="font-mono mt-0.5 text-[10px] text-[#8A909E]">
                          ID: {proj.id.slice(0, 12)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-[11px] text-[#D7DAE2]">
                          {proj.user_email || proj.user_id.slice(0, 10)}
                        </p>
                        {proj.user_is_banned && (
                          <span className="mt-1 inline-block border border-red-500/50 bg-red-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-red-400">
                            USER BANNED
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          {proj.preview_urls.slice(0, 2).map((u, idx) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={idx}
                              src={resolveMediaUrl(u)}
                              alt="Preview"
                              className={cn(
                                "h-10 w-10 border border-white/[0.1] bg-[#07080A] object-cover",
                                blurred && "blur-md"
                              )}
                            />
                          ))}
                          {proj.preview_urls.length > 0 && safeBlurMode && (
                            <button
                              type="button"
                              onClick={() => toggleReveal(proj.id)}
                              className="border border-white/[0.12] px-2 py-1 font-mono text-[9px] uppercase text-[#8A909E] hover:text-white"
                            >
                              {blurred ? "Reveal" : "Blur"}
                            </button>
                          )}
                          {proj.latest_render_mp4_url && (
                            <a
                              href={resolveMediaUrl(proj.latest_render_mp4_url)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 border border-[#E6FF2A]/40 px-2 py-1 font-mono text-[9px] text-[#E6FF2A] hover:bg-[#E6FF2A]/10"
                            >
                              MP4 <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 text-[#D7DAE2]">
                        {proj.render_count}x
                      </td>
                      <td className="font-mono px-4 py-3.5 text-[11px] text-[#8A909E]">
                        {formatRelativeDate(proj.updated_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({
                                kind: "project",
                                item: proj,
                                banUser: false,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 border border-red-500/40 bg-red-500/10 px-2.5 font-mono text-[10px] font-bold uppercase text-red-300 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Hapus</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({
                                kind: "project",
                                item: proj,
                                banUser: true,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 bg-red-600 px-2.5 font-mono text-[10px] font-bold uppercase text-white hover:bg-red-500"
                          >
                            <Ban className="h-3 w-3" />
                            <span>Hapus &amp; Ban</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : renders.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#0F1115] py-16 text-center font-mono text-xs text-[#8A909E]">
          BELUM ADA RENDER MP4 TERBARU.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {renders.map((r) => {
            const blurred = isBlurred(r.id);
            const mp4Url = resolveMediaUrl(r.output_mp4_url);
            const linkedProject = projects.find((p) => p.id === r.project_id);
            return (
              <div
                key={r.id}
                className="flex flex-col justify-between border border-white/[0.08] bg-[#0F1115]"
              >
                <div className="relative flex h-56 items-center justify-center overflow-hidden border-b border-white/[0.08] bg-[#07080A]">
                  {mp4Url ? (
                    <video
                      src={mp4Url}
                      controls={!blurred}
                      muted
                      className={cn(
                        "h-full w-full object-contain transition-all",
                        blurred && "scale-105 blur-xl"
                      )}
                    />
                  ) : (
                    <span className="font-mono text-[11px] text-[#5C6270]">
                      NO MP4 OUTPUT ({r.status})
                    </span>
                  )}

                  <span className="absolute left-2.5 top-2.5 border border-white/[0.15] bg-[#07080A]/90 px-2 py-0.5 font-mono text-[9px] font-bold text-[#E6FF2A]">
                    {r.status}
                  </span>

                  {mp4Url && safeBlurMode && (
                    <button
                      type="button"
                      onClick={() => toggleReveal(r.id)}
                      className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 border border-white/[0.2] bg-[#07080A]/90 px-2.5 py-1 font-mono text-[10px] uppercase text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                    >
                      {blurred ? (
                        <>
                          <Eye className="h-3 w-3" /> Reveal
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" /> Blur
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="space-y-3 p-4">
                  <div>
                    <p className="font-mono text-[11px] font-semibold text-[#F4F5F7]">
                      RENDER #{r.id.slice(0, 10)}
                    </p>
                    <p className="font-mono mt-0.5 text-[10px] text-[#8A909E]">
                      {r.user_email || r.user_id.slice(0, 10)} ·{" "}
                      {formatRelativeDate(r.created_at)}
                    </p>
                  </div>

                  {linkedProject && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            kind: "project",
                            item: linkedProject,
                            banUser: false,
                          })
                        }
                        className="inline-flex h-8 items-center justify-center gap-1 border border-red-500/40 bg-red-500/10 font-mono text-[10px] font-bold uppercase text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Hapus Proyek</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            kind: "project",
                            item: linkedProject,
                            banUser: true,
                          })
                        }
                        className="inline-flex h-8 items-center justify-center gap-1 bg-red-600 font-mono text-[10px] font-bold uppercase text-white hover:bg-red-500"
                      >
                        <Ban className="h-3 w-3" />
                        <span>Hapus &amp; Ban</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CONFIRMATION MODAL */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md border border-red-500/40 bg-[#0F1115] text-[#F4F5F7]">
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#07080A] px-5 py-4">
              <div className="flex items-center gap-2 text-red-400">
                <ShieldAlert className="h-4 w-4" />
                <span className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
                  {confirmModal.banUser
                    ? "KONFIRMASI HAPUS & BAN USER"
                    : "KONFIRMASI CASCADING HARD DELETE"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="text-[#8A909E] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <p className="leading-relaxed text-[#D7DAE2]">
                {confirmModal.kind === "asset" ? (
                  <>
                    Anda akan menghapus permanen aset{" "}
                    <strong className="font-mono text-white">
                      {confirmModal.item.original_name}
                    </strong>{" "}
                    beserta file asli &amp; cutout di disk.
                  </>
                ) : (
                  <>
                    Anda akan menghapus permanen proyek{" "}
                    <strong className="text-white">
                      {confirmModal.item.title}
                    </strong>{" "}
                    beserta seluruh render MP4, record DB terkait, dan resep
                    pgvector dari proyek ini.
                  </>
                )}
              </p>

              <div className="border border-white/[0.08] bg-[#07080A] p-3 font-mono text-[11px] text-[#8A909E]">
                <p>
                  OWNER:{" "}
                  <span className="text-[#F4F5F7]">
                    {confirmModal.item.user_email || confirmModal.item.user_id}
                  </span>
                </p>
                <p className="mt-1">
                  TARGET_ID:{" "}
                  <span className="text-[#F4F5F7]">{confirmModal.item.id}</span>
                </p>
              </div>

              {confirmModal.banUser && (
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-red-300">
                    Alasan Ban Akun (Ditampilkan ke User)
                  </label>
                  <textarea
                    rows={3}
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    className="mt-1.5 w-full border border-red-500/40 bg-[#161921] p-2.5 text-xs text-[#F4F5F7] focus:border-red-400 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={executing}
                  onClick={() => setConfirmModal(null)}
                  className="h-9 border border-white/[0.12] px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-[#A3A8B5] hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={executing}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex h-9 items-center gap-2 bg-red-600 px-4 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-red-500 disabled:opacity-50"
                >
                  {confirmModal.banUser ? (
                    <Ban className="h-3.5 w-3.5" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {executing
                      ? "MEMPROSES..."
                      : confirmModal.banUser
                        ? "EKSEKUSI HAPUS & BAN"
                        : "HAPUS PERMANEN"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
