import { staticFile } from "remotion";
import type {
  ArtDirectionConfig,
  BackgroundTheme,
  BlueprintTheme,
  CameraConfig,
  ColorGradePreset,
  GlobalFxConfig,
  MotionTemplateBlueprint,
  TransitionConfig,
} from "../schema";

export interface CustomAudioOverride {
  url?: string;
  startFromSec?: number;
  volume?: number;
}

export interface SceneMotionOverride {
  transitionOut?: Partial<TransitionConfig>;
  camera?: Partial<CameraConfig>;
  hiddenLayerIds?: string[];
}

export interface CustomBlueprintProps {
  photos?: Record<string, string>;
  cutouts?: Record<string, string>;
  texts?: Record<string, string>;
  assets?: Record<string, string>;
  audio?: CustomAudioOverride | null;
  /** Real-time lyrics sync offset in milliseconds (-1000..+1000, default 0) */
  lyricsOffsetMs?: number;
  theme?: Partial<BlueprintTheme>;
  globalFx?: Partial<GlobalFxConfig>;
  colorGrade?: ColorGradePreset;
  sceneOverrides?: Record<string, SceneMotionOverride>;
}

export interface ResolvedEditableSlots {
  photos: Record<string, string>;
  cutouts: Record<string, string>;
  texts: Record<string, string>;
  assets: Record<string, string>;
  audio: {
    url: string;
    startFromSec: number;
    volume: number;
  } | null;
}

export interface SceneRenderContext {
  theme: BlueprintTheme;
  artDirection?: ArtDirectionConfig;
  slots: ResolvedEditableSlots;
  customProps?: CustomBlueprintProps;
  customModulesJs?: Record<string, string>;
  sceneDurationInFrames: number;
  sceneStartFrame: number;
  beatFrames?: number[];
  /** Lyrics timing offset in frames derived from customProps.lyricsOffsetMs */
  lyricsOffsetFrames?: number;
  backgroundColor: string;
  foregroundColor: string;
  isDarkSurface: boolean;
  hiddenLayerIds?: string[];
}

/**
 * Normalizes audio volume from either 0..1 or 0..100 slider scale into a safe [0.0, 1.0] range.
 */
export function normalizeAudioVolume(raw?: number | null): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return 1;
  }
  const scaled = raw > 1 ? raw / 100 : raw;
  return Math.min(1, Math.max(0, scaled));
}

/**
 * Resolves local `/defaults/...` paths via Remotion's `staticFile()` while
 * NEVER wrapping external HTTP(S), data URIs, or blob URLs in `staticFile()`.
 */
export function resolveMediaSrc(rawUrl?: string): string | undefined {
  if (!rawUrl || rawUrl.trim().length === 0) {
    return undefined;
  }
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  const normalized = trimmed.replace(/^\/+/, "");
  try {
    return staticFile(normalized);
  } catch {
    return `/${normalized}`;
  }
}

