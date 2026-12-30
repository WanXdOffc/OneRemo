"use client";

import React, { useMemo, useState } from "react";
import type {
  BlueprintTheme,
  CuratedFont,
  MotionTemplateBlueprint,
  Scene,
  ShakePreset,
  TransitionType,
} from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  Crosshair,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  Sliders,
  Upload,
} from "lucide-react";
import { api, type AssetRole } from "@/lib/api";
import { formatDurationSeconds, formatTimecode } from "@/lib/format";
import { CuratedFontPicker } from "./curated-font-picker";
import {
  getFriendlySlotLabel,
  getModuleDisplayMeta,
  getSlotsForScene,
} from "./studio-helpers";

const TRANSITION_OPTIONS: { value: TransitionType; label: string }[] = [
  { value: "cut", label: "Cut (Instant)" },
  { value: "cross_fade", label: "Cross Fade" },
  { value: "whip_pan_left", label: "Whip Pan Left" },
  { value: "whip_pan_right", label: "Whip Pan Right" },
  { value: "whip_zoom", label: "Whip Zoom" },
  { value: "whip_spin", label: "Whip Spin" },
  { value: "slide_up", label: "Slide Up" },
  { value: "flash_white", label: "Flash White" },
  { value: "blur_dissolve", label: "Blur Dissolve" },
  { value: "warm_sunlight_flare", label: "Warm Sunlight Flare" },
  { value: "circular_iris", label: "Circular Iris" },
  { value: "film_burn", label: "Film Burn" },
  { value: "paper_fold", label: "Paper Fold" },
  { value: "glitch_tear", label: "Glitch Tear" },
  { value: "shutter_slice", label: "Shutter Slice" },
  { value: "paper_rip_wipe", label: "Paper Rip Wipe" },
  { value: "origami_unfold", label: "Origami Unfold" },
  { value: "envelope_slide_in", label: "Envelope Slide In" },
  { value: "starburst_explode", label: "Starburst Explode" },
  { value: "whip_zoom_blur", label: "Whip Zoom Blur" },
  { value: "comic_wipe_diagonal", label: "Comic Wipe Diagonal" },
  { value: "camera_pan_slide", label: "Camera Pan Slide" },
  { value: "swirl_spin_blur", label: "Swirl Spin Blur" },
  { value: "meadow_cloud_parting", label: "Meadow Cloud Parting" },
  { value: "vhs_scanline_glitch_tear", label: "VHS Scanline Glitch Tear" },
  { value: "horizontal_strip_slice", label: "Horizontal Strip Slice" },
];

const SHAKE_PRESET_OPTIONS: { value: ShakePreset; label: string }[] = [
  { value: "none", label: "None (Locked)" },
  { value: "subtle_handheld", label: "Subtle Handheld" },
  { value: "dreamy_float", label: "Dreamy Float" },
  { value: "beat_punch", label: "Beat Punch" },
  { value: "alight_bounce", label: "Alight Bounce" },
  { value: "heavy_bass", label: "Heavy Bass" },
  { value: "glitch_jitter", label: "Glitch Jitter" },
  { value: "impact_micro", label: "Impact Micro" },
  { value: "orbit_tilt", label: "Orbit Tilt" },
];

function mapRole(role: string): AssetRole {
  const upper = role.toUpperCase();
  if (upper.includes("DEVICE") || upper.includes("PHONE")) return "DEVICE_FRAME";
  if (upper.includes("STICKER")) return "STICKER";
  if (upper.includes("LOGO") || upper.includes("WATERMARK")) return "LOGO";
  if (upper.includes("BG") || upper.includes("BACKGROUND")) return "BACKGROUND";
  return "OTHER";
}

export interface ContextInspectorProps {
  blueprint: MotionTemplateBlueprint;
  selectedScene: Scene | null;
  selectedSceneIndex: number;
  customProps: CustomBlueprintProps;
  onChange: (next: CustomBlueprintProps) => void;
  onJumpToFrame: (frame: number) => void;
}

