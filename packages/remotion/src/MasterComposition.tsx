import React, { useEffect, useMemo, useRef } from "react";
import { AbsoluteFill, Audio, Sequence, useVideoConfig } from "remotion";
import { CameraRig } from "./effects/CameraRig";
import { CustomModuleRunner } from "./custom/CustomModuleRunner";
import { GlobalOverlayLayer } from "./effects/GlobalOverlayLayer";
import { useCuratedFont } from "./effects/KineticText";
import { clampTransitionOverlap } from "./effects/physics";
import { TransitionWrapper } from "./effects/TransitionWrapper";
import type {
  BlueprintTheme,
  GlobalFxConfig,
  MotionTemplateBlueprint,
  Scene,
  TimedWord,
  TransitionConfig,
} from "./schema";
import {
  AirmailAirplaneReveal,
  AudioSpectrumStage,
  CelebrationGreetingStage,
  CloudTypoStage,
  CodeEditorWindow,
  DeviceCameraIntro,
  DoodleFrameStickerJj,
  DuotoneVinylCutout,
  FilmStripRoll,
  FreeformMotionCanvas,
  GlassAlbumShowcase,
  HeavenlyParallaxCollage,
  IgChatStory,
  IosChatNotification,
  JjMulticamVelocity,
  Kinetic3DGridStage,
  KineticTypoSolo,
  MangaHalftonePanel,
  MusicPlayerOutro,
  NewspaperMagazineCollage,
  NotebookStampCollage,
  NotesStoryTyping,
  OrbitalSpaceLaserStage,
  PastelMographCutoutLyrics,
  PhoneMockupStage,
  PhotoVelocityCut,
  PolaroidTableShowcase,
  PopartSpeechStarburst,
  PostageStampLetterFinale,
  PuzzleDuoStage,
  RibbonPathTypography,
  ScrapbookCollageJourney,
  SocialUiMultiappStory,
  SplitScreenBentoBeat,
  SpotifyWrappedCard,
  SunlitMinimalTypo,
  SyncedLyricsView,
  TapedWallWorldJourney,
  ThreeDCardCarousel,
  VhsRetroCamcorder,
  VinylTurntable,
} from "./scenes";
import {
  normalizeAudioVolume,
  resolveBlueprintSlots,
  resolveSceneColors,
  type CustomBlueprintProps,
  type SceneRenderContext,
} from "./utils/slots";

export type MasterCompositionProps = {
  blueprint: MotionTemplateBlueprint;
  customProps?: CustomBlueprintProps;
  /** Runtime map of `slug -> compiledJs` injected from `/api/custom-modules/runtime-bundle` */
  customModulesJs?: Record<string, string>;
};

export interface ScheduledSceneEntry {
  scene: Scene;
  /** Absolute Sequence `from` frame — ALWAYS equals `scene.startFrame` (0 frame drift!) */
  from: number;
  /** Compensated Sequence `durationInFrames` = `scene.durationInFrames + overlapOut` (clamped to totalDurationInFrames) */
  mountedDuration: number;
  /** Exact trailing overlap frames shared with the incoming next scene */
  overlapOut: number;
  /** Incoming transition synchronized symmetrically with previous scene's `overlapOut` */
  transitionIn?: TransitionConfig;
  /** Outgoing transition aligned to the trailing `overlapOut` window */
  transitionOut: TransitionConfig;
}

/**
 * Computes a strictly Zero-Drift scene schedule for `<MasterComposition>`.
 *
 * HUKUM MUTLAK:
 * 1. Scene `k` ALWAYS mounts at `from = scene.startFrame` (absolute frame synced to Track A1).
 *    Prior scenes' `overlapFrames` NEVER shift subsequent scenes earlier or later (0 drift across N scenes).
 * 2. Outgoing non-cut transitions extend ONLY the outgoing scene's `<Sequence>` by `overlapOut` frames
 *    while clamping cleanly against both adjacent scenes' durations and `totalDurationInFrames`.
 * 3. Total visual timeline length matches `totalDurationInFrames` with zero accumulation drift.
 */
