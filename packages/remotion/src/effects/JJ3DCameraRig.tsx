import React, { useId } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { MotionTile } from "./MotionTile";
import { EASING_EXPO_OUT } from "./physics";

export type JJ3DChoreography =
  | "alight_4step"
  | "whip_bounce"
  | "pendulum_swing"
  | "zoom_pump";

export interface JJ3DCameraState {
  tx: number;
  ty: number;
  tz: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  scale: number;
  framesSinceBeat: number;
  beatIndex: number;
}

export interface JJ3DCameraRigProps {
  beatFrames?: number[];
  choreography?: JJ3DChoreography;
  perspectivePx?: number;
  panStrengthPx?: number;
  zPunchPx?: number;
  rotateYDeg?: number;
  rotateZDeg?: number;
  blurIntensity?: number;
  flashIntensity?: number;
  rgbSplitOnBeat?: boolean;
  useMotionTile?: boolean;
  children: React.ReactNode;
}

function getEffectiveBeats(
  beatFrames: number[] | undefined,
  fps: number,
  durationInFrames: number
): number[] {
  if (beatFrames && beatFrames.length > 0) {
    return [...beatFrames].sort((a, b) => a - b);
  }
  const step = Math.max(18, Math.round(fps * 0.48));
  const synthetic: number[] = [];
  for (let f = 0; f < durationInFrames; f += step) {
    synthetic.push(f);
  }
  return synthetic;
}