export function ContextInspector({
  blueprint,
  selectedScene,
  selectedSceneIndex,
  customProps,
  onChange,
  onJumpToFrame,
}: ContextInspectorProps) {
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const scene = selectedScene ?? blueprint.scenes[0] ?? null;
  const sceneMeta = scene ? getModuleDisplayMeta(scene.module) : null;
  const { fps } = blueprint.meta;

  const sceneSlots = useMemo(() => {
    if (!scene) return { photos: [], texts: [], assets: [] };
    return getSlotsForScene(blueprint, scene);
  }, [blueprint, scene]);

  const mergedTheme: BlueprintTheme = {
    ...blueprint.theme,
    ...(customProps.theme ?? {}),
  };

  const handleUpload = async (
    file: File,
    role: AssetRole,
    key: string,
    applyUrl: (url: string) => void
  ) => {
    setUploadingKey(key);
    setUploadErr(null);
    try {
      const uploaded = await api.assets.upload(file, role);
      applyUrl(uploaded.public_url);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : "Upload gagal.");
    } finally {
      setUploadingKey(null);
    }
  };

  const updatePhoto = (slotId: string, url?: string) => {
    const next = { ...(customProps.photos ?? {}) };
    if (url === undefined) delete next[slotId];
    else next[slotId] = url;
    onChange({ ...customProps, photos: next });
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

  const sceneOverride = scene ? customProps.sceneOverrides?.[scene.id] : undefined;
  const effectiveShake: ShakePreset =
    sceneOverride?.camera?.shakePreset ?? scene?.camera.shakePreset ?? "none";
  const effectiveTransitionType: TransitionType =
    sceneOverride?.transitionOut?.type ?? scene?.transitionOut.type ?? "cut";
  const effectiveTransitionDuration: number =
    sceneOverride?.transitionOut?.durationFrames ??
    scene?.transitionOut.durationFrames ??
    12;

  const updateSceneMotion = (patch: {
    shakePreset?: ShakePreset;
    transitionType?: TransitionType;
    transitionDuration?: number;
  }) => {
    if (!scene) return;
    const prevAll = customProps.sceneOverrides ?? {};
    const prevScene = prevAll[scene.id] ?? {};
    const nextCamera =
      patch.shakePreset !== undefined
        ? { ...(prevScene.camera ?? {}), shakePreset: patch.shakePreset }
        : prevScene.camera;
    const nextTransition =
      patch.transitionType !== undefined || patch.transitionDuration !== undefined
        ? {
            ...(prevScene.transitionOut ?? {}),
            ...(patch.transitionType !== undefined
              ? {
                  type: patch.transitionType,
                  durationFrames:
                    patch.transitionType === "cut"
                      ? 0
                      : Math.max(
                          10,
                          patch.transitionDuration ?? effectiveTransitionDuration ?? 14
                        ),
                }
              : {}),
            ...(patch.transitionDuration !== undefined
              ? { durationFrames: patch.transitionDuration }
              : {}),
          }
        : prevScene.transitionOut;

    onChange({
      ...customProps,
      sceneOverrides: {
        ...prevAll,
        [scene.id]: {
          ...prevScene,
          ...(nextCamera ? { camera: nextCamera } : {}),
          ...(nextTransition ? { transitionOut: nextTransition } : {}),
        },
      },
    });
  };

  const resetSceneMotion = () => {
    if (!scene || !customProps.sceneOverrides?.[scene.id]) return;
    const nextAll = { ...customProps.sceneOverrides };
    delete nextAll[scene.id];
    onChange({
      ...customProps,
      sceneOverrides: Object.keys(nextAll).length > 0 ? nextAll : undefined,
    });
  };

  // Extract inline lyrics lines preview if SYNCED_LYRICS_VIEW is selected
  const syncedLyricsLines =
    scene?.module === "SYNCED_LYRICS_VIEW" ? scene.props.lines : null;

  // Extract FREEFORM_MOTION_CANVAS layers stack (sorted top-most zIndex first)
  const freeformLayers = useMemo(() => {
    if (scene?.module !== "FREEFORM_MOTION_CANVAS") return null;
    return [...scene.props.layers].sort((a, b) => b.zIndex - a.zIndex);
  }, [scene]);

  const hiddenLayerIds = sceneOverride?.hiddenLayerIds ?? [];

  const toggleFreeformLayerVisibility = (layerId: string) => {
    if (!scene) return;
    const prevAll = customProps.sceneOverrides ?? {};
    const prevScene = prevAll[scene.id] ?? {};
    const currentHidden = new Set(prevScene.hiddenLayerIds ?? []);
    if (currentHidden.has(layerId)) {
      currentHidden.delete(layerId);
    } else {
      currentHidden.add(layerId);
    }
    const nextHidden = Array.from(currentHidden);
    onChange({
      ...customProps,
      sceneOverrides: {
        ...prevAll,
        [scene.id]: {
          ...prevScene,
          hiddenLayerIds: nextHidden.length > 0 ? nextHidden : undefined,
        },
      },
    });
  };

  return (
    <aside className="flex h-full w-[300px] shrink-0 flex-col border-l border-[#232732] bg-[#12141A] text-[#ECEEF2]">
      {/* Inspector Header */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#232732] bg-[#161920] px-3">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">
          <Sliders className="h-3 w-3 text-[#E6FF2A]" />
          INSPECTOR
        </span>
        {scene && (
          <span className="font-mono-tabular text-[10px] text-[#7C8394]">
            SCENE #{String(selectedSceneIndex + 1).padStart(2, "0")}
          </span>
        )}
      </div>

      <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-3">
        {uploadErr && (
          <div className="border border-red-500/35 bg-red-500/10 p-2 text-[11px] text-red-200">
            {uploadErr}
          </div>
        )}

        {/* 1. Selected Scene Telemetry Card */}
        {scene && sceneMeta && (
          <div className="border border-[#232732] bg-[#0B0C0F] p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0"
                    style={{ backgroundColor: sceneMeta.trackColor }}
                  />
                  <p className="truncate font-display text-xs font-bold text-white">
                    {sceneMeta.label}
                  </p>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <p className="font-mono text-[10px] text-[#7C8394]">
                    {scene.module}
                  </p>
                  {scene.module === "FREEFORM_MOTION_CANVAS" && (
                    <span className="border border-[#E6FF2A]/60 bg-[#E6FF2A]/15 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[0.08em] text-[#E6FF2A]">
                      CUSTOM AI MOTION
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onJumpToFrame(scene.startFrame + 2)}
                title="Loncat playhead ke awal scene ini"
                className="inline-flex h-6 shrink-0 items-center gap-1 border border-[#232732] bg-[#12141A] px-2 font-mono text-[9px] uppercase text-[#7C8394] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
              >
                <Crosshair className="h-2.5 w-2.5" />
                Focus
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-px bg-[#232732] font-mono text-[10px]">
              <div className="bg-[#12141A] p-2">
                <span className="block text-[8px] text-[#7C8394]">IN</span>
                <span className="font-mono-tabular text-[#ECEEF2]">
                  {formatTimecode(scene.startFrame, fps)}
                </span>
              </div>
              <div className="bg-[#12141A] p-2">
                <span className="block text-[8px] text-[#7C8394]">OUT</span>
                <span className="font-mono-tabular text-[#ECEEF2]">
                  {formatTimecode(scene.startFrame + scene.durationInFrames, fps)}
                </span>
              </div>
              <div className="bg-[#12141A] p-2">
                <span className="block text-[8px] text-[#7C8394]">DUR</span>
                <span className="font-mono-tabular text-[#E6FF2A]">
                  {formatDurationSeconds(scene.durationInFrames, fps)}
                </span>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#7C8394]">
              <span>SHAKE: {effectiveShake}</span>
              <span>OUT: {effectiveTransitionType}</span>
            </div>
          </div>
        )}

        {/* 1b. Per-Scene Motion & Transition Controls */}
        {scene && (
          <div className="space-y-2.5 border border-[#232732] bg-[#0B0C0F] p-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
                <Film className="h-3 w-3 text-[#E6FF2A]" />
                Motion &amp; Transisi Scene
              </span>
              {sceneOverride && (
                <button
                  type="button"
                  onClick={resetSceneMotion}
                  className="inline-flex items-center gap-1 font-mono text-[9px] uppercase text-[#7C8394] hover:text-white"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Reset
                </button>
              )}
            </div>

            <label className="block space-y-1">
              <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                Camera Shake Preset
              </span>
              <select
                value={effectiveShake}
                onChange={(e) =>
                  updateSceneMotion({ shakePreset: e.target.value as ShakePreset })
                }
                className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-[11px] text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
              >
                {SHAKE_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[9px] uppercase text-[#7C8394]">
                Transition Out
              </span>
              <select
                value={effectiveTransitionType}
                onChange={(e) =>
                  updateSceneMotion({
                    transitionType: e.target.value as TransitionType,
                  })
                }
                className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-[11px] text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
              >
                {TRANSITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {effectiveTransitionType !== "cut" && (
              <label className="block space-y-1">
                <span className="flex items-center justify-between font-mono text-[9px] uppercase text-[#7C8394]">
                  <span>Durasi Overlap</span>
                  <span className="font-mono-tabular text-[#ECEEF2]">
                    {effectiveTransitionDuration}f
                  </span>
                </span>
                <input
                  type="range"
                  min={10}
                  max={30}
                  step={2}
                  value={Math.max(10, Math.min(30, effectiveTransitionDuration))}
                  onChange={(e) =>
                    updateSceneMotion({
                      transitionDuration: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#E6FF2A]"
                />
              </label>
            )}
          </div>
        )}

        {/* 2. Scene-Connected Properties (Photos, Texts, Assets) */}
        <div className="space-y-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
            Properti Scene Aktif
          </p>

          {sceneSlots.photos.length === 0 &&
            sceneSlots.texts.length === 0 &&
            sceneSlots.assets.length === 0 && (
              <div className="border border-dashed border-[#232732] bg-[#0B0C0F] p-3 text-[11px] leading-relaxed text-[#7C8394]">
                Scene ini menggunakan animasi prosedural otomatis. Pilih scene
                lain di Timeline bawah atau ubah Tema &amp; Warna di bawah ini.
              </div>
            )}

          {/* Connected Photos */}
          {sceneSlots.photos.map((slot) => {
            const src = customProps.photos?.[slot.slotId] ?? slot.defaultUrl;
            const isCustom = customProps.photos?.[slot.slotId] !== undefined;
            const key = `insp:photo:${slot.slotId}`;
            const friendly = getFriendlySlotLabel(slot.label, slot.slotId);

            return (
              <div
                key={slot.slotId}
                className="flex items-center gap-2.5 border border-[#232732] bg-[#0B0C0F] p-2.5"
              >
                <div className="h-12 w-9 shrink-0 overflow-hidden border border-[#232732] bg-[#12141A]">
                  {src ? (
                    <img
                      src={src}
                      alt={friendly}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#7C8394]">
                      <ImageIcon className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#ECEEF2]">
                    {friendly}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <label className="inline-flex h-6 cursor-pointer items-center gap-1 border border-[#232732] bg-[#12141A] px-2 font-mono text-[10px] text-[#ECEEF2] hover:border-[#E6FF2A] hover:text-[#E6FF2A]">
                      {uploadingKey === key ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      <span>Ganti Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            void handleUpload(f, "HERO_PHOTO", key, (url) =>
                              updatePhoto(slot.slotId, url)
                            );
                          }
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => updatePhoto(slot.slotId, undefined)}
                        title="Reset foto"
                        className="flex h-6 w-6 items-center justify-center text-[#7C8394] hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Connected Texts / Code / Lyrics */}
          {sceneSlots.texts.map((slot) => {
            const val = customProps.texts?.[slot.slotId] ?? slot.defaultValue;
            const isCustom = customProps.texts?.[slot.slotId] !== undefined;
            const friendly = getFriendlySlotLabel(slot.label, slot.slotId);
            const isLong =
              val.includes("\n") ||
              val.length > 48 ||
              slot.slotId.includes("code") ||
              slot.slotId.includes("terminal");

            return (
              <div
                key={slot.slotId}
                className="space-y-1.5 border border-[#232732] bg-[#0B0C0F] p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#ECEEF2]">
                    {friendly}
                  </span>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => updateText(slot.slotId, undefined)}
                      className="text-[#7C8394] hover:text-white"
                      title="Reset teks"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {isLong ? (
                  <textarea
                    rows={4}
                    value={val}
                    onChange={(e) => updateText(slot.slotId, e.target.value)}
                    className="studio-scroll w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 font-mono text-[11px] text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                  />
                ) : (
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => updateText(slot.slotId, e.target.value)}
                    className="w-full border border-[#232732] bg-[#12141A] px-2 py-1.5 text-xs text-[#ECEEF2] focus:border-[#E6FF2A]/70 focus:outline-none"
                  />
                )}
              </div>
            );
          })}

          {/* Connected Device / Sticker Assets */}
          {sceneSlots.assets.map((slot) => {
            const src = customProps.assets?.[slot.slotId] ?? slot.defaultUrl;
            const isCustom = customProps.assets?.[slot.slotId] !== undefined;
            const role = mapRole(slot.role);
            const key = `insp:asset:${slot.slotId}`;
            const friendly = getFriendlySlotLabel(slot.label, slot.slotId);

            return (
              <div
                key={slot.slotId}
                className="flex items-center gap-2.5 border border-[#232732] bg-[#0B0C0F] p-2.5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-[#232732] bg-[#12141A] p-1">
                  {src ? (
                    <img
                      src={src}
                      alt={friendly}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Layers className="h-3.5 w-3.5 text-[#7C8394]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#ECEEF2]">
                    {friendly}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <label className="inline-flex h-6 cursor-pointer items-center gap-1 border border-[#232732] bg-[#12141A] px-2 font-mono text-[10px] text-[#ECEEF2] hover:border-[#E6FF2A] hover:text-[#E6FF2A]">
                      {uploadingKey === key ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      <span>Ganti {role}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            void handleUpload(f, role, key, (url) =>
                              updateAsset(slot.slotId, url)
                            );
                          }
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => updateAsset(slot.slotId, undefined)}
                        className="text-[#7C8394] hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Freeform Motion Canvas Layers Stack (Show/Hide Toggle per Layer) */}
          {freeformLayers && freeformLayers.length > 0 && (
            <div className="space-y-2 border border-[#232732] bg-[#0B0C0F] p-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
                  <Layers className="h-3 w-3 text-[#E6FF2A]" />
                  Layers Stack ({freeformLayers.length})
                </span>
                {hiddenLayerIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!scene) return;
                      const prevAll = customProps.sceneOverrides ?? {};
                      const prevScene = prevAll[scene.id] ?? {};
                      onChange({
                        ...customProps,
                        sceneOverrides: {
                          ...prevAll,
                          [scene.id]: {
                            ...prevScene,
                            hiddenLayerIds: undefined,
                          },
                        },
                      });
                    }}
                    className="font-mono text-[9px] uppercase text-[#7C8394] hover:text-white"
                  >
                    Tampilkan Semua
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {freeformLayers.map((layer) => {
                  const isHidden = hiddenLayerIds.includes(layer.id);
                  const boundSlot =
                    layer.photoSlotId || layer.textSlotId || layer.assetSlotId;
                  return (
                    <div
                      key={layer.id}
                      className={
                        isHidden
                          ? "flex items-center justify-between gap-2 border border-[#232732]/60 bg-[#12141A]/50 px-2 py-1.5 opacity-55"
                          : "flex items-center justify-between gap-2 border border-[#232732] bg-[#12141A] px-2 py-1.5"
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="border border-[#232732] bg-[#0B0C0F] px-1 py-0.5 font-mono text-[8px] uppercase text-[#E6FF2A]">
                            {layer.type.replace("_", " ")}
                          </span>
                          <span className="truncate font-mono text-[10px] text-[#ECEEF2]">
                            {layer.id}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[9px] text-[#7C8394]">
                          Z:{layer.zIndex} · {layer.startFrame}f–{layer.endFrame}f
                          {boundSlot ? ` · slot:${boundSlot}` : ""}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleFreeformLayerVisibility(layer.id)}
                        title={
                          isHidden
                            ? "Tampilkan layer ini"
                            : "Sembunyikan layer ini"
                        }
                        aria-label={
                          isHidden
                            ? `Tampilkan layer ${layer.id}`
                            : `Sembunyikan layer ${layer.id}`
                        }
                        className="flex h-6 w-6 shrink-0 items-center justify-center border border-[#232732] bg-[#0B0C0F] text-[#7C8394] hover:border-[#E6FF2A]/60 hover:text-white"
                      >
                        {isHidden ? (
                          <EyeOff className="h-3 w-3 text-amber-400" />
                        ) : (
                          <Eye className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Synced Lyrics Cue Jump List (when SYNCED_LYRICS_VIEW selected) */}
          {syncedLyricsLines && syncedLyricsLines.length > 0 && (
            <div className="space-y-1.5 border border-[#232732] bg-[#0B0C0F] p-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8394]">
                Cue Baris Lirik ({syncedLyricsLines.length})
              </p>
              <div className="space-y-1">
                {syncedLyricsLines.map((line, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() =>
                      onJumpToFrame((scene?.startFrame ?? 0) + line.startFrame + 2)
                    }
                    className="flex w-full items-center justify-between gap-2 border border-transparent bg-[#12141A] px-2 py-1 text-left text-[11px] text-[#ECEEF2] hover:border-[#E6FF2A]/50"
                  >
                    <span className="truncate">{line.text}</span>
                    <span className="font-mono-tabular shrink-0 text-[9px] text-[#7C8394]">
                      +{line.startFrame}f
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Quick Theme Controls */}
        <div className="space-y-2.5 border-t border-[#232732] pt-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
              <Palette className="h-3 w-3 text-[#E6FF2A]" />
              Tema Cepat
            </span>
            {customProps.theme && Object.keys(customProps.theme).length > 0 && (
              <button
                type="button"
                onClick={() => onChange({ ...customProps, theme: undefined })}
                className="font-mono text-[9px] uppercase text-[#7C8394] hover:text-white"
              >
                Reset
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ["accentColor", "Accent"],
                ["darkBackground", "Dark BG"],
                ["lightBackground", "Light BG"],
              ] as const
            ).map(([field, label]) => (
              <label
                key={field}
                className="flex flex-col items-center gap-1 border border-[#232732] bg-[#0B0C0F] p-1.5"
              >
                <input
                  type="color"
                  value={mergedTheme[field]}
                  onChange={(e) => updateThemeField(field, e.target.value)}
                  className="h-5 w-full cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[8px] uppercase text-[#7C8394]">
                  {label}
                </span>
              </label>
            ))}
          </div>

          <div className="space-y-2">
            <CuratedFontPicker
              compact
              label="Heading Font"
              value={mergedTheme.fontHeading}
              onChange={(font: CuratedFont) =>
                updateThemeField("fontHeading", font)
              }
            />
            <CuratedFontPicker
              compact
              label="Body / Lyrics Font"
              value={mergedTheme.fontBody}
              onChange={(font: CuratedFont) =>
                updateThemeField("fontBody", font)
              }
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
