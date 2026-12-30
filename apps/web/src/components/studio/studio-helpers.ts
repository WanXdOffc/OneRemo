import type {
  AssetSlot,
  MediaSlot,
  MotionTemplateBlueprint,
  Scene,
  TextSlot,
} from "@oneremo/remotion/schema";

export interface ModuleDisplayMeta {
  label: string;
  shortLabel: string;
  trackColor: string;
  hasTextOverlay: boolean;
}

const MODULE_META: Record<Scene["module"], ModuleDisplayMeta> = {
  DEVICE_CAMERA_INTRO: {
    label: "Device Camera Intro",
    shortLabel: "Camera Intro",
    trackColor: "#3B82F6",
    hasTextOverlay: false,
  },
  PHONE_MOCKUP_STAGE: {
    label: "Phone Mockup Stage",
    shortLabel: "Phone Stage",
    trackColor: "#6366F1",
    hasTextOverlay: true,
  },
  SYNCED_LYRICS_VIEW: {
    label: "Synced Lyrics View",
    shortLabel: "Synced Lyrics",
    trackColor: "#A855F7",
    hasTextOverlay: true,
  },
  VINYL_TURNTABLE: {
    label: "Vinyl Turntable",
    shortLabel: "Vinyl",
    trackColor: "#EC4899",
    hasTextOverlay: true,
  },
  RIBBON_PATH_TYPOGRAPHY: {
    label: "Ribbon Typography",
    shortLabel: "Ribbon Type",
    trackColor: "#14B8A6",
    hasTextOverlay: true,
  },
  MUSIC_PLAYER_OUTRO: {
    label: "Music Player Outro",
    shortLabel: "Player Outro",
    trackColor: "#F59E0B",
    hasTextOverlay: true,
  },
  PHOTO_VELOCITY_CUT: {
    label: "Photo Velocity JJ",
    shortLabel: "Velocity JJ",
    trackColor: "#E6FF2A",
    hasTextOverlay: true,
  },
  KINETIC_TYPO_SOLO: {
    label: "Kinetic Typography 3D",
    shortLabel: "Kinetic 3D",
    trackColor: "#06B6D4",
    hasTextOverlay: true,
  },
  CODE_EDITOR_WINDOW: {
    label: "VS Code 3D Macro",
    shortLabel: "VS Code 3D",
    trackColor: "#22C55E",
    hasTextOverlay: true,
  },
  SCRAPBOOK_COLLAGE_JOURNEY: {
    label: "Scrapbook Collage Journey",
    shortLabel: "Scrapbook",
    trackColor: "#D97706",
    hasTextOverlay: true,
  },
  POLAROID_TABLE_SHOWCASE: {
    label: "Polaroid Table Showcase",
    shortLabel: "Polaroid",
    trackColor: "#FB923C",
    hasTextOverlay: true,
  },
  SUNLIT_MINIMAL_TYPO: {
    label: "Sunlit Minimal Typo",
    shortLabel: "Sunlit Typo",
    trackColor: "#FCD34D",
    hasTextOverlay: true,
  },
  IOS_CHAT_NOTIFICATION: {
    label: "iOS Chat / Notification",
    shortLabel: "iOS Chat",
    trackColor: "#38BDF8",
    hasTextOverlay: true,
  },
  FILM_STRIP_ROLL: {
    label: "35mm Film Strip Roll",
    shortLabel: "Film Strip",
    trackColor: "#F59E0B",
    hasTextOverlay: true,
  },
  NEWSPAPER_MAGAZINE_COLLAGE: {
    label: "Newspaper Magazine",
    shortLabel: "Newspaper",
    trackColor: "#D6D3D1",
    hasTextOverlay: true,
  },
  NOTES_STORY_TYPING: {
    label: "Notes Story Typing",
    shortLabel: "Notes Story",
    trackColor: "#FACC15",
    hasTextOverlay: true,
  },
  SPOTIFY_WRAPPED_CARD: {
    label: "Spotify Wrapped Card",
    shortLabel: "Wrapped Card",
    trackColor: "#EC4899",
    hasTextOverlay: true,
  },
  CELEBRATION_GREETING_STAGE: {
    label: "Celebration Greeting",
    shortLabel: "Greeting",
    trackColor: "#FB7185",
    hasTextOverlay: true,
  },
  GLASS_ALBUM_SHOWCASE: {
    label: "Glass Album Showcase",
    shortLabel: "Glass Album",
    trackColor: "#818CF8",
    hasTextOverlay: true,
  },
  JJ_MULTICAM_VELOCITY: {
    label: "JJ Multicam Velocity",
    shortLabel: "JJ Multicam",
    trackColor: "#E6FF2A",
    hasTextOverlay: true,
  },
  SPLIT_SCREEN_BENTO_BEAT: {
    label: "Split Screen Bento Beat",
    shortLabel: "Bento Beat",
    trackColor: "#F97316",
    hasTextOverlay: true,
  },
  THREE_D_CARD_CAROUSEL: {
    label: "3D Card Carousel",
    shortLabel: "3D Carousel",
    trackColor: "#A855F7",
    hasTextOverlay: true,
  },
  KINETIC_3D_GRID_STAGE: {
    label: "Kinetic 3D Grid Stage",
    shortLabel: "3D Grid",
    trackColor: "#22D3EE",
    hasTextOverlay: true,
  },
  VHS_RETRO_CAMCORDER: {
    label: "VHS Retro Camcorder",
    shortLabel: "VHS Cam",
    trackColor: "#FBBF24",
    hasTextOverlay: true,
  },
  MANGA_HALFTONE_PANEL: {
    label: "Manga Halftone Panel",
    shortLabel: "Manga Panel",
    trackColor: "#EF4444",
    hasTextOverlay: true,
  },
  AUDIO_SPECTRUM_STAGE: {
    label: "Audio Spectrum Stage",
    shortLabel: "Spectrum",
    trackColor: "#10B981",
    hasTextOverlay: true,
  },
  FREEFORM_MOTION_CANVAS: {
    label: "Freeform Motion Canvas",
    shortLabel: "Freeform 3D",
    trackColor: "#F43F5E",
    hasTextOverlay: true,
  },
  NOTEBOOK_STAMP_COLLAGE: {
    label: "Notebook Stamp Collage",
    shortLabel: "Notebook Stamp",
    trackColor: "#DC2626",
    hasTextOverlay: true,
  },
  PUZZLE_DUO_STAGE: {
    label: "Puzzle Duo Stage",
    shortLabel: "Puzzle Duo",
    trackColor: "#2563EB",
    hasTextOverlay: true,
  },
  POPART_SPEECH_STARBURST: {
    label: "Pop-Art Speech Starburst",
    shortLabel: "Pop-Art Burst",
    trackColor: "#F97316",
    hasTextOverlay: true,
  },
  AIRMAIL_AIRPLANE_REVEAL: {
    label: "Airmail Airplane Reveal",
    shortLabel: "Airmail Plane",
    trackColor: "#0284C7",
    hasTextOverlay: true,
  },
  DUOTONE_VINYL_CUTOUT: {
    label: "Duotone Vinyl Cutout",
    shortLabel: "Duotone Vinyl",
    trackColor: "#EC4899",
    hasTextOverlay: true,
  },
  POSTAGE_STAMP_LETTER_FINALE: {
    label: "Postage Stamp Letter Finale",
    shortLabel: "Postage Letter",
    trackColor: "#EAB308",
    hasTextOverlay: true,
  },
  CUSTOM_FORGED_MODULE: {
    label: "Custom Forged Module",
    shortLabel: "Forged TSX",
    trackColor: "#E6FF2A",
    hasTextOverlay: true,
  },
  CLOUD_TYPO_STAGE: {
    label: "Volumetric Cloud Typo",
    shortLabel: "Cloud Typo",
    trackColor: "#60A5FA",
    hasTextOverlay: true,
  },
  IG_CHAT_STORY: {
    label: "Instagram DM Chat Story",
    shortLabel: "IG Chat",
    trackColor: "#C837AB",
    hasTextOverlay: true,
  },
  HEAVENLY_PARALLAX_COLLAGE: {
    label: "Heavenly 3D Parallax Collage",
    shortLabel: "Heavenly 3D",
    trackColor: "#38BDF8",
    hasTextOverlay: true,
  },
  PASTEL_MOGRAPH_CUTOUT_LYRICS: {
    label: "Pastel Mograph Cutout",
    shortLabel: "Pastel Mograph",
    trackColor: "#F472B6",
    hasTextOverlay: true,
  },
  SOCIAL_UI_MULTIAPP_STORY: {
    label: "Social UI Multi-App 3D",
    shortLabel: "Social UI",
    trackColor: "#1DB954",
    hasTextOverlay: true,
  },
  DOODLE_FRAME_STICKER_JJ: {
    label: "Doodle Frame Sticker JJ",
    shortLabel: "Doodle JJ",
    trackColor: "#FB7185",
    hasTextOverlay: true,
  },
  TAPED_WALL_WORLD_JOURNEY: {
    label: "Taped Wall World Camera",
    shortLabel: "Taped Wall",
    trackColor: "#D97706",
    hasTextOverlay: true,
  },
  ORBITAL_SPACE_LASER_STAGE: {
    label: "Orbital Space Laser 3D",
    shortLabel: "Orbital Laser",
    trackColor: "#0EA5E9",
    hasTextOverlay: true,
  },
};

