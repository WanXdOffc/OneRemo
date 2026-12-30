"use client";

import React, { useState } from "react";
import type {
  BlueprintTheme,
  BorderFrameStylePreset,
  ColorGradePreset,
  CuratedFont,
  GlobalFxConfig,
  GoboShadowPreset,
  LightLeakPreset,
  MotionTemplateBlueprint,
  ParticlesPreset,
  StopMotionFps,
} from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  Crosshair,
  Image as ImageIcon,
  Layers,
  Loader2,
  Music,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api, type AssetRole } from "@/lib/api";
import { CuratedFontPicker } from "./curated-font-picker";
import {
  findJumpFrameForSlot,
  getFriendlyFileName,
  getFriendlySlotLabel,
} from "./studio-helpers";
import { cn } from "@/lib/utils";

type BinTab = "media" | "texts" | "assets" | "audio" | "theme" | "fx";

const COLOR_GRADE_OPTIONS: { value: ColorGradePreset; label: string }[] = [
  { value: "none", label: "None (Original)" },
  { value: "warm_kodak", label: "Warm Kodak 35mm" },
  { value: "cool_cinema", label: "Cool Cinema" },
  { value: "bw_editorial", label: "B&W Editorial" },
  { value: "pastel_dream", label: "Pastel Dream" },
  { value: "cyber_neon", label: "Cyber Neon" },
  { value: "muted_film", label: "Muted Film" },
  { value: "sunset_golden", label: "Sunset Golden" },
  { value: "moody_teal", label: "Moody Teal" },
];

const LIGHT_LEAK_OPTIONS: { value: LightLeakPreset; label: string }[] = [
  { value: "none", label: "None" },
  { value: "warm_amber", label: "Warm Amber" },
  { value: "vintage_burn", label: "Vintage Burn" },
  { value: "prism_rainbow", label: "Prism Rainbow" },
  { value: "cool_cyan", label: "Cool Cyan" },
  { value: "rose_glow", label: "Rose Glow" },
  { value: "prismatic_vignette", label: "Prismatic Vignette (4-Corner)" },
];

const GOBO_SHADOW_OPTIONS: { value: GoboShadowPreset; label: string }[] = [
  { value: "none", label: "None" },
  { value: "window_blinds", label: "Window Blinds" },
  { value: "leaf_dapple", label: "Leaf Dapple" },
];

const PARTICLES_OPTIONS: { value: ParticlesPreset; label: string }[] = [
  { value: "none", label: "None" },
  { value: "floating_dust", label: "Floating Dust" },
  { value: "snow_soft", label: "Snow Soft" },
  { value: "bokeh_warm", label: "Bokeh Warm" },
  { value: "confetti_minimal", label: "Confetti Minimal" },
  { value: "embers_spark", label: "Embers Spark" },
  { value: "rain_streaks", label: "Rain Streaks" },
  { value: "sky_mist", label: "Sky Cloud Mist" },
];

const BORDER_FRAME_OPTIONS: {
  value: BorderFrameStylePreset;
  label: string;
}[] = [
  { value: "none", label: "None" },
  { value: "airmail_stripes", label: "Airmail Stripes" },
  { value: "film_sprocket", label: "35mm Film Sprocket" },
  { value: "polaroid_mat", label: "Polaroid Mat" },
  { value: "stamp_scallop", label: "Stamp Scallop" },
  { value: "crt_bezel", label: "CRT Monitor Bezel" },
  { value: "doodle_torn_dark", label: "Doodle Torn Dark Corners" },
];

const STOP_MOTION_FPS_OPTIONS: { value: StopMotionFps; label: string }[] = [
  { value: 60, label: "60fps Smooth" },
  { value: 24, label: "24fps Cinema" },
  { value: 15, label: "15fps Collage" },
  { value: 12, label: "12fps Stop-Motion" },
];

const POST_FX_SLIDERS: {
  key: keyof Pick<
    GlobalFxConfig,
    | "filmGrain"
    | "vignette"
    | "scanlines"
    | "chromaticEdge"
    | "chromaticBeatBoost"
    | "halftoneDots"
    | "halftoneOverlay"
    | "paperTexture"
    | "paperFoldCrease"
    | "prismaticVignette"
  >;
  label: string;
}[] = [
  { key: "filmGrain", label: "Film Grain" },
  { key: "vignette", label: "Vignette" },
  { key: "scanlines", label: "Scanlines" },
  { key: "chromaticEdge", label: "Chromatic Edge" },
  { key: "chromaticBeatBoost", label: "Chromatic Beat Boost" },
  { key: "halftoneDots", label: "Halftone Dots" },
  { key: "halftoneOverlay", label: "Halftone Overlay" },
  { key: "paperTexture", label: "Paper Texture" },
  { key: "paperFoldCrease", label: "Paper Fold Crease" },
  { key: "prismaticVignette", label: "Prismatic Rainbow Vignette" },
];

