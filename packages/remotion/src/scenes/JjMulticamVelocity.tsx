import React, { useId } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import { computeBeatPhysics, EASING_EXPO_OUT } from "../effects/physics";
import type { SceneJjMulticamVelocity } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

const EASING_ALIGHT_ATTACK = Easing.bezier(0.05, 0.98, 0.15, 1);

interface Pose {
  x: number;
  y: number;
  scale: number;
  rot: number;
}

function evaluateChoreographyPose(
  globalFrame: number,
  fps: number,
  choreography: SceneJjMulticamVelocity["props"]["choreography"],
  beatFrames?: number[]
): { pose: Pose; dt: number; beatIndex: number; impact: number } {
  const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
  const dt = beat.dt;
  const impact = dt <= 28 ? Math.exp(-dt / 4.2) : 0;
  const t = globalFrame / Math.max(1, fps);

  // Continuous low-frequency Alight Motion idle swing so frames never feel stiff between beats
  const idleX = Math.sin(t * 2.15) * 9;
  const idleY = Math.cos(t * 1.75) * 8;
  const idleRot = Math.sin(t * 1.45) * 1.1;

  const attack3 =
    dt <= 3
      ? interpolate(dt, [0, 3], [0, 1], {
          easing: EASING_ALIGHT_ATTACK,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const rebound16 =
    dt > 3
      ? interpolate(dt, [3, 19], [1, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : attack3;

  const dir = beat.beatIndex % 2 === 0 ? 1 : -1;

  switch (choreography) {
    case "alight_4step": {
      const step = beat.beatIndex % 4;
      if (step === 0) {
        // Beat 0: Heavy Slam Zoom-In (1.0 -> 1.24 in 3f + overshoot rebound to 1.03)
        const scale =
          dt <= 3
            ? interpolate(attack3, [0, 1], [1.0, 1.24])
            : interpolate(rebound16, [0, 1], [1.03, 1.24]);
        return {
          pose: {
            x: idleX + Math.sin(dt * 0.45) * 14 * impact,
            y: idleY - 18 * impact,
            scale,
            rot: idleRot + 4.5 * rebound16,
          },
          dt,
          beatIndex: beat.beatIndex,
          impact,
        };
      }
      if (step === 1) {
        // Beat 1: Whip Left + Dip
        return {
          pose: {
            x: idleX - 56 * rebound16,
            y: idleY + 14 * impact,
            scale: 1.0 + 0.16 * rebound16,
            rot: idleRot - 4.2 * rebound16,
          },
          dt,
          beatIndex: beat.beatIndex,
          impact,
        };
      }
      if (step === 2) {
        // Beat 2: Elastic Zoom-Out Bounce (safe via 3x3 MotionTile!)
        const scale =
          dt <= 3
            ? interpolate(attack3, [0, 1], [0.94, 1.18])
            : interpolate(rebound16, [0, 1], [1.02, 1.18]);
        return {
          pose: {
            x: idleX + Math.sin(dt * 0.5) * 18 * impact,
            y: idleY + 44 * rebound16,
            scale,
            rot: idleRot + 3.2 * Math.cos(dt * 0.45) * impact,
          },
          dt,
          beatIndex: beat.beatIndex,
          impact,
        };
      }
      // Beat 3: Whip Right + Anticipation
      return {
        pose: {
          x: idleX + 56 * rebound16,
          y: idleY - 12 * impact,
          scale: 1.02 + 0.14 * rebound16,
          rot: idleRot + 5.0 * rebound16,
        },
        dt,
        beatIndex: beat.beatIndex,
        impact,
      };
    }

    case "whip_bounce": {
      return {
        pose: {
          x: idleX + 68 * dir * rebound16,
          y: idleY + Math.sin(dt * 0.55) * 26 * impact,
          scale: 1.02 + 0.18 * rebound16,
          rot: idleRot + 5.4 * dir * rebound16,
        },
        dt,
        beatIndex: beat.beatIndex,
        impact,
      };
    }

    case "pendulum_swing": {
      const swing = Math.sin(dt * 0.42) * impact;
      return {
        pose: {
          x: idleX + swing * 52 * dir,
          y: idleY + Math.abs(swing) * 24,
          scale: 1.04 + 0.14 * impact,
          rot: idleRot + Math.cos(dt * 0.42) * 6.2 * impact * dir,
        },
        dt,
        beatIndex: beat.beatIndex,
        impact,
      };
    }

    case "zoom_pump": {
      const scale =
        dt <= 3
          ? interpolate(attack3, [0, 1], [0.96, 1.26])
          : interpolate(rebound16, [0, 1], [1.02, 1.26]);
      return {
        pose: {
          x: idleX,
          y: idleY - 16 * impact,
          scale,
          rot: idleRot + 2.4 * dir * impact,
        },
        dt,
        beatIndex: beat.beatIndex,
        impact,
      };
    }
  }
}

export const JjMulticamVelocity: React.FC<{
  props: SceneJjMulticamVelocity["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const blurFilterId = `jj-mc-blur-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const globalFrame = context.sceneStartFrame + frame;
  const photos = props.photoSlots
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));
  const safePhotos = photos.length > 0 ? photos : [""];

  // Determine active photo index based on cutFrames
  const sortedCuts = [...props.cutFrames].sort((a, b) => a - b);
  let cutIdx = 0;
  for (let i = 0; i < sortedCuts.length; i++) {
    if (frame >= sortedCuts[i]) cutIdx = i;
  }
  const activePhotoUrl = safePhotos[cutIdx % safePhotos.length];
  const cutDt = Math.max(0, frame - (sortedCuts[cutIdx] ?? 0));

  // Evaluate exact pose at t and t-1 to compute instantaneous velocity for directional blur
  const cur = evaluateChoreographyPose(
    globalFrame,
    fps,
    props.choreography,
    context.beatFrames
  );
  const prev = evaluateChoreographyPose(
    Math.max(0, globalFrame - 1),
    fps,
    props.choreography,
    context.beatFrames
  );

  const velX = Math.abs(cur.pose.x - prev.pose.x);
  const velY = Math.abs(cur.pose.y - prev.pose.y);
  const velScale = Math.abs(cur.pose.scale - prev.pose.scale) * 140;

  // Peak-velocity effects STRICTLY within 0–5 frames post-beat or post-cut
  const inBeatPeakWindow = cur.dt <= 5;
  const inCutPeakWindow = cutDt <= 5;
  const peakFactor = inBeatPeakWindow
    ? Math.exp(-cur.dt / 2.2)
    : inCutPeakWindow
      ? Math.exp(-cutDt / 2.2)
      : 0;

  const blurX =
    props.blurIntensity > 0 && (inBeatPeakWindow || inCutPeakWindow)
      ? Math.min(20, (velX * 0.42 + velScale * 0.35) * props.blurIntensity)
      : 0;
  const blurY =
    props.blurIntensity > 0 && (inBeatPeakWindow || inCutPeakWindow)
      ? Math.min(20, (velY * 0.42 + velScale * 0.35) * props.blurIntensity)
      : 0;
  const hasBlur = blurX > 0.4 || blurY > 0.4;

  const brightness = 1 + props.flashIntensity * 0.58 * peakFactor;
  const contrast = 1 + props.flashIntensity * 0.16 * peakFactor;
  const rgbShiftPx =
    props.rgbSplitOnBeat && peakFactor > 0.08
      ? Math.min(9, peakFactor * 8.5)
      : 0;

  const transformStr = `translate3d(${cur.pose.x.toFixed(1)}px, ${cur.pose.y.toFixed(1)}px, 0) scale(${cur.pose.scale.toFixed(4)}) rotate(${cur.pose.rot.toFixed(2)}deg)`;
  const minSide = Math.min(width, height);

  return (
    <AbsoluteFill style={{ backgroundColor: "#06070B", overflow: "hidden" }}>
      {hasBlur && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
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

      {/* Main 3x3 Mirrored MotionTile Layer (Zero Black Edges) */}
      <AbsoluteFill
        style={{
          filter: `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)})`,
          willChange: "filter",
        }}
      >
        <MotionTile
          transform={transformStr}
          filter={hasBlur ? `url(#${blurFilterId})` : undefined}
        >
          {activePhotoUrl ? (
            <Img
              src={activePhotoUrl}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                background: `linear-gradient(135deg, ${context.theme.accentColor}, #0D0E14)`,
              }}
            />
          )}
        </MotionTile>
      </AbsoluteFill>

      {/* Peak-Velocity RGB Chromatic Aberration Split (0–5 frames post-beat) */}
      {rgbShiftPx > 0.5 && activePhotoUrl && (
        <>
          <AbsoluteFill
            style={{
              opacity: 0.34 * peakFactor,
              mixBlendMode: "screen",
              filter: "sepia(1) saturate(6) hue-rotate(-50deg)",
              transform: `translate3d(${(-rgbShiftPx).toFixed(1)}px, 0, 0)`,
              pointerEvents: "none",
            }}
          >
            <MotionTile transform={transformStr}>
              <Img
                src={activePhotoUrl}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </MotionTile>
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              opacity: 0.34 * peakFactor,
              mixBlendMode: "screen",
              filter: "sepia(1) saturate(6) hue-rotate(140deg)",
              transform: `translate3d(${rgbShiftPx.toFixed(1)}px, 0, 0)`,
              pointerEvents: "none",
            }}
          >
            <MotionTile transform={transformStr}>
              <Img
                src={activePhotoUrl}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </MotionTile>
          </AbsoluteFill>
        </>
      )}

      {/* Optional High-Contrast Kinetic Lyrics Overlay */}
      {props.words.length > 0 && (
        <div
          style={{
            position: "absolute",
            left: "7%",
            right: "7%",
            bottom: "12%",
            zIndex: 20,
          }}
        >
          <ActiveWordsRenderer
            words={props.words}
            font={context.theme.fontHeading}
            fontSize={Math.round(minSide * 0.068)}
            textColor="#FFFFFF"
            accentColor={context.theme.accentColor}
            highlightStyle="glow"
            textStyle="editorial_shadow"
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