export function resolveBlueprintSlots(
  blueprint: MotionTemplateBlueprint,
  customProps?: CustomBlueprintProps
): ResolvedEditableSlots {
  const photos: Record<string, string> = {};
  const cutouts: Record<string, string> = {};
  for (const slot of blueprint.editableSlots.photos) {
    const raw = customProps?.photos?.[slot.slotId] ?? slot.defaultUrl;
    const resolved = resolveMediaSrc(raw);
    if (resolved) {
      photos[slot.slotId] = resolved;
    }
    const rawCutout = customProps?.cutouts?.[slot.slotId] ?? slot.cutoutUrl;
    const resolvedCutout = resolveMediaSrc(rawCutout);
    if (resolvedCutout) {
      cutouts[slot.slotId] = resolvedCutout;
    }
  }
  if (customProps?.photos) {
    for (const [k, v] of Object.entries(customProps.photos)) {
      const resolved = resolveMediaSrc(v);
      if (resolved) {
        photos[k] = resolved;
      }
    }
  }
  if (customProps?.cutouts) {
    for (const [k, v] of Object.entries(customProps.cutouts)) {
      const resolved = resolveMediaSrc(v);
      if (resolved) {
        cutouts[k] = resolved;
      }
    }
  }

  const texts: Record<string, string> = {};
  for (const slot of blueprint.editableSlots.texts) {
    texts[slot.slotId] = customProps?.texts?.[slot.slotId] ?? slot.defaultValue;
  }
  if (customProps?.texts) {
    for (const [k, v] of Object.entries(customProps.texts)) {
      texts[k] = v;
    }
  }

  const assets: Record<string, string> = {};
  for (const slot of blueprint.editableSlots.assets) {
    const raw = customProps?.assets?.[slot.slotId] ?? slot.defaultUrl;
    const resolved = resolveMediaSrc(raw);
    if (resolved) {
      assets[slot.slotId] = resolved;
    }
  }
  if (customProps?.assets) {
    for (const [k, v] of Object.entries(customProps.assets)) {
      const resolved = resolveMediaSrc(v);
      if (resolved) {
        assets[k] = resolved;
      }
    }
  }

  let audio: ResolvedEditableSlots["audio"] = null;
  if (customProps?.audio === null) {
    audio = null;
  } else {
    const baseAudio = blueprint.editableSlots.audio;
    const rawUrl = customProps?.audio?.url || baseAudio?.defaultUrl;
    const resolvedUrl = resolveMediaSrc(rawUrl);
    if (resolvedUrl) {
      const rawStart =
        customProps?.audio?.startFromSec ?? baseAudio?.startFromSec ?? 0;
      const safeStartSec =
        typeof rawStart === "number" && Number.isFinite(rawStart)
          ? Math.max(0, rawStart)
          : 0;
      const safeVolume = normalizeAudioVolume(
        customProps?.audio?.volume ?? baseAudio?.volume ?? 1
      );
      audio = {
        url: resolvedUrl,
        startFromSec: safeStartSec,
        volume: safeVolume,
      };
    }
  }

  return { photos, cutouts, texts, assets, audio };
}

/**
 * Resolves a photo slot with automatic cutout preference:
 * 1. If `slots.cutouts[slotId]` is present (e.g. from backend `rembg` auto-cutout), uses it with `isCutout = true`.
 * 2. Otherwise falls back to `slots.photos[slotId]` and flags `isCutout = true` only if the URL points to a cutout PNG.
 */
export function resolvePhotoOrCutout(
  slots: ResolvedEditableSlots,
  slotId?: string
): { src?: string; isCutout: boolean } {
  if (!slotId) return { src: undefined, isCutout: false };
  const explicitCutout = slots.cutouts[slotId];
  if (explicitCutout) {
    return { src: explicitCutout, isCutout: true };
  }
  const photo = slots.photos[slotId];
  if (!photo) return { src: undefined, isCutout: false };
  const lower = photo.toLowerCase();
  const looksCutout =
    lower.includes("/cutouts/") ||
    lower.includes("_cutout") ||
    lower.startsWith("data:image/png");
  return { src: photo, isCutout: looksCutout };
}

export function resolveSceneColors(
  theme: BlueprintTheme,
  backgroundTheme: BackgroundTheme,
  customBackground?: string
): { backgroundColor: string; foregroundColor: string; isDarkSurface: boolean } {
  switch (backgroundTheme) {
    case "light":
      return {
        backgroundColor: theme.lightBackground,
        foregroundColor: theme.primaryTextDark,
        isDarkSurface: false,
      };
    case "dark":
      return {
        backgroundColor: theme.darkBackground,
        foregroundColor: theme.primaryTextLight,
        isDarkSurface: true,
      };
    case "lyrics":
      return {
        backgroundColor: theme.lyricsBackground ?? theme.secondaryAccent,
        foregroundColor: theme.primaryTextLight,
        isDarkSurface: true,
      };
    case "custom": {
      const bg = customBackground ?? theme.darkBackground;
      const isDark = isHexColorDark(bg);
      return {
        backgroundColor: bg,
        foregroundColor: isDark ? theme.primaryTextLight : theme.primaryTextDark,
        isDarkSurface: isDark,
      };
    }
  }
}

export function isHexColorDark(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length < 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.55;
}