export function computeZeroDriftSceneSchedule(
  scenes: readonly Scene[],
  totalDurationInFrames: number
): ScheduledSceneEntry[] {
  const sorted = [...scenes].sort((a, b) => a.startFrame - b.startFrame);
  const safeTotal = Math.max(1, Math.round(totalDurationInFrames));
  const entries: ScheduledSceneEntry[] = [];

  for (let idx = 0; idx < sorted.length; idx++) {
    const scene = sorted[idx];
    const nextScene = idx < sorted.length - 1 ? sorted[idx + 1] : undefined;
    const prevEntry = idx > 0 ? entries[idx - 1] : undefined;

    // Absolute startFrame is NEVER accumulated or shifted by previous overlaps
    const from = Math.max(0, scene.startFrame);
    const remainingTotal = Math.max(1, safeTotal - from);
    const baseDuration = Math.min(scene.durationInFrames, remainingTotal);

    let overlapOut = 0;
    if (
      nextScene &&
      scene.transitionOut.type !== "cut" &&
      scene.transitionOut.durationFrames > 0
    ) {
      const requestedOverlap = clampTransitionOverlap(
        scene.transitionOut.durationFrames
      );
      const maxOverlapByTotal = Math.max(0, remainingTotal - baseDuration);
      const maxOverlapByCurrent = Math.floor(baseDuration / 2);
      const maxOverlapByNext = Math.floor(nextScene.durationInFrames / 2);
      // Only extend into the next scene cleanly when scenes meet contiguously
      const gapToNext = Math.max(0, nextScene.startFrame - (from + baseDuration));
      overlapOut =
        gapToNext > 0
          ? 0
          : Math.max(
              0,
              Math.min(
                requestedOverlap,
                maxOverlapByTotal,
                maxOverlapByCurrent,
                maxOverlapByNext
              )
            );
    }

    const mountedDuration = Math.min(remainingTotal, baseDuration + overlapOut);

    const transitionIn: TransitionConfig | undefined =
      prevEntry && prevEntry.overlapOut > 0 && prevEntry.transitionOut.type !== "cut"
        ? {
            type: prevEntry.transitionOut.type,
            durationFrames: prevEntry.overlapOut,
          }
        : undefined;

    const transitionOut: TransitionConfig =
      overlapOut > 0
        ? {
            type: scene.transitionOut.type,
            durationFrames: overlapOut,
          }
        : { type: "cut", durationFrames: 0 };

    entries.push({
      scene,
      from,
      mountedDuration,
      overlapOut,
      transitionIn,
      transitionOut,
    });
  }

  return entries;
}

function shiftFrame(frame: number, delta: number, minVal: number = 0): number {
  return Math.max(minVal, Math.round(frame + delta));
}

function applyOffsetAndSlotsToWords(
  words: readonly TimedWord[],
  offsetFrames: number,
  textSlots: Record<string, string>
): TimedWord[] {
  return words.map((w) => {
    const resolvedText =
      w.textSlotId && textSlots[w.textSlotId] !== undefined
        ? textSlots[w.textSlotId]
        : w.text;
    const nextAt = shiftFrame(w.atFrame, offsetFrames, 0);
    const nextEnd =
      w.endFrame !== undefined
        ? Math.max(nextAt + 1, shiftFrame(w.endFrame, offsetFrames, 1))
        : undefined;
    return {
      ...w,
      text: resolvedText,
      atFrame: nextAt,
      ...(nextEnd !== undefined ? { endFrame: nextEnd } : {}),
    };
  });
}

/**
 * Applies real-time `lyricsOffsetFrames` and `textSlotId` overrides across every scene module
 * without mutating the original blueprint or shifting Track A1 audio.
 */
