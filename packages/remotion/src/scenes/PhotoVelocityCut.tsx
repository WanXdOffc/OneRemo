import React, { useId } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useCuratedFont } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { ScenePhotoVelocityCut } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface PhotoVelocityCutProps {
  props: ScenePhotoVelocityCut["props"];
  context: SceneRenderContext;
}

const CROSS_TRANSITION_FRAMES = 12;
const EASING_AM_SNAP = Easing.bezier(0.05, 0.98, 0.15, 1);
const EASING_STEEP_S = Easing.bezier(0.85, 0, 0.15, 1);

interface PoseState {
  scale: number;
  panX: number;
  panY: number;
  rotateDeg: number;
  flipX: number;
  dt: number;
  beatIdx: number;
  beatProgress: number;
}

function evaluateAlightMotionPose(
  localFrame: number,
  fps: number,
  sceneStartFrame: number,
  dropStart: number,
  outroStart: number,
  jjStyle: "capcut_sway" | "timur_flip" | "classic",
  flipBeatStep: number,
  sortedCuts: number[],
  beatFrames?: number[]
): PoseState {
  const globalFrame = sceneStartFrame + localFrame;
  const isBuildUp = localFrame < dropStart;
  const isOutro = localFrame >= outroStart;

  // Phase 1: Calm Intro / Build-up (STRICTLY ZERO JJ/SHAKE before dropStart!)
  if (isBuildUp) {
    const preDropStart = Math.max(0, dropStart - 72);
    const scale =
      localFrame < preDropStart
        ? interpolate(localFrame, [0, Math.max(1, preDropStart)], [1.0, 1.045], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        : interpolate(localFrame, [preDropStart, Math.max(preDropStart + 1, dropStart)], [1.045, 1.11], {
            easing: EASING_EXPO_OUT,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });

    return {
      scale,
      panX: 0,
      panY: 0,
      rotateDeg: 0,
      flipX: 1,
      dt: 999,
      beatIdx: -1,
      beatProgress: 1,
    };
  }

  // Phase 3: Outro
  if (isOutro) {
    return {
      scale: 1.03,
      panX: 0,
      panY: 0,
      rotateDeg: 0,
      flipX: 1,
      dt: 999,
      beatIdx: -1,
      beatProgress: 1,
    };
  }

  // Phase 2: Active Alight Motion 4-Step JJ Choreography
  const activeBeats =
    beatFrames && beatFrames.length > 0
      ? beatFrames.filter((bf) => bf >= sceneStartFrame + dropStart)
      : sortedCuts.map((c) => sceneStartFrame + c);

  // If no beat matches inside this drop range, fall back to a steady 128 BPM grid from scene drop start
  const effectiveBeats =
    activeBeats.length > 0
      ? activeBeats
      : Array.from({ length: 24 }, (_, i) => sceneStartFrame + dropStart + i * 28);

  let lastBeat = effectiveBeats[0] ?? sceneStartFrame + dropStart;
  let nextBeat = effectiveBeats[1] ?? lastBeat + 30;
  let beatIdx = 0;

  for (let i = 0; i < effectiveBeats.length; i++) {
    if (globalFrame >= effectiveBeats[i]) {
      lastBeat = effectiveBeats[i];
      nextBeat = effectiveBeats[i + 1] ?? lastBeat + 30;
      beatIdx = i;
    } else {
      break;
    }
  }

  const dt = Math.max(0, globalFrame - lastBeat);
  const beatLen = Math.max(14, nextBeat - lastBeat);
  const p = Math.min(1, dt / beatLen);
  const t = globalFrame / Math.max(1, fps);

  // Alight Motion "Swing + Oscillate" low-frequency living float layered underneath
  const microX = Math.sin(t * 2.35) * 7.5 + Math.cos(t * 1.15) * 3.0;
  const microY = Math.cos(t * 1.95) * 6.5;
  const microRot = Math.sin(t * 1.65) * 0.85;

  let scale = 1.03;
  let panX = 0;
  let panY = 0;
  let rotateDeg = 0;
  let flipX = 1;

  const step = beatIdx % 4;

  if (step === 0) {
    // BEAT 0 — Heavy Slam Zoom-In:
    // 0..3f: sharp slam 1.0 -> 1.24 (Alight Motion steep snap), 3..19f: overshoot rebound -> 1.03
    if (dt <= 3) {
      const u = EASING_AM_SNAP(dt / 3);
      scale = 1.0 + 0.24 * u;
    } else {
      const r = Math.min(1, (dt - 3) / 16);
      const decay = Math.exp(-(dt - 3) / 6.2);
      const overshoot = Math.cos(r * Math.PI * 1.35) * 0.035 * (1 - r);
      scale = 1.03 + 0.21 * decay - overshoot;
    }
    const tiltRelease = 1 - EASING_EXPO_OUT(Math.min(1, dt / 18));
    rotateDeg = 4.5 * tiltRelease;
    panY = 18 * tiltRelease;
  } else if (step === 1) {
    // BEAT 1 — Whip Left + Dip:
    // Fast whip translateX: -55px -> 0 (expoOut), scale bounce 1.16 -> 1.0, tilt -4deg -> 0
    const attack = dt < 2 ? dt / 2 : 1;
    const release = 1 - EASING_EXPO_OUT(Math.min(1, Math.max(0, dt - 1) / 17));
    panX = -55 * attack * release;
    panY = 24 * attack * release;
    scale = 1.01 + 0.15 * Math.exp(-dt / 5.4);
    rotateDeg = -4.0 * attack * release;
  } else if (step === 2) {
    // BEAT 2 — Elastic Zoom-Out Bounce (3x3 mirrored MotionTile prevents black edges!):
    // Quick pull 0.94 -> 1.18 -> 1.02 + vertical swing +45px -> 0
    if (dt <= 3) {
      const u = EASING_AM_SNAP(dt / 3);
      scale = 1.02 - 0.08 * u; // dips sharply to 0.94
    } else if (dt <= 8) {
      const u = EASING_EXPO_OUT((dt - 3) / 5);
      scale = 0.94 + 0.24 * u; // rebounds elastically up to 1.18
    } else {
      const u = EASING_EXPO_OUT(Math.min(1, (dt - 8) / 16));
      scale = 1.18 - 0.16 * u; // lands smoothly at 1.02
    }
    const yRelease = 1 - EASING_EXPO_OUT(Math.min(1, dt / 18));
    panY = 45 * yRelease;
    panX = -14 * yRelease;
    rotateDeg = -2.4 * yRelease;
  } else {
    // BEAT 3 — Whip Right + Anticipation:
    // Tilt +5deg -> 0 + translateX +55px -> 0 + subtle anticipation before Beat 0
    const attack = dt < 2 ? dt / 2 : 1;
    const release = 1 - EASING_EXPO_OUT(Math.min(1, Math.max(0, dt - 1) / 17));
    panX = 55 * attack * release;
    rotateDeg = 5.0 * attack * release;
    // Anticipation pull in the final 4 frames before Beat 0
    const framesToNext = Math.max(0, nextBeat - globalFrame);
    const anticipation =
      framesToNext <= 4 ? (1 - framesToNext / 4) * -0.035 : 0;
    scale = 1.01 + 0.14 * Math.exp(-dt / 5.2) + anticipation;
    panY = -14 * attack * release;
  }

  // Optional Timur rhythmic horizontal mirror flip layered cleanly
  if (jjStyle === "timur_flip" && flipBeatStep > 0) {
    const flipCycle = Math.floor(beatIdx / flipBeatStep);
    flipX = flipCycle % 2 === 1 ? -1 : 1;
    rotateDeg *= 1.2;
  }

  return {
    scale,
    panX: panX + microX,
    panY: panY + microY,
    rotateDeg: rotateDeg + microRot,
    flipX,
    dt,
    beatIdx,
    beatProgress: p,
  };
}

export const PhotoVelocityCut: React.FC<PhotoVelocityCutProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const {
    theme,
    slots,
    backgroundColor,
    sceneStartFrame,
    sceneDurationInFrames,
    beatFrames,
  } = context;

  const rawId = useId();
  const blurFilterId = `jj-vel-blur-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const headingFont = useCuratedFont(theme.fontHeading);
  const bodyFont = useCuratedFont(theme.fontBody);

  const jjStyle = props.jjStyle ?? "capcut_sway";
  const dropStart = props.dropStartFrame ?? 0;
  const outroStart = props.outroStartFrame ?? sceneDurationInFrames + 9999;
  const outroBgColor = props.outroBgColor ?? "#050714";

  const isBuildUp = frame < dropStart;
  const isOutro = frame >= outroStart;
  const isBeatDrop = !isBuildUp && !isOutro;

  // ---------------------------------------------------------------------------
  // 1. Active Photo & Steep S-Curve Whip Transition Inside Multi-Photo Scenes
  // ---------------------------------------------------------------------------
  const sortedCuts = [...props.cutFrames].sort((a, b) => a - b);
  let cutIndex = 0;
  for (let i = 0; i < sortedCuts.length; i++) {
    if (frame >= sortedCuts[i]) {
      cutIndex = i;
    }
  }

  const currentCutFrame = sortedCuts[cutIndex] ?? 0;
  const framesSincePhotoCut = Math.max(0, frame - currentCutFrame);
  const isCrossTransitioning =
    cutIndex > 0 && framesSincePhotoCut < CROSS_TRANSITION_FRAMES;

  const currentSlotKey = props.photoSlots[cutIndex % props.photoSlots.length];
  const prevSlotKey =
    cutIndex > 0
      ? props.photoSlots[(cutIndex - 1) % props.photoSlots.length]
      : undefined;

  const currentPhotoSrc = slots.photos[currentSlotKey];
  const prevPhotoSrc = prevSlotKey ? slots.photos[prevSlotKey] : undefined;

  const crossProgress = isCrossTransitioning
    ? framesSincePhotoCut / CROSS_TRANSITION_FRAMES
    : 1;
  const crossEased = EASING_STEEP_S(crossProgress);
  const crossBlur = isCrossTransitioning
    ? Math.sin(crossProgress * Math.PI) * 16
    : 0;

  // ---------------------------------------------------------------------------
  // 2. Evaluate Alight Motion Pose (t vs t-1) for Exact Instantaneous Velocity
  // ---------------------------------------------------------------------------
  const pose = evaluateAlightMotionPose(
    frame,
    fps,
    sceneStartFrame,
    dropStart,
    outroStart,
    jjStyle,
    props.flipBeatStep ?? 0,
    sortedCuts,
    beatFrames
  );

  const prevPose = evaluateAlightMotionPose(
    Math.max(0, frame - 1),
    fps,
    sceneStartFrame,
    dropStart,
    outroStart,
    jjStyle,
    props.flipBeatStep ?? 0,
    sortedCuts,
    beatFrames
  );

  const velX = Math.abs(pose.panX - prevPose.panX);
  const velY = Math.abs(pose.panY - prevPose.panY);
  const velScale = Math.abs(pose.scale - prevPose.scale) * 280;

  // Velocity-proportional directional/radial SVG blur (peaks frames 0..4, 0px when settled!)
  const dynamicBlurX =
    isBeatDrop && props.directionalBlur !== false
      ? Math.min(18, velX * 0.45 + velScale * 0.34)
      : 0;
  const dynamicBlurY =
    isBeatDrop && props.directionalBlur !== false
      ? Math.min(18, velY * 0.45 + velScale * 0.34)
      : 0;

  // Exposure / Gamma Flash + Contrast punch (ONLY 0..6 frames after beat)
  const inFlashWindow = isBeatDrop && props.flashOnCut !== false && pose.dt <= 7;
  const brightness = inFlashWindow
    ? 1 + 0.55 * Math.exp(-pose.dt / 2.2)
    : 1.0;
  const contrast = inFlashWindow
    ? 1 + 0.16 * Math.exp(-pose.dt / 2.8)
    : 1.0;

  // Subtle RGB Chromatic Aberration (3–8px ONLY on first 4 frames of strong beat or cut)
  let rgbShiftPx = 0;
  if (isBeatDrop && pose.dt <= 4) {
    const beatStrength = pose.beatIdx % 4 === 0 || pose.beatIdx % 4 === 2 ? 7.5 : 4.5;
    rgbShiftPx = beatStrength * (1 - pose.dt / 4.5);
  }
  if (isCrossTransitioning && framesSincePhotoCut <= 5) {
    rgbShiftPx = Math.max(rgbShiftPx, 8.0 * (1 - framesSincePhotoCut / 5.5));
  }

  // CapCut "Echo Zoom" subtle ghost pulse on Beat 0 slams
  let echoGhostOpacity = 0;
  let echoGhostScale = 1.0;
  if (isBeatDrop && pose.beatIdx % 4 === 0 && pose.dt <= 14) {
    const ghostP = EASING_EXPO_OUT(pose.dt / 14);
    echoGhostScale = 1.04 + ghostP * 0.26;
    echoGhostOpacity = (1 - ghostP) * 0.28;
  }

  // Soft white flash right on beat drop entrance (only on dropStart > 0 or timur cut)
  let dropFlashOpacity = 0;
  if (isBeatDrop && dropStart > 0 && frame - dropStart < 7) {
    dropFlashOpacity = (1 - (frame - dropStart) / 7) * 0.6;
  } else if (isCrossTransitioning && framesSincePhotoCut < 6) {
    dropFlashOpacity = (1 - framesSincePhotoCut / 6) * 0.45;
  }

  // ---------------------------------------------------------------------------
  // 3. Intro / Outro Flashes
  // ---------------------------------------------------------------------------
  const introFlashOpacity =
    props.introFlash && frame < 20
      ? interpolate(frame, [0, 20], [0.9, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  let outroFlashOpacity = 0;
  let mediaVisible = true;
  let outroTintOpacity = 0;
  const isWhiteOutro = outroBgColor.toUpperCase() === "#FFFFFF";

  if (isOutro) {
    const dtOutro = frame - outroStart;
    if (isWhiteOutro) {
      outroFlashOpacity = interpolate(dtOutro, [0, 14], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    } else if (dtOutro < 12) {
      outroTintOpacity = interpolate(dtOutro, [0, 12], [0, 0.55], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    } else if (dtOutro < 20) {
      outroTintOpacity = 0.55;
      outroFlashOpacity = interpolate(dtOutro, [12, 20], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    } else {
      mediaVisible = false;
      const fadeDur = Math.max(24, sceneDurationInFrames - outroStart - 24);
      outroFlashOpacity = interpolate(dtOutro, [20, 20 + fadeDur], [1, 0], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Watermark & Optional Captions
  // ---------------------------------------------------------------------------
  const watermarkKey = props.watermarkSlot ?? props.centerStickerAssetSlot;
  const watermarkSrc = watermarkKey ? slots.assets[watermarkKey] : undefined;

  const primaryCaption = props.overlayCaptionSlot
    ? slots.texts[props.overlayCaptionSlot]
    : undefined;
  const secondaryCaption = props.secondaryCaptionSlot
    ? slots.texts[props.secondaryCaptionSlot]
    : undefined;

  const captionFadeStart =
    props.captionHideAtFrame ?? (dropStart > 0 ? dropStart : undefined);
  const captionOpacity =
    captionFadeStart !== undefined
      ? interpolate(frame, [captionFadeStart, captionFadeStart + 10], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const watermarkScale = isBeatDrop
    ? 1 + Math.max(0, pose.scale - 1.03) * 0.45
    : 1 + Math.sin((frame / Math.max(1, fps)) * 2.0) * 0.012;

  const totalBlurX = dynamicBlurX + crossBlur;
  const totalBlurY = dynamicBlurY + crossBlur * 0.35;
  const hasSvgBlur = totalBlurX > 0.5 || totalBlurY > 0.5;

  const filterParts: string[] = [];
  if (hasSvgBlur) {
    filterParts.push(`url(#${blurFilterId})`);
  }
  if (brightness > 1.005) {
    filterParts.push(`brightness(${brightness.toFixed(3)})`);
  }
  if (contrast > 1.005) {
    filterParts.push(`contrast(${contrast.toFixed(3)})`);
  }
  const combinedFilter = filterParts.length > 0 ? filterParts.join(" ") : undefined;

  const jjTransform = `translate3d(${pose.panX.toFixed(2)}px, ${pose.panY.toFixed(2)}px, 0) scaleX(${(pose.scale * pose.flipX).toFixed(4)}) scaleY(${pose.scale.toFixed(4)}) rotate(${pose.rotateDeg.toFixed(3)}deg)`;

  const renderPhotoFill = (src?: string) =>
    src ? (
      <Img
        src={src}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    ) : (
      <AbsoluteFill
        style={{
          background: `linear-gradient(150deg, ${theme.darkBackground}, ${theme.secondaryAccent})`,
        }}
      />
    );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: mediaVisible ? backgroundColor : outroBgColor,
        overflow: "hidden",
      }}
    >
      {hasSvgBlur && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            <filter id={blurFilterId} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${totalBlurX.toFixed(2)} ${totalBlurY.toFixed(2)}`}
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* Main Media wrapped in 3x3 Mirrored <MotionTile> */}
      {mediaVisible && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          {isCrossTransitioning && prevPhotoSrc ? (
            <>
              <AbsoluteFill
                style={{
                  opacity: 1 - crossEased,
                  transform: `translate3d(${(-64 * crossEased).toFixed(1)}px, 0, 0) scale(${(1 + 0.22 * crossEased).toFixed(4)}) rotate(${(-4 * crossEased).toFixed(2)}deg)`,
                  willChange: "transform, opacity",
                }}
              >
                <MotionTile transform={jjTransform} filter={combinedFilter}>
                  {renderPhotoFill(prevPhotoSrc)}
                </MotionTile>
              </AbsoluteFill>
              <AbsoluteFill
                style={{
                  opacity: crossEased,
                  transform: `translate3d(${(64 * (1 - crossEased)).toFixed(1)}px, 0, 0) scale(${(1.18 - 0.18 * crossEased).toFixed(4)}) rotate(${(4 * (1 - crossEased)).toFixed(2)}deg)`,
                  willChange: "transform, opacity",
                }}
              >
                <MotionTile transform={jjTransform} filter={combinedFilter}>
                  {renderPhotoFill(currentPhotoSrc)}
                </MotionTile>
              </AbsoluteFill>
            </>
          ) : (
            <MotionTile transform={jjTransform} filter={combinedFilter}>
              {renderPhotoFill(currentPhotoSrc)}
            </MotionTile>
          )}

          {/* Subtle RGB Chromatic Aberration Split (ONLY frames 0..4 on beat impact or cut) */}
          {rgbShiftPx > 0.6 && currentPhotoSrc && (
            <>
              <AbsoluteFill
                style={{
                  opacity: Math.min(0.28, rgbShiftPx * 0.036),
                  mixBlendMode: "screen",
                  filter: "saturate(1.6) hue-rotate(-25deg)",
                  transform: `translate3d(${(pose.panX + rgbShiftPx).toFixed(1)}px, ${pose.panY.toFixed(1)}px, 0) scaleX(${(pose.scale * pose.flipX).toFixed(4)}) scaleY(${pose.scale.toFixed(4)}) rotate(${pose.rotateDeg.toFixed(3)}deg)`,
                  pointerEvents: "none",
                  willChange: "transform, opacity",
                }}
              >
                {renderPhotoFill(currentPhotoSrc)}
              </AbsoluteFill>
              <AbsoluteFill
                style={{
                  opacity: Math.min(0.24, rgbShiftPx * 0.032),
                  mixBlendMode: "screen",
                  filter: "saturate(1.6) hue-rotate(155deg)",
                  transform: `translate3d(${(pose.panX - rgbShiftPx).toFixed(1)}px, ${pose.panY.toFixed(1)}px, 0) scaleX(${(pose.scale * pose.flipX).toFixed(4)}) scaleY(${pose.scale.toFixed(4)}) rotate(${pose.rotateDeg.toFixed(3)}deg)`,
                  pointerEvents: "none",
                  willChange: "transform, opacity",
                }}
              >
                {renderPhotoFill(currentPhotoSrc)}
              </AbsoluteFill>
            </>
          )}

          {/* Echo Zoom Translucent Ghost Layer on Beat 0 Heavy Slams */}
          {echoGhostOpacity > 0.01 && (
            <AbsoluteFill
              style={{
                opacity: echoGhostOpacity,
                transform: `translate3d(${pose.panX.toFixed(1)}px, ${pose.panY.toFixed(1)}px, 0) scale(${echoGhostScale.toFixed(4)})`,
                pointerEvents: "none",
                willChange: "transform, opacity",
              }}
            >
              {renderPhotoFill(currentPhotoSrc)}
            </AbsoluteFill>
          )}
        </AbsoluteFill>
      )}

      {/* Cool-Blue Outro Pre-Darken Tint */}
      {mediaVisible && outroTintOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0A102B",
            opacity: outroTintOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Subtle Vignette */}
      {mediaVisible && jjStyle !== "timur_flip" && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at center, transparent 50%, rgba(0,0,0,0.38) 100%)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Centered Watermark (Optional) */}
      {mediaVisible && watermarkSrc && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            zIndex: 8,
          }}
        >
          <Img
            src={watermarkSrc}
            style={{
              width: 440,
              height: 140,
              objectFit: "contain",
              transform: `translate3d(0, 0, 0) scale(${watermarkScale.toFixed(4)})`,
              filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.75))",
              willChange: "transform",
            }}
          />
        </div>
      )}

      {/* Optional Captions (strictly hidden if no text slot provided!) */}
      {mediaVisible &&
        primaryCaption &&
        captionOpacity > 0.01 &&
        props.captionStyle === "tiktok_bars" && (
          <div
            style={{
              position: "absolute",
              top: 1210,
              left: 0,
              right: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 22,
              opacity: captionOpacity,
              zIndex: 15,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                width: "100%",
                padding: "16px 40px",
                backgroundColor: "rgba(0, 0, 0, 0.78)",
                textAlign: "center",
                fontFamily: bodyFont,
                fontSize: 42,
                fontWeight: 700,
                color: "#FFFFFF",
                letterSpacing: "-0.01em",
              }}
            >
              {primaryCaption}
            </div>
            {secondaryCaption && (
              <div
                style={{
                  width: "100%",
                  padding: "16px 40px",
                  backgroundColor: "rgba(0, 0, 0, 0.78)",
                  textAlign: "center",
                  fontFamily: bodyFont,
                  fontSize: 42,
                  fontWeight: 700,
                  color: "#FFFFFF",
                  letterSpacing: "-0.01em",
                }}
              >
                {secondaryCaption}
              </div>
            )}
          </div>
        )}

      {mediaVisible &&
        props.captionStyle === "tiktok_pills" &&
        props.stickerLines &&
        props.stickerLines.length > 0 &&
        captionOpacity > 0.01 && (
          <div
            style={{
              position: "absolute",
              bottom: 210,
              left: 36,
              right: 36,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
              opacity: captionOpacity,
              zIndex: 15,
              pointerEvents: "none",
            }}
          >
            {props.stickerLines.map((line, lineIdx) => (
              <div
                key={lineIdx}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                {line.map((seg, segIdx) => {
                  const bg =
                    seg.variant === "yellow"
                      ? "#FFE600"
                      : seg.variant === "black"
                        ? "#0C0D10"
                        : "#FFFFFF";
                  const color =
                    seg.variant === "black" ? "#FFFFFF" : "#0C0D10";
                  return (
                    <span
                      key={segIdx}
                      style={{
                        backgroundColor: bg,
                        color,
                        fontFamily: headingFont,
                        fontSize: lineIdx >= 3 ? 42 : 48,
                        fontWeight: 900,
                        padding: "6px 18px",
                        borderRadius: 14,
                        letterSpacing: "-0.02em",
                        boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
                        lineHeight: 1.15,
                      }}
                    >
                      {seg.text}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        )}

      {mediaVisible &&
        primaryCaption &&
        captionOpacity > 0.01 &&
        props.captionStyle === "badge" && (
          <div
            style={{
              position: "absolute",
              bottom: 220,
              left: 64,
              right: 64,
              display: "flex",
              justifyContent: "center",
              opacity: captionOpacity,
              zIndex: 15,
            }}
          >
            <div
              style={{
                padding: "18px 40px",
                borderRadius: 24,
                backgroundColor: "rgba(10,10,14,0.78)",
                border: `2px solid ${theme.accentColor}`,
                color: "#FFFFFF",
                fontFamily: headingFont,
                fontSize: 54,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                textTransform: "uppercase",
              }}
            >
              {primaryCaption}
            </div>
          </div>
        )}

      {/* Intro Flash / Drop Flash / Outro Flash */}
      {(introFlashOpacity > 0.005 ||
        dropFlashOpacity > 0.005 ||
        outroFlashOpacity > 0.005) && (
        <AbsoluteFill
          style={{
            backgroundColor: "#FFFFFF",
            opacity: Math.min(
              1,
              Math.max(introFlashOpacity, dropFlashOpacity, outroFlashOpacity)
            ),
            pointerEvents: "none",
            zIndex: 25,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
