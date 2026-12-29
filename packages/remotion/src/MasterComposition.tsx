import React, { useEffect, useMemo, useRef } from "react";
import { AbsoluteFill, Audio, Sequence, useVideoConfig } from "remotion";
import { CameraRig } from "./effects/CameraRig";
import { GlobalOverlayLayer } from "./effects/GlobalOverlayLayer";
import { useCuratedFont } from "./effects/KineticText";
import { clampTransitionOverlap } from "./effects/physics";
import { TransitionWrapper } from "./effects/TransitionWrapper";
import type {
  BlueprintTheme,
  GlobalFxConfig,
  MotionTemplateBlueprint,
  Scene,
} from "./schema";
import {
  AirmailAirplaneReveal,
  AudioSpectrumStage,
  CelebrationGreetingStage,
  CodeEditorWindow,
  DeviceCameraIntro,
  DuotoneVinylCutout,
  FilmStripRoll,
  FreeformMotionCanvas,
  GlassAlbumShowcase,
  IosChatNotification,
  JjMulticamVelocity,
  Kinetic3DGridStage,
  KineticTypoSolo,
  MangaHalftonePanel,
  MusicPlayerOutro,
  NewspaperMagazineCollage,
  NotebookStampCollage,
  NotesStoryTyping,
  PhoneMockupStage,
  PhotoVelocityCut,
  PolaroidTableShowcase,
  PopartSpeechStarburst,
  PostageStampLetterFinale,
  PuzzleDuoStage,
  RibbonPathTypography,
  ScrapbookCollageJourney,
  SplitScreenBentoBeat,
  SpotifyWrappedCard,
  SunlitMinimalTypo,
  SyncedLyricsView,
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
};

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
  }
}

export const MasterComposition: React.FC<MasterCompositionProps> = ({
  blueprint,
  customProps,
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
      ...(blueprint.globalFx ?? {}),
      ...(customProps?.globalFx ?? {}),
    };
  }, [blueprint.globalFx, customProps?.globalFx]);

  const mergedColorGrade = customProps?.colorGrade ?? blueprint.colorGrade;

  const sortedScenes = useMemo(() => {
    const overrides = customProps?.sceneOverrides;
    return [...blueprint.scenes]
      .sort((a, b) => a.startFrame - b.startFrame)
      .map((scene) => {
        const ov = overrides?.[scene.id];
        if (!ov) return scene;
        return {
          ...scene,
          camera: ov.camera ? { ...scene.camera, ...ov.camera } : scene.camera,
          transitionOut: ov.transitionOut
            ? { ...scene.transitionOut, ...ov.transitionOut }
            : scene.transitionOut,
        };
      });
  }, [blueprint.scenes, customProps?.sceneOverrides]);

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
        {sortedScenes.map((scene, idx) => {
          const prevScene = idx > 0 ? sortedScenes[idx - 1] : undefined;
          const hasNextScene = idx < sortedScenes.length - 1;

          const transitionIn =
            prevScene && prevScene.transitionOut.type !== "cut"
              ? {
                  type: prevScene.transitionOut.type,
                  durationFrames: clampTransitionOverlap(
                    prevScene.transitionOut.durationFrames
                  ),
                }
              : undefined;

          // Rule 4: Extend outgoing scene by 10–18 overlap frames so outgoing & incoming
          // scenes physically overlap simultaneously during the whip/dissolve transition.
          const overlapOut =
            hasNextScene && scene.transitionOut.type !== "cut"
              ? clampTransitionOverlap(scene.transitionOut.durationFrames)
              : 0;

          const effectiveTransitionOut =
            overlapOut > 0
              ? {
                  type: scene.transitionOut.type,
                  durationFrames: overlapOut,
                }
              : { type: "cut" as const, durationFrames: 0 };

          const mountedDuration = scene.durationInFrames + overlapOut;

          const colors = resolveSceneColors(
            mergedTheme,
            scene.backgroundTheme,
            scene.customBackground
          );

          const context: SceneRenderContext = {
            theme: mergedTheme,
            slots: resolvedSlots,
            sceneDurationInFrames: scene.durationInFrames,
            sceneStartFrame: scene.startFrame,
            beatFrames: blueprint.meta.beatFrames,
            backgroundColor: colors.backgroundColor,
            foregroundColor: colors.foregroundColor,
            isDarkSurface: colors.isDarkSurface,
            hiddenLayerIds: customProps?.sceneOverrides?.[scene.id]?.hiddenLayerIds,
          };

          return (
            <Sequence
              key={scene.id}
              name={`${scene.id} (${scene.module})`}
              from={scene.startFrame}
              durationInFrames={mountedDuration}
            >
              <TransitionWrapper
                durationInFrames={mountedDuration}
                transitionIn={transitionIn}
                transitionOut={effectiveTransitionOut}
              >
                <CameraRig
                  camera={scene.camera}
                  durationInFrames={scene.durationInFrames}
                  sceneStartFrame={scene.startFrame}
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