export function applyLyricsOffsetAndSlotsToScene(
  scene: Scene,
  offsetFrames: number,
  textSlots: Record<string, string>
): Scene {
  const hasOffset = offsetFrames !== 0;
  const propsAny = scene.props as Record<string, unknown>;
  let changed = false;
  const nextProps: Record<string, unknown> = { ...propsAny };

  if (Array.isArray(propsAny.words)) {
    nextProps.words = applyOffsetAndSlotsToWords(
      propsAny.words as TimedWord[],
      offsetFrames,
      textSlots
    );
    changed = true;
  }

  if (scene.module === "SYNCED_LYRICS_VIEW") {
    nextProps.lines = scene.props.lines.map((line) => {
      const nextStart = shiftFrame(line.startFrame, offsetFrames, 0);
      const nextEnd = Math.max(
        nextStart + 1,
        shiftFrame(line.endFrame, offsetFrames, 1)
      );
      const resolvedText =
        line.textSlotId && textSlots[line.textSlotId] !== undefined
          ? textSlots[line.textSlotId]
          : line.text;
      return {
        ...line,
        text: resolvedText,
        startFrame: nextStart,
        endFrame: nextEnd,
      };
    });
    changed = true;
  } else if (scene.module === "NOTES_STORY_TYPING" && hasOffset) {
    nextProps.lines = scene.props.lines.map((line) => {
      const nextStart = shiftFrame(line.startFrame, offsetFrames, 0);
      const nextEnd = Math.max(
        nextStart + 1,
        shiftFrame(line.endFrame, offsetFrames, 1)
      );
      return { ...line, startFrame: nextStart, endFrame: nextEnd };
    });
    changed = true;
  } else if (scene.module === "POPART_SPEECH_STARBURST" && hasOffset) {
    nextProps.bubbles = scene.props.bubbles.map((b) => {
      const nextAt = shiftFrame(b.atFrame, offsetFrames, 0);
      const nextEnd =
        b.endFrame !== undefined
          ? Math.max(nextAt + 1, shiftFrame(b.endFrame, offsetFrames, 1))
          : undefined;
      return {
        ...b,
        atFrame: nextAt,
        ...(nextEnd !== undefined ? { endFrame: nextEnd } : {}),
      };
    });
    changed = true;
  } else if (scene.module === "IOS_CHAT_NOTIFICATION" && hasOffset) {
    nextProps.messages = scene.props.messages.map((m) => ({
      ...m,
      atFrame: shiftFrame(m.atFrame, offsetFrames, 0),
    }));
    changed = true;
  } else if (scene.module === "IG_CHAT_STORY" && hasOffset) {
    nextProps.messages = scene.props.messages.map((m) => ({
      ...m,
      atFrame: shiftFrame(m.atFrame, offsetFrames, 0),
      ...(m.reactionAtFrame !== undefined
        ? { reactionAtFrame: shiftFrame(m.reactionAtFrame, offsetFrames, 0) }
        : {}),
    }));
    changed = true;
  } else if (scene.module === "FREEFORM_MOTION_CANVAS" && hasOffset) {
    nextProps.layers = scene.props.layers.map((layer) => {
      if (layer.type !== "text" && layer.type !== "stamp_badge") {
        return layer;
      }
      const nextStart = shiftFrame(layer.startFrame, offsetFrames, 0);
      const nextEnd = Math.max(
        nextStart + 1,
        shiftFrame(layer.endFrame, offsetFrames, 1)
      );
      const nextKfs = layer.keyframes.map((kf) => ({
        ...kf,
        frame: shiftFrame(kf.frame, offsetFrames, 0),
      }));
      return {
        ...layer,
        startFrame: nextStart,
        endFrame: nextEnd,
        keyframes: nextKfs,
      };
    });
    changed = true;
  }

  if (!changed) {
    return scene;
  }
  return {
    ...scene,
    props: nextProps,
  } as Scene;
}

