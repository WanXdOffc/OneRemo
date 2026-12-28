import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CameraConfig, EasingPreset, ShakePreset } from "../schema";
import {
  computeBeatPhysics,
  EASING_EXPO_OUT,
  SPRING_ELASTIC_CONFIG,
  SPRING_SMOOTH_CONFIG,
} from "./physics";

export interface CameraRigProps {
  camera: CameraConfig;
  durationInFrames: number;
  sceneStartFrame?: number;
  beatFrames?: number[];
  children: React.ReactNode;
}

export function computeEasedProgress(
  frame: number,
  durationInFrames: number,
  fps: number,
  easing: EasingPreset
): number {
  const safeDuration = Math.max(1, durationInFrames - 1);
  const clampedFrame = Math.max(0, Math.min(frame, safeDuration));

  switch (easing) {
    case "linear":
      return clampedFrame / safeDuration;
    case "easeOut":
      return interpolate(clampedFrame, [0, safeDuration], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    case "easeInOut":
      return interpolate(clampedFrame, [0, safeDuration], [0, 1], {
        easing: Easing.inOut(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    case "expoOut":
      return interpolate(clampedFrame, [0, safeDuration], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    case "springSnappy":
      return spring({
        frame: clampedFrame,
        fps,
        config: SPRING_ELASTIC_CONFIG,
      });
    case "springSmooth":
      return spring({
        frame: clampedFrame,
        fps,
        config: SPRING_SMOOTH_CONFIG,
      });
  }
}

interface ShakeOffset {
  x: number;
  y: number;
  rot: number;
  scaleBoost: number;
}

/**
 * Rule 1 & Rule 3 compliant camera shake computation:
 * - Zero Math.random() / random(frame) / stepped jitter
 * - Beat-driven exponential decay `impact = Math.exp(-dt / 4.5)`
 * - Smooth damped wave `Math.sin(dt * 0.45) * impact`
 */
function computeShake(
  globalFrame: number,
  fps: number,
  preset: ShakePreset,
  beatFrames?: number[]
): ShakeOffset {
  const t = globalFrame / Math.max(1, fps);

  switch (preset) {
    case "none":
      return { x: 0, y: 0, rot: 0, scaleBoost: 0 };

    case "subtle_handheld": {
      // Pure continuous harmonic camera breathing (zero random jitter)
      const x = Math.sin(t * 1.45) * 5.2 + Math.cos(t * 2.35 + 0.7) * 2.4;
      const y = Math.cos(t * 1.2 + 0.4) * 5.8 + Math.sin(t * 2.05) * 2.2;
      const rot = Math.sin(t * 0.95) * 0.42 + Math.cos(t * 1.65) * 0.18;
      return { x, y, rot, scaleBoost: 0.025 };
    }

    case "dreamy_float": {
      // Ethereal slow floating drift ideal for scrapbook / polaroid / poetic scenes
      const x = Math.sin(t * 0.72) * 11 + Math.cos(t * 1.15 + 0.8) * 4.5;
      const y = Math.cos(t * 0.62 + 0.4) * 12 + Math.sin(t * 0.95) * 4.0;
      const rot = Math.sin(t * 0.48) * 0.95;
      const breathe = (Math.sin(t * 0.85) * 0.5 + 0.5) * 0.025;
      return { x, y, rot, scaleBoost: 0.03 + breathe };
    }

    case "beat_punch": {
      const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
      const step = beat.beatIndex % 4;
      const dir = step === 1 ? -1 : step === 3 ? 1 : step === 0 ? 0.45 : -0.45;
      const microX = Math.sin(t * 2.1) * 4.5;
      const microY = Math.cos(t * 1.7) * 4.0;
      const x = beat.swing * 22 * dir + microX;
      const y = (step === 2 ? 20 : -14) * beat.impact + microY;
      const rot = beat.swing * 2.1 * dir + Math.sin(t * 1.5) * 0.4;
      const scaleBoost = (step === 0 ? 0.095 : 0.06) * beat.impact + 0.02;
      return { x, y, rot, scaleBoost };
    }

    case "alight_bounce": {
      // Alight Motion signature 4-step beat rebound: crisp attack + elastic rebound + alternating tilt
      const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
      const step = beat.beatIndex % 4;
      const dir = step % 2 === 0 ? 1 : -1;
      const rebound = Math.exp(-beat.dt / 5.2) * Math.cos(beat.dt * 0.42);
      const x =
        (step === 1 ? -34 : step === 3 ? 34 : 16 * dir) * beat.impact +
        Math.sin(t * 1.9) * 5;
      const y =
        (step === 2 ? 30 : -18) * rebound + Math.cos(t * 1.6) * 4.5;
      const rot = 3.6 * dir * rebound + Math.sin(t * 1.3) * 0.55;
      const scaleBoost =
        (step === 0 ? 0.13 : step === 2 ? -0.025 + 0.11 * beat.impact : 0.075) *
          beat.impact +
        0.03;
      return { x, y, rot, scaleBoost };
    }

    case "heavy_bass": {
      const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
      const step = beat.beatIndex % 4;
      const dir = step === 1 ? -1 : step === 3 ? 1 : step === 0 ? 0.55 : -0.55;
      const microX = Math.sin(t * 2.4) * 6.0;
      const microY = Math.cos(t * 1.9) * 5.5;
      const x = beat.swing * 34 * dir + microX;
      const y = (step === 2 ? 28 : -22) * beat.impact + microY;
      const rot = beat.swing * 3.2 * dir + Math.sin(t * 1.7) * 0.65;
      const scaleBoost = (step === 0 ? 0.14 : 0.09) * beat.impact + 0.035;
      return { x, y, rot, scaleBoost };
    }

    case "glitch_jitter": {
      // Smooth high-energy damped beat resonance (no random frame twitching)
      const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
      const dir = beat.beatIndex % 2 === 0 ? 1 : -1;
      const fastWave = Math.sin(beat.dt * 0.9) * beat.impact;
      const x = fastWave * 22 * dir;
      const y = Math.cos(beat.dt * 0.7) * beat.impact * 10;
      const rot = fastWave * 1.6 * dir;
      const scaleBoost = 0.055 * beat.impact + 0.03;
      return { x, y, rot, scaleBoost };
    }

    case "impact_micro": {
      // Crisp, tight micro-recoil right on beat that settles cleanly within ~8 frames
      const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
      const sharpDecay = beat.dt <= 12 ? Math.exp(-beat.dt / 2.4) : 0;
      const dir = beat.beatIndex % 2 === 0 ? 1 : -1;
      const x = Math.sin(beat.dt * 1.3) * 9 * sharpDecay * dir;
      const y = -10 * sharpDecay;
      const rot = 0.85 * sharpDecay * dir;
      const scaleBoost = 0.045 * sharpDecay + 0.015;
      return { x, y, rot, scaleBoost };
    }

    case "orbit_tilt": {
      // Continuous smooth orbital camera drift + gentle pendulum tilt
      const x = Math.sin(t * 0.9) * 18;
      const y = Math.cos(t * 0.9) * 14;
      const rot = Math.sin(t * 0.65) * 2.2;
      const scaleBoost = 0.055 + Math.sin(t * 0.9) * 0.015;
      return { x, y, rot, scaleBoost };
    }
  }
}

export const CameraRig: React.FC<CameraRigProps> = ({
  camera,
  durationInFrames,
  sceneStartFrame = 0,
  beatFrames,
  children,
}) => {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalFrame = sceneStartFrame + localFrame;

  const progress = computeEasedProgress(
    localFrame,
    durationInFrames,
    fps,
    camera.easing
  );

  const baseZoom = interpolate(progress, [0, 1], [camera.zoomFrom, camera.zoomTo]);
  const basePanX = interpolate(progress, [0, 1], [0, camera.panX]);
  const basePanY = interpolate(progress, [0, 1], [0, camera.panY]);
  const baseRotate = interpolate(progress, [0, 1], [0, camera.rotateDeg]);

  const shake = computeShake(
    globalFrame,
    fps,
    camera.shakePreset,
    beatFrames
  );

  const finalScale = Math.max(0.5, baseZoom + shake.scaleBoost);
  const finalX = basePanX + shake.x;
  const finalY = basePanY + shake.y;
  const finalRotate = baseRotate + shake.rot;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          transform: `translate3d(${finalX.toFixed(2)}px, ${finalY.toFixed(2)}px, 0) scale(${finalScale.toFixed(4)}) rotate(${finalRotate.toFixed(3)}deg)`,
          transformOrigin: "center center",
          willChange: "transform",
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
