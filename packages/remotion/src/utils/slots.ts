import { staticFile } from "remotion";
import type {
  BackgroundTheme,
  BlueprintTheme,
  MotionTemplateBlueprint,
} from "../schema";

export interface CustomAudioOverride {
  url?: string;
  startFromSec?: number;
  volume?: number;
}

export interface CustomBlueprintProps {
  photos?: Record<string, string>;
  texts?: Record<string, string>;
  assets?: Record<string, string>;
  audio?: CustomAudioOverride | null;
  theme?: Partial<BlueprintTheme>;
}

export interface ResolvedEditableSlots {
  photos: Record<string, string>;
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
  slots: ResolvedEditableSlots;
  sceneDurationInFrames: number;
  sceneStartFrame: number;
  beatFrames?: number[];
  backgroundColor: string;
  foregroundColor: string;
  isDarkSurface: boolean;
}

/**
 * Resolves local `/defaults/...` paths via Remotion's `staticFile()` while
 * preserving external HTTP(S), data URIs, and blob URLs untouched.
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
  for (const slot of blueprint.editableSlots.photos) {
    const raw = customProps?.photos?.[slot.slotId] ?? slot.defaultUrl;
    const resolved = resolveMediaSrc(raw);
    if (resolved) {
      photos[slot.slotId] = resolved;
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
    const rawUrl = customProps?.audio?.url ?? baseAudio?.defaultUrl;
    const resolvedUrl = resolveMediaSrc(rawUrl);
    if (resolvedUrl) {
      audio = {
        url: resolvedUrl,
        startFromSec:
          customProps?.audio?.startFromSec ?? baseAudio?.startFromSec ?? 0,
        volume: customProps?.audio?.volume ?? baseAudio?.volume ?? 1,
      };
    }
  }

  return { photos, texts, assets, audio };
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