export function evaluateJJ3DCameraAtFrame(
  frame: number,
  fps: number,
  beats: number[],
  choreography: JJ3DChoreography,
  panStrengthPx: number,
  zPunchPx: number,
  rotateYDeg: number,
  rotateZDeg: number
): JJ3DCameraState {
  const safeFrame = Math.max(0, frame);
  let beatIndex = 0;
  let lastBeat = 0;
  for (let i = 0; i < beats.length; i++) {
    if (beats[i] <= safeFrame) {
      beatIndex = i;
      lastBeat = beats[i];
    } else {
      break;
    }
  }

  const framesSinceBeat = Math.max(0, safeFrame - lastBeat);
  const t = safeFrame / Math.max(1, fps);
  const beatT = framesSinceBeat / Math.max(1, fps);

  // Fast snap-out followed by damped elastic rebound (zero static frames)
  const impactDecay = Math.exp(-framesSinceBeat * 0.16);
  const reboundWave =
    Math.exp(-framesSinceBeat * 0.12) * Math.cos(framesSinceBeat * 0.42);
  const snapProgress = interpolate(framesSinceBeat, [0, 14], [1, 0], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const dirX = beatIndex % 2 === 0 ? 1 : -1;
  const dirY = beatIndex % 4 < 2 ? 1 : -1;
  const stepMod = beatIndex % 4;

  // Continuous living micro-drift so camera is never dead
  const driftX = Math.sin(t * 2.1) * 10;
  const driftY = Math.cos(t * 1.7) * 8;
  const driftRotZ = Math.sin(t * 1.3) * 0.9;

  let tx = driftX;
  let ty = driftY;
  let tz = 0;
  let rotateX = Math.sin(t * 1.5) * 1.6;
  let rotateY = 0;
  let rotateZ = driftRotZ;
  let scale = 1.04;

  switch (choreography) {
    case "alight_4step": {
      const stepVectors: [number, number, number][] = [
        [1, -0.35, 1],
        [-1, 0.35, -1],
        [0.72, 0.55, 0.8],
        [-0.72, -0.55, -0.8],
      ];
      const [vx, vy, vr] = stepVectors[stepMod];
      tx += vx * panStrengthPx * (0.28 + 0.72 * reboundWave);
      ty += vy * panStrengthPx * 0.55 * (0.25 + 0.75 * reboundWave);
      tz = zPunchPx * (0.22 + 0.78 * snapProgress) - 30 * Math.sin(beatT * 4);
      rotateY = vx * rotateYDeg * (0.3 + 0.7 * reboundWave);
      rotateZ += vr * rotateZDeg * impactDecay;
      rotateX += -vy * 7 * impactDecay;
      scale = 1.06 + 0.14 * snapProgress;
      break;
    }

    case "whip_bounce": {
      tx += dirX * panStrengthPx * 1.25 * reboundWave;
      ty += dirY * panStrengthPx * 0.32 * impactDecay;
      tz = zPunchPx * 0.9 * snapProgress;
      rotateY = -dirX * rotateYDeg * 1.15 * reboundWave;
      rotateZ += dirX * rotateZDeg * 1.1 * impactDecay;
      scale = 1.05 + 0.18 * snapProgress;
      break;
    }

    case "pendulum_swing": {
      const swing = Math.sin(t * 4.4) * 0.55 + dirX * 0.45 * reboundWave;
      tx += swing * panStrengthPx * 0.9;
      ty += Math.abs(swing) * -28 + impactDecay * 18;
      tz = zPunchPx * 0.75 * snapProgress + Math.cos(t * 2.2) * 30;
      rotateY = swing * rotateYDeg;
      rotateZ += swing * rotateZDeg * 1.15;
      scale = 1.08 + 0.12 * snapProgress;
      break;
    }

    case "zoom_pump": {
      tx += dirX * panStrengthPx * 0.38 * reboundWave;
      ty += -dirY * panStrengthPx * 0.22 * reboundWave;
      tz = zPunchPx * 1.35 * snapProgress - 40 * (1 - impactDecay);
      rotateY = dirX * rotateYDeg * 0.5 * impactDecay;
      rotateZ += dirX * rotateZDeg * 0.65 * impactDecay;
      scale = 1.04 + 0.22 * snapProgress;
      break;
    }
  }

  return {
    tx,
    ty,
    tz,
    rotateX,
    rotateY,
    rotateZ,
    scale,
    framesSinceBeat,
    beatIndex,
  };
}

/**
 * True 3D Jedag-Jedug Camera Rig with:
 * - Perspective 3D transform (`translate3d` + `rotateX/Y/Z` + elastic rebound)
 * - Mandatory `<MotionTile>` 3x3 mirrored wrap (0 black borders on extreme pans/zoom-outs)
 * - Velocity-mapped directional SVG `<feGaussianBlur stdDeviation="bx by" />`
 * - Peak-window (frames 0..5 post-beat ONLY) exposure flash & micro RGB chromatic split
 */
export const JJ3DCameraRig: React.FC<JJ3DCameraRigProps> = ({
  beatFrames,
  choreography = "alight_4step",
  perspectivePx = 1150,
  panStrengthPx = 110,
  zPunchPx = 140,
  rotateYDeg = 14,
  rotateZDeg = 8,
  blurIntensity = 0.7,
  flashIntensity = 0.55,
  rgbSplitOnBeat = true,
  useMotionTile = true,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const blurFilterId = `jj3d_blur_${uid}`;

  const beats = getEffectiveBeats(beatFrames, fps, durationInFrames);

  const cur = evaluateJJ3DCameraAtFrame(
    frame,
    fps,
    beats,
    choreography,
    panStrengthPx,
    zPunchPx,
    rotateYDeg,
    rotateZDeg
  );
  const prev = evaluateJJ3DCameraAtFrame(
    Math.max(0, frame - 1),
    fps,
    beats,
    choreography,
    panStrengthPx,
    zPunchPx,
    rotateYDeg,
    rotateZDeg
  );

  // Velocity-mapped directional motion blur
  const vx = Math.abs(cur.tx - prev.tx) + Math.abs(cur.rotateY - prev.rotateY) * 2.2;
  const vy = Math.abs(cur.ty - prev.ty) + Math.abs(cur.rotateX - prev.rotateX) * 2.0;
  const vz = Math.abs(cur.tz - prev.tz) * 0.12 + Math.abs(cur.scale - prev.scale) * 90;

  const clampedBlurScale = Math.max(0, Math.min(2, blurIntensity));
  const rawBlurX = Math.max(0, (vx * 0.24 + vz * 0.35 - 1.2) * clampedBlurScale);
  const rawBlurY = Math.max(0, (vy * 0.24 + vz * 0.35 - 1.2) * clampedBlurScale);
  const blurX = Math.min(18, rawBlurX);
  const blurY = Math.min(18, rawBlurY);
  const hasMotionBlur = blurX > 0.35 || blurY > 0.35;

  // Strictly peak-window (frames 0..5 post-beat ONLY) exposure flash & RGB chromatic split
  const peakWindow =
    cur.framesSinceBeat <= 5
      ? interpolate(cur.framesSinceBeat, [0, 5], [1, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const flashAlpha = Math.max(0, Math.min(0.85, peakWindow * flashIntensity * 0.72));
  const chromaOffsetPx = rgbSplitOnBeat ? peakWindow * 7.5 : 0;

  const transform3D = `translate3d(${cur.tx.toFixed(2)}px, ${cur.ty.toFixed(
    2
  )}px, ${cur.tz.toFixed(2)}px) rotateX(${cur.rotateX.toFixed(
    2
  )}deg) rotateY(${cur.rotateY.toFixed(2)}deg) rotateZ(${cur.rotateZ.toFixed(
    2
  )}deg) scale(${cur.scale.toFixed(4)})`;

  const innerContent = useMotionTile ? (
    <MotionTile>{children}</MotionTile>
  ) : (
    children
  );

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        perspective: `${Math.max(500, perspectivePx)}px`,
        perspectiveOrigin: "50% 50%",
      }}
    >
      {/* Hidden SVG directional velocity blur filter */}
      {hasMotionBlur && (
        <svg
          width="0"
          height="0"
          style={{ position: "absolute", pointerEvents: "none" }}
          aria-hidden="true"
        >
          <defs>
            <filter id={blurFilterId} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${blurX.toFixed(2)} ${blurY.toFixed(2)}`}
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* Main 3D Camera Plane */}
      <AbsoluteFill
        style={{
          transformStyle: "preserve-3d",
          transform: transform3D,
          transformOrigin: "50% 50%",
          filter: hasMotionBlur ? `url(#${blurFilterId})` : undefined,
          willChange: "transform",
        }}
      >
        {innerContent}
      </AbsoluteFill>

      {/* Peak-beat micro RGB chromatic split (0..5 frames post-beat ONLY) */}
      {chromaOffsetPx > 0.4 && (
        <>
          <AbsoluteFill
            style={{
              pointerEvents: "none",
              transform: `translate3d(${chromaOffsetPx.toFixed(2)}px, 0px, 0px) scale(${(
                cur.scale + 0.008
              ).toFixed(4)})`,
              mixBlendMode: "screen",
              opacity: peakWindow * 0.34,
              background:
                "linear-gradient(90deg, rgba(255,40,90,0.42) 0%, rgba(255,40,90,0) 24%, rgba(0,235,255,0) 76%, rgba(0,235,255,0.42) 100%)",
            }}
          />
          <AbsoluteFill
            style={{
              pointerEvents: "none",
              boxShadow: `inset ${chromaOffsetPx.toFixed(
                1
              )}px 0 18px rgba(255, 36, 96, ${(peakWindow * 0.42).toFixed(
                3
              )}), inset -${chromaOffsetPx.toFixed(
                1
              )}px 0 18px rgba(34, 211, 238, ${(peakWindow * 0.42).toFixed(3)})`,
            }}
          />
        </>
      )}

      {/* Peak-beat exposure flash (0..5 frames post-beat ONLY) */}
      {flashAlpha > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            background:
              "radial-gradient(circle at 50% 45%, rgba(255,255,255,0.95) 0%, rgba(248,250,255,0.65) 60%, rgba(220,235,255,0.35) 100%)",
            opacity: flashAlpha,
            mixBlendMode: "screen",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
