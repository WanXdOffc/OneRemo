/**
 * Official `@oneremo/primitives` runtime module exposed inside the sandboxed
 * `require()` shim for Admin AI Code Forge (`CustomModuleRunner`).
 */
import { CameraRig, computeEasedProgress } from "../effects/CameraRig";
import {
  buildStarburstPolygonPoints,
  PencilScribbleAction,
  PopFlowersCluster,
  PostmarkStamp,
  StarburstBadge,
  SwirlingPaperScraps,
} from "../effects/DoodleProps";
import {
  DEFAULT_CAMERA_STATE,
  DEFAULT_LAYER_STATE,
  evaluateCameraKeyframes,
  evaluateKeyframes,
  evaluateLayerKeyframes,
  resolveEasing,
} from "../effects/keyframeEngine";
import {
  ActiveWordsRenderer,
  AudioWaveform,
  AutoFitText,
  computeAutoFitFontSize,
  KineticText,
  loadCuratedFont,
  useCuratedFont,
} from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import {
  clampTransitionOverlap,
  computeBeatPhysics,
  EASING_EXPO_IN,
  EASING_EXPO_OUT,
  elasticSpring,
  SPRING_ELASTIC_CONFIG,
  SPRING_SMOOTH_CONFIG,
} from "../effects/physics";
import { ProceduralBackground } from "../effects/ProceduralBackground";
import { StickerCutout } from "../effects/StickerCutout";
import {
  posterizeFrame,
  StopMotionWrapper,
  usePosterizedFrame,
} from "../effects/StopMotionWrapper";
import { TransitionWrapper } from "../effects/TransitionWrapper";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import {
  computeWorldCameraVelocityBlur,
  DEFAULT_WORLD_CAMERA_STATE,
  evaluateWorldCamera,
  WorldCamera,
  WorldNode,
} from "../effects/WorldCamera";
import { JJ3DCameraRig, evaluateJJ3DCameraAtFrame } from "../effects/JJ3DCameraRig";
import { CloudTextFX, VolumetricSkyBackdrop } from "../effects/CloudTextFX";
import {
  CircularOrbitTextRing,
  EyeCensorBar,
  KawaiiFaceDoodleOverlay,
  LetterHolePhotoMask,
  PageCurlPhotoCard,
  PerCharWordMorph,
  PersistentPlayerBadgeOverlay,
  PrismaticRainbowVignette,
} from "../effects/Batch01Primitives";
import {
  CollageTextRenderer,
  ComicBubbleText,
  RansomTapeText,
  RubberStampText,
  StickerOutlineText,
  UnderlineScribbleText,
} from "../typography/CollageTextStyles";

export const ONEREMO_PRIMITIVES = {
  // 3D World Camera & Keyframe Engine
  WorldCamera,
  WorldNode,
  evaluateWorldCamera,
  computeWorldCameraVelocityBlur,
  DEFAULT_WORLD_CAMERA_STATE,
  evaluateKeyframes,
  evaluateLayerKeyframes,
  evaluateCameraKeyframes,
  resolveEasing,
  DEFAULT_CAMERA_STATE,
  DEFAULT_LAYER_STATE,

  // Typography & Audio
  AutoFitText,
  computeAutoFitFontSize,
  KineticText,
  ActiveWordsRenderer,
  AudioWaveform,
  loadCuratedFont,
  useCuratedFont,

  // Media, Collage & Visual Primitives
  TreatedPhoto,
  MotionTile,
  StickerCutout,
  ProceduralBackground,
  StopMotionWrapper,
  posterizeFrame,
  usePosterizedFrame,
  CameraRig,
  computeEasedProgress,
  TransitionWrapper,

  // Physics
  computeBeatPhysics,
  elasticSpring,
  clampTransitionOverlap,
  EASING_EXPO_IN,
  EASING_EXPO_OUT,
  SPRING_ELASTIC_CONFIG,
  SPRING_SMOOTH_CONFIG,

  // Doodle & Collage Typography helpers
  StarburstBadge,
  PostmarkStamp,
  SwirlingPaperScraps,
  PopFlowersCluster,
  PencilScribbleAction,
  buildStarburstPolygonPoints,
  CollageTextRenderer,
  ComicBubbleText,
  RansomTapeText,
  RubberStampText,
  StickerOutlineText,
  UnderlineScribbleText,

  // Batch 01 Primitives (3D JJ Rig, Volumetric Cloud Text, Social & Collage FX)
  JJ3DCameraRig,
  evaluateJJ3DCameraAtFrame,
  CloudTextFX,
  VolumetricSkyBackdrop,
  PrismaticRainbowVignette,
  PerCharWordMorph,
  CircularOrbitTextRing,
  LetterHolePhotoMask,
  PageCurlPhotoCard,
  PersistentPlayerBadgeOverlay,
  KawaiiFaceDoodleOverlay,
  EyeCensorBar,
} as const;

export type OneRemoPrimitivesModule = typeof ONEREMO_PRIMITIVES;