export function getModuleDisplayMeta(module: Scene["module"]): ModuleDisplayMeta {
  return MODULE_META[module];
}

export function getFriendlySlotLabel(label: string, slotId: string): string {
  const trimmed = (label || "").trim();
  if (trimmed && !trimmed.includes("/") && !trimmed.includes("_")) {
    return trimmed;
  }
  return (trimmed || slotId)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getFriendlyFileName(rawUrl?: string | null): string {
  if (!rawUrl) return "Audio Bawaan";
  const cleaned = rawUrl.split("?")[0].trim();
  const segments = cleaned.split("/").filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last) return "Audio Bawaan";
  return decodeURIComponent(last);
}

export interface SceneSlotBinding {
  photos: MediaSlot[];
  texts: TextSlot[];
  assets: AssetSlot[];
}

function collectPropSlotValues(
  propsObj: Record<string, unknown>
): { photoIds: Set<string>; textIds: Set<string>; assetIds: Set<string> } {
  const photoIds = new Set<string>();
  const textIds = new Set<string>();
  const assetIds = new Set<string>();

  for (const [key, val] of Object.entries(propsObj)) {
    const lower = key.toLowerCase();
    if (typeof val === "string" && val.trim()) {
      if (lower.includes("asset")) {
        assetIds.add(val);
      } else if (lower.includes("photo") || lower.includes("cover")) {
        photoIds.add(val);
      } else if (lower.endsWith("slot")) {
        textIds.add(val);
      }
    } else if (Array.isArray(val)) {
      if (lower.includes("photoslot")) {
        for (const item of val) {
          if (typeof item === "string" && item.trim()) {
            photoIds.add(item);
          }
        }
      } else if (lower.includes("assetslot")) {
        for (const item of val) {
          if (typeof item === "string" && item.trim()) {
            assetIds.add(item);
          }
        }
      } else if (lower.includes("wordslot") || lower.includes("textslot")) {
        for (const item of val) {
          if (typeof item === "string" && item.trim()) {
            textIds.add(item);
          }
        }
      } else if (lower === "messages" || lower === "lines" || lower === "bubbles" || lower === "words") {
        for (const item of val) {
          if (
            item &&
            typeof item === "object" &&
            "textSlotId" in item &&
            typeof (item as { textSlotId?: unknown }).textSlotId === "string"
          ) {
            const sid = (item as { textSlotId: string }).textSlotId.trim();
            if (sid) textIds.add(sid);
          }
        }
      } else if (lower === "layers") {
        for (const item of val) {
          if (!item || typeof item !== "object") continue;
          const layer = item as {
            photoSlotId?: unknown;
            textSlotId?: unknown;
            assetSlotId?: unknown;
          };
          if (typeof layer.photoSlotId === "string" && layer.photoSlotId.trim()) {
            photoIds.add(layer.photoSlotId.trim());
          }
          if (typeof layer.textSlotId === "string" && layer.textSlotId.trim()) {
            textIds.add(layer.textSlotId.trim());
          }
          if (typeof layer.assetSlotId === "string" && layer.assetSlotId.trim()) {
            assetIds.add(layer.assetSlotId.trim());
          }
        }
      }
    }
  }

  return { photoIds, textIds, assetIds };
}