function mapSlotRole(role: string): AssetRole {
  const upper = role.toUpperCase();
  if (upper.includes("DEVICE") || upper.includes("PHONE")) return "DEVICE_FRAME";
  if (upper.includes("STICKER")) return "STICKER";
  if (upper.includes("LOGO") || upper.includes("WATERMARK")) return "LOGO";
  if (upper.includes("BG") || upper.includes("BACKGROUND")) return "BACKGROUND";
  return "OTHER";
}

function isMultilineText(slot: { slotId: string; label: string; defaultValue: string }): boolean {
  const key = `${slot.slotId} ${slot.label}`.toLowerCase();
  return (
    slot.defaultValue.includes("\n") ||
    slot.defaultValue.length > 52 ||
    key.includes("code") ||
    key.includes("snippet") ||
    key.includes("lyric") ||
    key.includes("terminal")
  );
}

export interface MediaAssetBinProps {
  blueprint: MotionTemplateBlueprint;
  customProps: CustomBlueprintProps;
  onChange: (next: CustomBlueprintProps) => void;
  onJumpToFrame: (frame: number) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function MediaAssetBin({
  blueprint,
  customProps,
  onChange,
  onJumpToFrame,
  collapsed,
  onToggleCollapse,
}: MediaAssetBinProps) {
  const { photos, texts, assets, audio } = blueprint.editableSlots;
  const [tab, setTab] = useState<BinTab>(photos.length > 0 ? "media" : "texts");
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [cuttingKey, setCuttingKey] = useState<string | null>(null);
  const [slotAssetIds, setSlotAssetIds] = useState<Record<string, string>>({});
  const [dragTargetKey, setDragTargetKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mergedTheme: BlueprintTheme = {
    ...blueprint.theme,
    ...(customProps.theme ?? {}),
  };

  const mergedGlobalFx: GlobalFxConfig = {
    filmGrain: 0,
    vignette: 0,
    scanlines: 0,
    chromaticEdge: 0,
    halftoneDots: 0,
    paperTexture: 0,
    lightLeak: "none",
    goboShadow: "none",
    particles: "none",
    stopMotionFps: 60,
    paperFoldCrease: 0,
    halftoneOverlay: 0,
    chromaticBeatBoost: 0,
    borderFrameStyle: "none",
    prismaticVignette: 0,
    ...(blueprint.globalFx ?? {}),
    ...(customProps.globalFx ?? {}),
  };

  const mergedColorGrade: ColorGradePreset =
    customProps.colorGrade ?? blueprint.colorGrade ?? "none";

  const updateGlobalFxField = <K extends keyof GlobalFxConfig>(
    field: K,
    val: GlobalFxConfig[K]
  ) => {
    onChange({
      ...customProps,
      globalFx: {
        ...(customProps.globalFx ?? {}),
        [field]: val,
      },
    });
  };

  const updateColorGrade = (grade: ColorGradePreset) => {
    onChange({
      ...customProps,
      colorGrade: grade,
    });
  };

  const uploadAndBind = async (
    file: File,
    role: AssetRole,
    key: string,
    applyUrl: (url: string, assetId?: string) => void
  ) => {
    setUploadingKey(key);
    setError(null);
    try {
      const uploaded = await api.assets.upload(file, role);
      applyUrl(uploaded.public_url, uploaded.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunggah media.");
    } finally {
      setUploadingKey(null);
      setDragTargetKey(null);
    }
  };

  const updatePhoto = (slotId: string, url?: string, assetId?: string) => {
    const nextPhotos = { ...(customProps.photos ?? {}) };
    if (url === undefined) delete nextPhotos[slotId];
    else nextPhotos[slotId] = url;

    // Clear stale cutout override when replacing or resetting photo
    const nextCutouts = { ...(customProps.cutouts ?? {}) };
    delete nextCutouts[slotId];

    if (assetId) {
      setSlotAssetIds((prev) => ({ ...prev, [slotId]: assetId }));
    } else if (url === undefined) {
      setSlotAssetIds((prev) => {
        const copy = { ...prev };
        delete copy[slotId];
        return copy;
      });
    }

    onChange({
      ...customProps,
      photos: nextPhotos,
      cutouts: Object.keys(nextCutouts).length > 0 ? nextCutouts : undefined,
    });
  };

  const updateCutout = (slotId: string, cutoutUrl?: string) => {
    const nextCutouts = { ...(customProps.cutouts ?? {}) };
    if (cutoutUrl === undefined) delete nextCutouts[slotId];
    else nextCutouts[slotId] = cutoutUrl;
    onChange({
      ...customProps,
      cutouts: Object.keys(nextCutouts).length > 0 ? nextCutouts : undefined,
    });
  };

  const handleRemoveBg = async (slotId: string, currentUrl: string) => {
    const key = `cutout:${slotId}`;
    setCuttingKey(key);
    setError(null);
    try {
      const knownAssetId = slotAssetIds[slotId];
      if (knownAssetId) {
        const updated = await api.assets.removeBg(knownAssetId);
        if (updated.cutout_url) {
          updateCutout(slotId, updated.cutout_url);
          return;
        }
      }
      const res = await api.assets.rembg({ imageUrl: currentUrl });
      if (res.asset_id) {
        setSlotAssetIds((prev) => ({ ...prev, [slotId]: res.asset_id as string }));
      }
      updateCutout(slotId, res.cutout_url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus background gambar."
      );
    } finally {
      setCuttingKey(null);
    }
  };

  const updateText = (slotId: string, value?: string) => {
    const next = { ...(customProps.texts ?? {}) };
    if (value === undefined) delete next[slotId];
    else next[slotId] = value;
    onChange({ ...customProps, texts: next });
  };

  const updateAsset = (slotId: string, url?: string) => {
    const next = { ...(customProps.assets ?? {}) };
    if (url === undefined) delete next[slotId];
    else next[slotId] = url;
    onChange({ ...customProps, assets: next });
  };

  const updateThemeField = <K extends keyof BlueprintTheme>(
    field: K,
    val: BlueprintTheme[K]
  ) => {
    onChange({
      ...customProps,
      theme: {
        ...(customProps.theme ?? {}),
        [field]: val,
      },
    });
  };

  const railItems: {
    id: BinTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "media", label: "Media / Foto", icon: ImageIcon },
    { id: "texts", label: "Teks & Lirik", icon: Type },
    { id: "assets", label: "Aset / Device", icon: Layers },
    { id: "audio", label: "Audio", icon: Music },
    { id: "theme", label: "Tema & Warna", icon: Palette },
    { id: "fx", label: "FX & Look", icon: SlidersHorizontal },
  ];

  const currentAudioDisabled = customProps.audio === null;
  const currentAudioUrl = customProps.audio?.url ?? audio?.defaultUrl ?? "";
  const currentAudioStart =
    customProps.audio?.startFromSec ?? audio?.startFromSec ?? 0;
  const currentAudioVolume =
    customProps.audio?.volume ?? audio?.volume ?? 1;
  const currentLyricsOffsetMs = Math.max(
    -1000,
    Math.min(1000, Math.round(customProps.lyricsOffsetMs ?? 0))
  );
  const currentLyricsOffsetFrames = Math.round(
    (currentLyricsOffsetMs / 1000) * blueprint.meta.fps
  );

  const updateLyricsOffsetMs = (ms: number) => {
    const clamped = Math.max(-1000, Math.min(1000, Math.round(ms)));
    onChange({
      ...customProps,
      lyricsOffsetMs: clamped === 0 ? undefined : clamped,
    });
  };

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 border-r border-[#232732] bg-[#12141A] text-[#ECEEF2] transition-[width] duration-200",
        collapsed ? "w-12" : "w-[300px]"
      )}
    >
      {/* Leftmost Thin CapCut/Premiere Icon Rail (w-12) */}
      <div className="flex w-12 shrink-0 flex-col items-center justify-between border-r border-[#232732] bg-[#0F1117] py-2">
        <div className="flex flex-col items-center gap-1">
          {railItems.map((item) => {
            const Icon = item.icon;
            const active = !collapsed && tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => {
                  setTab(item.id);
                  if (collapsed) onToggleCollapse();
                }}
                className={cn(
                  "relative flex h-9 w-9 items-center justify-center transition-colors",
                  active
                    ? "bg-[#1A1E28] text-[#E6FF2A]"
                    : "text-[#7C8394] hover:bg-[#161920] hover:text-[#ECEEF2]"
                )}
              >
                {active && (
                  <span className="absolute inset-y-1.5 left-0 w-[2px] bg-[#E6FF2A]" />
                )}
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? "Buka Panel Media" : "Sembunyikan Panel Media"}
          aria-label={collapsed ? "Buka Panel Media" : "Sembunyikan Panel Media"}
          className="flex h-8 w-8 items-center justify-center text-[#7C8394] hover:bg-[#161920] hover:text-[#ECEEF2]"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Expandable Bin Content (w-[252px]) */}
      {!collapsed && (
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Bin Header */}
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#232732] bg-[#161920] px-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#ECEEF2]">
              {railItems.find((i) => i.id === tab)?.label}
            </span>
            <span className="font-mono-tabular text-[10px] text-[#7C8394]">
              {tab === "media"
                ? `${photos.length}`
                : tab === "texts"
                  ? `${texts.length}`
                  : tab === "assets"
                    ? `${assets.length}`
                    : tab === "audio"
                      ? audio
                        ? "1"
                        : "0"
                      : tab === "fx"
                        ? "FX"
                        : "THEME"}
            </span>
          </div>

          {error && (
            <div className="mx-2.5 mt-2 border border-red-500/35 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-200">
              {error}
            </div>
          )}

          {/* Scrollable Bin Body */}
          <div className="studio-scroll flex-1 overflow-y-auto p-2.5">
            {/* TAB: MEDIA / FOTO (Clean Uniform Thumbnail Grid + Drag & Drop) */}
            {tab === "media" && (
              <>
                {photos.length === 0 ? (
                  <p className="border border-dashed border-[#232732] p-4 text-center text-[11px] text-[#7C8394]">
                    Template ini tidak memakai slot foto.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {photos.map((slot) => {
                      const src =
                        customProps.photos?.[slot.slotId] ?? slot.defaultUrl;
                      const activeCutoutUrl =
                        customProps.cutouts?.[slot.slotId] ?? slot.cutoutUrl;
                      const displaySrc = activeCutoutUrl ?? src;
                      const isCustom =
                        customProps.photos?.[slot.slotId] !== undefined;
                      const key = `photo:${slot.slotId}`;
                      const cutoutKey = `cutout:${slot.slotId}`;
                      const isUploading = uploadingKey === key;
                      const isCutting = cuttingKey === cutoutKey;
                      const isDragOver = dragTargetKey === key;
                      const friendlyName = getFriendlySlotLabel(
                        slot.label,
                        slot.slotId
                      );

                      return (
                        <div
                          key={slot.slotId}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragTargetKey(key);
                          }}
                          onDragLeave={() => setDragTargetKey(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            const file = e.dataTransfer.files?.[0];
                            if (file && file.type.startsWith("image/")) {
                              void uploadAndBind(
                                file,
                                "HERO_PHOTO",
                                key,
                                (url, assetId) =>
                                  updatePhoto(slot.slotId, url, assetId)
                              );
                            } else {
                              setDragTargetKey(null);
                            }
                          }}
                          className={cn(
                            "group flex flex-col overflow-hidden border bg-[#0B0C0F] transition-colors",
                            isDragOver
                              ? "border-[#E6FF2A]"
                              : "border-[#232732] hover:border-white/25"
                          )}
                        >
                          <div
                            className="relative aspect-[3/4] w-full overflow-hidden bg-[#08090C]"
                            style={
                              activeCutoutUrl
                                ? {
                                    backgroundImage:
                                      "linear-gradient(45deg, #161920 25%, transparent 25%), linear-gradient(-45deg, #161920 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #161920 75%), linear-gradient(-45deg, transparent 75%, #161920 75%)",
                                    backgroundSize: "12px 12px",
                                    backgroundPosition:
                                      "0 0, 0 6px, 6px -6px, -6px 0px",
                                  }
                                : undefined
                            }
                          >
                            {displaySrc ? (
                              <img
                                src={displaySrc}
                                alt={friendlyName}
                                className={cn(
                                  "h-full w-full",
                                  activeCutoutUrl
                                    ? "object-contain p-1.5"
                                    : "object-cover"
                                )}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#7C8394]">
                                <ImageIcon className="h-5 w-5" />
                              </div>
                            )}

                            {activeCutoutUrl && (
                              <span className="absolute left-1.5 top-1.5 border border-[#E6FF2A]/50 bg-[#07080A]/90 px-1 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-[#E6FF2A]">
                                STIKER
                              </span>
                            )}

                            {/* Hover Ganti / Drop Overlay */}
                            <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-[#07080A]/75 opacity-0 transition-opacity group-hover:opacity-100">
                              {isUploading ? (
                                <Loader2 className="h-4 w-4 animate-spin text-[#E6FF2A]" />
                              ) : (
                                <>
                                  <Upload className="h-4 w-4 text-[#E6FF2A]" />
                                  <span className="mt-1 font-mono text-[10px] font-bold uppercase text-white">
                                    Ganti
                                  </span>
                                  <span className="text-[9px] text-[#7C8394]">
                                    atau Drop file
                                  </span>
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={isUploading}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    void uploadAndBind(
                                      f,
                                      "HERO_PHOTO",
                                      key,
                                      (url, assetId) =>
                                        updatePhoto(slot.slotId, url, assetId)
                                    );
                                  }
                                  e.target.value = "";
                                }}
                              />
                            </label>

                            {(isCustom || customProps.cutouts?.[slot.slotId]) && (
                              <button
                                type="button"
                                onClick={() => updatePhoto(slot.slotId, undefined)}
                                title="Kembalikan foto default"
                                className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center bg-[#07080A]/85 text-[#ECEEF2] hover:text-[#E6FF2A]"
                              >
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            )}
                          </div>

                          <div className="flex flex-col gap-1 border-t border-[#1C202A] px-2 py-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-[11px] font-medium text-[#ECEEF2]">
                                {friendlyName}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onJumpToFrame(
                                    findJumpFrameForSlot(blueprint, slot.slotId)
                                  )
                                }
                                title="Loncat playhead ke foto ini"
                                className="shrink-0 text-[#7C8394] hover:text-[#E6FF2A]"
                              >
                                <Crosshair className="h-3 w-3" />
                              </button>
                            </div>

                            {/* 1-Click Auto Background Removal (Sticker Cutout) */}
                            {src && (
                              <button
                                type="button"
                                disabled={isCutting || isUploading}
                                onClick={() => {
                                  if (customProps.cutouts?.[slot.slotId]) {
                                    updateCutout(slot.slotId, undefined);
                                  } else {
                                    void handleRemoveBg(slot.slotId, src);
                                  }
                                }}
                                className={cn(
                                  "flex h-6 w-full items-center justify-center gap-1 border font-mono text-[9px] font-semibold uppercase tracking-wider transition-colors disabled:opacity-50",
                                  customProps.cutouts?.[slot.slotId]
                                    ? "border-[#E6FF2A]/50 bg-[#E6FF2A]/10 text-[#E6FF2A] hover:bg-[#E6FF2A]/20"
                                    : "border-[#232732] bg-[#12141A] text-[#9AA2B4] hover:border-[#E6FF2A]/60 hover:text-[#ECEEF2]"
                                )}
                              >
                                {isCutting ? (
                                  <>
                                    <Loader2 className="h-2.5 w-2.5 animate-spin text-[#E6FF2A]" />
                                    Memotong...
                                  </>
                                ) : customProps.cutouts?.[slot.slotId] ? (
                                  <>
                                    <Scissors className="h-2.5 w-2.5" />
                                    Pakai Foto Asli
                                  </>
                                ) : (
                                  <>
                                    <Scissors className="h-2.5 w-2.5" />
                                    Hapus BG (Stiker)
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* TAB: TEKS & LIRIK (Sync Offset Slider + Clean Input + Quick Jump Playhead Button) */}
            {tab === "texts" && (
              <div className="space-y-2.5">
                {/* Real-Time Lyrics Sync Offset Control (-1000ms .. +1000ms) */}
                <div className="space-y-1.5 border border-[#232732] bg-[#0B0C0F] p-2.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#E6FF2A]">
                      Sync Offset Lirik (ms)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tabular text-[10px] text-[#ECEEF2]">
                        {currentLyricsOffsetMs > 0
                          ? `+${currentLyricsOffsetMs}`
                          : currentLyricsOffsetMs}
                        ms ({currentLyricsOffsetFrames > 0
                          ? `+${currentLyricsOffsetFrames}`
                          : currentLyricsOffsetFrames}
                        f)
                      </span>
                      {currentLyricsOffsetMs !== 0 && (
                        <button
                          type="button"
                          onClick={() => updateLyricsOffsetMs(0)}
                          title="Reset Sync Offset Lirik ke 0ms"
                          className="flex h-4 w-4 items-center justify-center text-[#7C8394] hover:text-white"
                        >
                          <RotateCcw className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={-1000}
                    max={1000}
                    step={20}
                    value={currentLyricsOffsetMs}
                    onChange={(e) => updateLyricsOffsetMs(Number(e.target.value))}
                    className="w-full accent-[#E6FF2A]"
                  />
                  <div className="flex items-center justify-between font-mono text-[8px] text-[#7C8394]">
                    <span>-1000ms (Lebih Cepat)</span>
                    <span>0ms</span>
                    <span>+1000ms (Lebih Lambat)</span>
                  </div>
                </div>

                {texts.length === 0 ? (
                  <p className="border border-dashed border-[#232732] p-4 text-center text-[11px] text-[#7C8394]">
                    Tidak ada slot teks editable.
                  </p>
                ) : (
                  texts.map((slot) => {
                    const value =
                      customProps.texts?.[slot.slotId] ?? slot.defaultValue;
                    const isCustom =
                      customProps.texts?.[slot.slotId] !== undefined;
                    const multiline = isMultilineText(slot);
                    const friendlyName = getFriendlySlotLabel(
                      slot.label,
                      slot.slotId
                    );

                    return (
                      <div
                        key={slot.slotId}
                        className="space-y-1.5 border border-[#232732] bg-[#0B0C0F] p-2.5"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-[11px] font-semibold text-[#ECEEF2]">
                            {friendlyName}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onJumpToFrame(
                                  findJumpFrameForSlot(blueprint, slot.slotId)
                                )
                              }
                              title="Loncat playhead ke teks ini"
                              className="inline-flex h-5 items-center gap-1 border border-[#232732] bg-[#12141A] px-1.5 font-mono text-[9px] uppercase text-[#7C8394] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                            >
                              <Crosshair className="h-2.5 w-2.5" />
                              Jump
                            </button>
                            {isCustom && (
                              <button
                                type="button"
                                onClick={() => updateText(slot.slotId, undefined)}
                                title="Reset teks"
                                className="flex h-5 w-5 items-center justify-center text-[#7C8394] hover:text-white"
                              >
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {multiline ? (
                          <textarea
                            rows={4}
                            value={value}
                            onChange={(e) => updateText(slot.slotId, e.target.value)}
                            className="studio-scroll w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 font-mono text-[11px] leading-relaxed text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                          />
                        ) : (
                          <input
                            type="text"
                            value={value}
                            onChange={(e) => updateText(slot.slotId, e.target.value)}
                            className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB: ASET / DEVICE (Thumbnail Cards, Zero Raw Path Input) */}
            {tab === "assets" && (
              <div className="space-y-2.5">
                {assets.length === 0 ? (
                  <p className="border border-dashed border-[#232732] p-4 text-center text-[11px] text-[#7C8394]">
                    Tidak ada slot aset / device pada template ini.
                  </p>
                ) : (
                  assets.map((slot) => {
                    const src =
                      customProps.assets?.[slot.slotId] ?? slot.defaultUrl;
                    const isCustom =
                      customProps.assets?.[slot.slotId] !== undefined;
                    const role = mapSlotRole(slot.role);
                    const key = `asset:${slot.slotId}`;
                    const isUploading = uploadingKey === key;
                    const friendlyName = getFriendlySlotLabel(
                      slot.label,
                      slot.slotId
                    );

                    return (
                      <div
                        key={slot.slotId}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragTargetKey(key);
                        }}
                        onDragLeave={() => setDragTargetKey(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          const f = e.dataTransfer.files?.[0];
                          if (f && f.type.startsWith("image/")) {
                            void uploadAndBind(f, role, key, (url) =>
                              updateAsset(slot.slotId, url)
                            );
                          } else {
                            setDragTargetKey(null);
                          }
                        }}
                        className={cn(
                          "border bg-[#0B0C0F] p-2.5 transition-colors",
                          dragTargetKey === key
                            ? "border-[#E6FF2A]"
                            : "border-[#232732]"
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-[#232732] bg-[#12141A] p-1">
                            {src ? (
                              <img
                                src={src}
                                alt={friendlyName}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <Layers className="h-4 w-4 text-[#7C8394]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[#ECEEF2]">
                              {friendlyName}
                            </p>
                            <p className="font-mono text-[9px] uppercase tracking-wider text-[#7C8394]">
                              {role}
                            </p>
                          </div>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => updateAsset(slot.slotId, undefined)}
                              className="text-[#7C8394] hover:text-white"
                              title="Reset aset"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <label className="mt-2.5 flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 border border-[#232732] bg-[#12141A] font-mono text-[10px] font-semibold uppercase text-[#ECEEF2] transition-colors hover:border-[#E6FF2A]/70 hover:text-[#E6FF2A]">
                          {isUploading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Upload className="h-3 w-3" />
                          )}
                          <span>{isUploading ? "Mengunggah..." : "Ganti Aset"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={isUploading}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                void uploadAndBind(f, role, key, (url) =>
                                  updateAsset(slot.slotId, url)
                                );
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB: AUDIO */}
            {tab === "audio" && (
              <div className="space-y-3 border border-[#232732] bg-[#0B0C0F] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8394]">
                      TRACK A1
                    </p>
                    <p className="truncate text-xs font-semibold text-[#ECEEF2]">
                      {currentAudioDisabled
                        ? "Audio Dimatikan"
                        : getFriendlyFileName(currentAudioUrl)}
                    </p>
                  </div>
                  {customProps.audio !== undefined && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...customProps, audio: undefined })}
                      title="Reset audio bawaan"
                      className="text-[#7C8394] hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <label className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 border border-[#232732] bg-[#12141A] font-mono text-[10px] font-semibold uppercase text-[#ECEEF2] transition-colors hover:border-[#E6FF2A]/70 hover:text-[#E6FF2A]">
                  {uploadingKey === "audio:main" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {uploadingKey === "audio:main"
                      ? "Mengunggah..."
                      : "Ganti File Audio"}
                  </span>
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        void uploadAndBind(f, "AUDIO_TRACK", "audio:main", (url) =>
                          onChange({
                            ...customProps,
                            audio: {
                              url,
                              startFromSec: currentAudioStart,
                              volume: currentAudioVolume,
                            },
                          })
                        );
                      }
                      e.target.value = "";
                    }}
                  />
                </label>

                <div className="space-y-2 border-t border-[#232732] pt-2.5">
                  <label className="flex items-center justify-between text-[11px] text-[#7C8394]">
                    <span>Offset Mulai (detik)</span>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      disabled={currentAudioDisabled}
                      value={currentAudioStart}
                      onChange={(e) =>
                        onChange({
                          ...customProps,
                          audio: {
                            url: currentAudioUrl || undefined,
                            startFromSec: Math.max(0, Number(e.target.value) || 0),
                            volume: currentAudioVolume,
                          },
                        })
                      }
                      className="font-mono-tabular w-16 border border-[#232732] bg-[#12141A] px-2 py-1 text-right text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="flex items-center justify-between text-[11px] text-[#7C8394]">
                      <span>Volume</span>
                      <span className="font-mono-tabular text-[#ECEEF2]">
                        {Math.round(currentAudioVolume * 100)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      disabled={currentAudioDisabled}
                      value={currentAudioVolume}
                      onChange={(e) =>
                        onChange({
                          ...customProps,
                          audio: {
                            url: currentAudioUrl || undefined,
                            startFromSec: currentAudioStart,
                            volume: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[#E6FF2A]"
                    />
                  </label>

                  <div className="space-y-1 border-t border-[#232732] pt-2">
                    <div className="flex items-center justify-between text-[11px] text-[#7C8394]">
                      <span>Sync Offset Lirik (ms)</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono-tabular text-[#E6FF2A]">
                          {currentLyricsOffsetMs > 0
                            ? `+${currentLyricsOffsetMs}`
                            : currentLyricsOffsetMs}
                          ms
                        </span>
                        {currentLyricsOffsetMs !== 0 && (
                          <button
                            type="button"
                            onClick={() => updateLyricsOffsetMs(0)}
                            title="Reset Sync Offset Lirik"
                            className="text-[#7C8394] hover:text-white"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-1000}
                      max={1000}
                      step={20}
                      value={currentLyricsOffsetMs}
                      onChange={(e) =>
                        updateLyricsOffsetMs(Number(e.target.value))
                      }
                      className="w-full accent-[#E6FF2A]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...customProps,
                      audio: currentAudioDisabled
                        ? {
                            url: audio?.defaultUrl,
                            startFromSec: audio?.startFromSec ?? 0,
                            volume: audio?.volume ?? 1,
                          }
                        : null,
                    })
                  }
                  className="flex h-8 w-full items-center justify-center gap-1.5 border border-[#232732] bg-[#12141A] font-mono text-[10px] uppercase text-[#7C8394] hover:text-white"
                >
                  {currentAudioDisabled ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                      Aktifkan Audio
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5" />
                      Bisukan Track A1
                    </>
                  )}
                </button>
              </div>
            )}

            {/* TAB: TEMA & WARNA */}
            {tab === "theme" && (
              <div className="space-y-3 border border-[#232732] bg-[#0B0C0F] p-3">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["accentColor", "Accent"],
                      ["secondaryAccent", "Secondary"],
                      ["darkBackground", "Dark BG"],
                      ["lightBackground", "Light BG"],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field} className="space-y-1">
                      <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                        {label}
                      </span>
                      <div className="flex items-center gap-1.5 border border-[#232732] bg-[#12141A] px-2 py-1">
                        <input
                          type="color"
                          value={mergedTheme[field]}
                          onChange={(e) =>
                            updateThemeField(field, e.target.value)
                          }
                          className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10px] text-[#ECEEF2]">
                          {mergedTheme[field]}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="space-y-2.5 border-t border-[#232732] pt-2.5">
                  <CuratedFontPicker
                    label="Heading Font"
                    value={mergedTheme.fontHeading}
                    onChange={(font: CuratedFont) =>
                      updateThemeField("fontHeading", font)
                    }
                  />

                  <CuratedFontPicker
                    label="Body / Lyrics Font"
                    value={mergedTheme.fontBody}
                    onChange={(font: CuratedFont) =>
                      updateThemeField("fontBody", font)
                    }
                  />
                </div>
              </div>
            )}

            {/* TAB: FX & LOOK (Global Post-FX Sliders + Color Grade / Light Leak / Gobo / Particles) */}
            {tab === "fx" && (
              <div className="space-y-3 border border-[#232732] bg-[#0B0C0F] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
                    Look &amp; Atmosphere
                  </span>
                  {(customProps.globalFx !== undefined ||
                    customProps.colorGrade !== undefined) && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...customProps,
                          globalFx: undefined,
                          colorGrade: undefined,
                        })
                      }
                      className="inline-flex items-center gap-1 font-mono text-[9px] uppercase text-[#7C8394] hover:text-white"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Reset
                    </button>
                  )}
                </div>

                {/* Dropdown Look Controls */}
                <div className="space-y-2">
                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                      Color Grade
                    </span>
                    <select
                      value={mergedColorGrade}
                      onChange={(e) =>
                        updateColorGrade(e.target.value as ColorGradePreset)
                      }
                      className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                    >
                      {COLOR_GRADE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                      Light Leak
                    </span>
                    <select
                      value={mergedGlobalFx.lightLeak}
                      onChange={(e) =>
                        updateGlobalFxField(
                          "lightLeak",
                          e.target.value as LightLeakPreset
                        )
                      }
                      className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                    >
                      {LIGHT_LEAK_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                      Gobo Shadow
                    </span>
                    <select
                      value={mergedGlobalFx.goboShadow}
                      onChange={(e) =>
                        updateGlobalFxField(
                          "goboShadow",
                          e.target.value as GoboShadowPreset
                        )
                      }
                      className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                    >
                      {GOBO_SHADOW_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                      Particles
                    </span>
                    <select
                      value={mergedGlobalFx.particles}
                      onChange={(e) =>
                        updateGlobalFxField(
                          "particles",
                          e.target.value as ParticlesPreset
                        )
                      }
                      className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                    >
                      {PARTICLES_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                      Border Frame
                    </span>
                    <select
                      value={mergedGlobalFx.borderFrameStyle}
                      onChange={(e) =>
                        updateGlobalFxField(
                          "borderFrameStyle",
                          e.target.value as BorderFrameStylePreset
                        )
                      }
                      className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                    >
                      {BORDER_FRAME_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                      Stop-Motion Feel
                    </span>
                    <select
                      value={mergedGlobalFx.stopMotionFps}
                      onChange={(e) =>
                        updateGlobalFxField(
                          "stopMotionFps",
                          Number(e.target.value) as StopMotionFps
                        )
                      }
                      className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                    >
                      {STOP_MOTION_FPS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Global Post-FX Sliders */}
                <div className="space-y-2.5 border-t border-[#232732] pt-3">
                  <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
                    Global Post-FX
                  </span>

                  {POST_FX_SLIDERS.map(({ key, label }) => {
                    const val = mergedGlobalFx[key] ?? 0;
                    return (
                      <label key={key} className="block space-y-1">
                        <span className="flex items-center justify-between text-[11px] text-[#7C8394]">
                          <span>{label}</span>
                          <span className="font-mono-tabular text-[10px] text-[#ECEEF2]">
                            {Math.round(val * 100)}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={val}
                          onChange={(e) =>
                            updateGlobalFxField(key, Number(e.target.value))
                          }
                          className="w-full accent-[#E6FF2A]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