function renderSceneModule(scene: Scene, context: SceneRenderContext): React.ReactNode {
  switch (scene.module) {
    case "DEVICE_CAMERA_INTRO":
      return <DeviceCameraIntro props={scene.props} context={context} />;
    case "PHONE_MOCKUP_STAGE":
      return <PhoneMockupStage props={scene.props} context={context} />;
    case "SYNCED_LYRICS_VIEW":
      return <SyncedLyricsView props={scene.props} context={context} />;
    case "VINYL_TURNTABLE":
      return <VinylTurntable props={scene.props} context={context} />;
    case "RIBBON_PATH_TYPOGRAPHY":
      return <RibbonPathTypography props={scene.props} context={context} />;
    case "MUSIC_PLAYER_OUTRO":
      return <MusicPlayerOutro props={scene.props} context={context} />;
    case "PHOTO_VELOCITY_CUT":
      return <PhotoVelocityCut props={scene.props} context={context} />;
    case "KINETIC_TYPO_SOLO":
      return <KineticTypoSolo props={scene.props} context={context} />;
    case "CODE_EDITOR_WINDOW":
      return <CodeEditorWindow props={scene.props} context={context} />;
    case "SCRAPBOOK_COLLAGE_JOURNEY":
      return <ScrapbookCollageJourney props={scene.props} context={context} />;
    case "POLAROID_TABLE_SHOWCASE":
      return <PolaroidTableShowcase props={scene.props} context={context} />;
    case "SUNLIT_MINIMAL_TYPO":
      return <SunlitMinimalTypo props={scene.props} context={context} />;
    case "IOS_CHAT_NOTIFICATION":
      return <IosChatNotification props={scene.props} context={context} />;
    case "FILM_STRIP_ROLL":
      return <FilmStripRoll props={scene.props} context={context} />;
    case "NEWSPAPER_MAGAZINE_COLLAGE":
      return <NewspaperMagazineCollage props={scene.props} context={context} />;
    case "NOTES_STORY_TYPING":
      return <NotesStoryTyping props={scene.props} context={context} />;
    case "SPOTIFY_WRAPPED_CARD":
      return <SpotifyWrappedCard props={scene.props} context={context} />;
    case "CELEBRATION_GREETING_STAGE":
      return <CelebrationGreetingStage props={scene.props} context={context} />;
    case "GLASS_ALBUM_SHOWCASE":
      return <GlassAlbumShowcase props={scene.props} context={context} />;
    case "JJ_MULTICAM_VELOCITY":
      return <JjMulticamVelocity props={scene.props} context={context} />;
    case "SPLIT_SCREEN_BENTO_BEAT":
      return <SplitScreenBentoBeat props={scene.props} context={context} />;
    case "THREE_D_CARD_CAROUSEL":
      return <ThreeDCardCarousel props={scene.props} context={context} />;
    case "KINETIC_3D_GRID_STAGE":
      return <Kinetic3DGridStage props={scene.props} context={context} />;
    case "VHS_RETRO_CAMCORDER":
      return <VhsRetroCamcorder props={scene.props} context={context} />;
    case "MANGA_HALFTONE_PANEL":
      return <MangaHalftonePanel props={scene.props} context={context} />;
    case "AUDIO_SPECTRUM_STAGE":
      return <AudioSpectrumStage props={scene.props} context={context} />;
    case "FREEFORM_MOTION_CANVAS":
      return <FreeformMotionCanvas props={scene.props} context={context} />;
    case "NOTEBOOK_STAMP_COLLAGE":
      return <NotebookStampCollage props={scene.props} context={context} />;
    case "PUZZLE_DUO_STAGE":
      return <PuzzleDuoStage props={scene.props} context={context} />;
    case "POPART_SPEECH_STARBURST":
      return <PopartSpeechStarburst props={scene.props} context={context} />;
    case "AIRMAIL_AIRPLANE_REVEAL":
      return <AirmailAirplaneReveal props={scene.props} context={context} />;
    case "DUOTONE_VINYL_CUTOUT":
      return <DuotoneVinylCutout props={scene.props} context={context} />;
    case "POSTAGE_STAMP_LETTER_FINALE":
      return <PostageStampLetterFinale props={scene.props} context={context} />;
    case "CLOUD_TYPO_STAGE":
      return <CloudTypoStage props={scene.props} context={context} />;
    case "IG_CHAT_STORY":
      return <IgChatStory props={scene.props} context={context} />;
    case "HEAVENLY_PARALLAX_COLLAGE":
      return <HeavenlyParallaxCollage props={scene.props} context={context} />;
    case "PASTEL_MOGRAPH_CUTOUT_LYRICS":
      return <PastelMographCutoutLyrics props={scene.props} context={context} />;
    case "SOCIAL_UI_MULTIAPP_STORY":
      return <SocialUiMultiappStory props={scene.props} context={context} />;
    case "DOODLE_FRAME_STICKER_JJ":
      return <DoodleFrameStickerJj props={scene.props} context={context} />;
    case "TAPED_WALL_WORLD_JOURNEY":
      return <TapedWallWorldJourney props={scene.props} context={context} />;
    case "ORBITAL_SPACE_LASER_STAGE":
      return <OrbitalSpaceLaserStage props={scene.props} context={context} />;
    case "CUSTOM_FORGED_MODULE": {
      const resolvedCompiledJs =
        scene.props.compiledJs ||
        context.customModulesJs?.[scene.props.customModuleSlug];
      return (
        <CustomModuleRunner
          compiledJs={resolvedCompiledJs}
          customModuleSlug={scene.props.customModuleSlug}
          moduleProps={scene.props}
          editableSlots={context.slots}
          customProps={context.customProps}
          theme={context.theme}
          artDirection={context.artDirection}
          beatFrames={context.beatFrames}
          words={scene.props.words}
          backgroundColor={context.backgroundColor}
          foregroundColor={context.foregroundColor}
          isDarkSurface={context.isDarkSurface}
          sceneDurationInFrames={context.sceneDurationInFrames}
        />
      );
    }
  }
}