export function getSlotsForScene(
  blueprint: MotionTemplateBlueprint,
  scene: Scene
): SceneSlotBinding {
  const { photoIds, textIds, assetIds } = collectPropSlotValues(
    scene.props as unknown as Record<string, unknown>
  );

  return {
    photos: blueprint.editableSlots.photos.filter((p) => photoIds.has(p.slotId)),
    texts: blueprint.editableSlots.texts.filter((t) => textIds.has(t.slotId)),
    assets: blueprint.editableSlots.assets.filter((a) => assetIds.has(a.slotId)),
  };
}

export function findJumpFrameForSlot(
  blueprint: MotionTemplateBlueprint,
  slotId: string
): number {
  for (const scene of blueprint.scenes) {
    const props = scene.props as unknown as Record<string, unknown>;
    const { photoIds, textIds, assetIds } = collectPropSlotValues(props);
    if (photoIds.has(slotId) || textIds.has(slotId) || assetIds.has(slotId)) {
      return scene.startFrame + Math.min(12, Math.floor(scene.durationInFrames / 4));
    }
  }
  return 0;
}

export function generateWaveformBars(seed: string, count: number): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = Math.sin(i * 0.42 + (hash % 17)) * 0.5 + 0.5;
    const y = Math.cos(i * 1.13 + (hash % 31)) * 0.5 + 0.5;
    const z = Math.sin(i * 0.11) * 0.35 + 0.65;
    const h = Math.max(0.16, Math.min(0.96, (x * 0.55 + y * 0.45) * z));
    bars.push(h);
  }
  return bars;
}