export const MasterComposition: React.FC<MasterCompositionProps> = ({
  blueprint,
  customProps,
  customModulesJs,
}) => {
  const { fps } = useVideoConfig();

  const mergedTheme: BlueprintTheme = useMemo(
    () => ({
      ...blueprint.theme,
      ...(customProps?.theme ?? {}),
    }),
    [blueprint.theme, customProps?.theme]
  );

  // Preload curated heading & body fonts cleanly via @remotion/google-fonts
  useCuratedFont(mergedTheme.fontHeading);
  useCuratedFont(mergedTheme.fontBody);

  const resolvedSlots = useMemo(
    () => resolveBlueprintSlots(blueprint, customProps),
    [blueprint, customProps]
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resolvedAudioUrl = resolvedSlots.audio?.url ?? null;
  const safeAudioVolume = normalizeAudioVolume(resolvedSlots.audio?.volume);
  const audioStartFromFrames = resolvedSlots.audio
    ? Math.max(0, Math.round(resolvedSlots.audio.startFromSec * fps))
    : 0;

  useEffect(() => {
    if (typeof window === "undefined") return;
    console.info("[STUDIO AUDIO] Composition audio config", {
      resolvedAudioUrl,
      safeVolume: safeAudioVolume,
      startFromFrames: audioStartFromFrames,
      fps,
      muted: safeAudioVolume <= 0,
    });
  }, [resolvedAudioUrl, safeAudioVolume, audioStartFromFrames, fps]);

  useEffect(() => {
    if (typeof window === "undefined" || !resolvedAudioUrl) return;
    const el = audioRef.current;
    if (!el) return;

    const handleLoaded = () => {
      console.info("[STUDIO AUDIO] <audio> metadata loaded", {
        src: el.currentSrc || el.src,
        durationSec: el.duration,
        readyState: el.readyState,
        muted: el.muted,
        volume: el.volume,
      });
    };
    const handleError = () => {
      console.error("[STUDIO AUDIO] <audio> load/decode error", {
        src: el.currentSrc || el.src,
        code: el.error?.code,
        message: el.error?.message,
        networkState: el.networkState,
      });
    };

    el.addEventListener("loadedmetadata", handleLoaded);
    el.addEventListener("error", handleError);
    return () => {
      el.removeEventListener("loadedmetadata", handleLoaded);
      el.removeEventListener("error", handleError);
    };
  }, [resolvedAudioUrl]);

  const mergedGlobalFx: GlobalFxConfig | undefined = useMemo(() => {
    if (!blueprint.globalFx && !customProps?.globalFx) return undefined;
    return {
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
      ...(customProps?.globalFx ?? {}),
    };
  }, [blueprint.globalFx, customProps?.globalFx]);

  const mergedColorGrade = customProps?.colorGrade ?? blueprint.colorGrade;

  const lyricsOffsetFrames = useMemo(() => {
    const ms = customProps?.lyricsOffsetMs;
    if (typeof ms !== "number" || !Number.isFinite(ms)) return 0;
    const clampedMs = Math.max(-1000, Math.min(1000, ms));
    return Math.round((clampedMs / 1000) * fps);
  }, [customProps?.lyricsOffsetMs, fps]);

  const scheduledScenes = useMemo(() => {
    const overrides = customProps?.sceneOverrides;
    const preparedScenes = blueprint.scenes.map((rawScene) => {
      const ov = overrides?.[rawScene.id];
      const withOverride = ov
        ? {
            ...rawScene,
            camera: ov.camera ? { ...rawScene.camera, ...ov.camera } : rawScene.camera,
            transitionOut: ov.transitionOut
              ? { ...rawScene.transitionOut, ...ov.transitionOut }
              : rawScene.transitionOut,
          }
        : rawScene;
      return applyLyricsOffsetAndSlotsToScene(
        withOverride,
        lyricsOffsetFrames,
        resolvedSlots.texts
      );
    });
    return computeZeroDriftSceneSchedule(
      preparedScenes,
      blueprint.meta.durationInFrames
    );
  }, [
    blueprint.scenes,
    blueprint.meta.durationInFrames,
    customProps?.sceneOverrides,
    lyricsOffsetFrames,
    resolvedSlots.texts,
  ]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: mergedTheme.darkBackground,
        overflow: "hidden",
      }}
    >
      {resolvedAudioUrl && (
        <Audio
          ref={audioRef}
          src={resolvedAudioUrl}
          {...(audioStartFromFrames > 0 ? { startFrom: audioStartFromFrames } : {})}
          volume={safeAudioVolume}
          muted={safeAudioVolume <= 0}
        />
      )}

      <GlobalOverlayLayer
        globalFx={mergedGlobalFx}
        colorGrade={mergedColorGrade}
        beatFrames={blueprint.meta.beatFrames}
      >
        {scheduledScenes.map((entry) => {
          const { scene, from, mountedDuration, transitionIn, transitionOut } = entry;

          const colors = resolveSceneColors(
            mergedTheme,
            scene.backgroundTheme,
            scene.customBackground
          );

          const context: SceneRenderContext = {
            theme: mergedTheme,
            artDirection: blueprint.artDirection,
            slots: resolvedSlots,
            customProps,
            customModulesJs,
            sceneDurationInFrames: scene.durationInFrames,
            sceneStartFrame: from,
            beatFrames: blueprint.meta.beatFrames,
            lyricsOffsetFrames,
            backgroundColor: colors.backgroundColor,
            foregroundColor: colors.foregroundColor,
            isDarkSurface: colors.isDarkSurface,
            hiddenLayerIds: customProps?.sceneOverrides?.[scene.id]?.hiddenLayerIds,
          };

          return (
            <Sequence
              key={scene.id}
              name={`${scene.id} (${scene.module})`}
              from={from}
              durationInFrames={mountedDuration}
            >
              <TransitionWrapper
                durationInFrames={mountedDuration}
                transitionIn={transitionIn}
                transitionOut={transitionOut}
              >
                <CameraRig
                  camera={scene.camera}
                  durationInFrames={scene.durationInFrames}
                  sceneStartFrame={from}
                  beatFrames={blueprint.meta.beatFrames}
                >
                  {renderSceneModule(scene, context)}
                </CameraRig>
              </TransitionWrapper>
            </Sequence>
          );
        })}
      </GlobalOverlayLayer>
    </AbsoluteFill>
  );
};
