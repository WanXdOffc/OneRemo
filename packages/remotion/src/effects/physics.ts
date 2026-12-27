import { Easing, spring } from "remotion";

/**
 * Shared Motion Physics Constants & Helpers
 * Enforces `.agent/rules/motion-physics.md` across all of `packages/remotion`.
 */

/** Rule 2: Elastic pop-in / slide-in spring preset */
export const SPRING_ELASTIC_CONFIG = {
  damping: 14,
  stiffness: 160,
  mass: 0.6,
} as const;

/** Rule 2: Smooth landing spring preset */
export const SPRING_SMOOTH_CONFIG = {
  damping: 20,
  stiffness: 120,
  mass: 0.8,
} as const;

/** Rule 2: Fast-attack, silky-landing expoOut bezier for zoom & whip transitions */
export const EASING_EXPO_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/** Counterpart expoIn curve for whip exit acceleration */
export const EASING_EXPO_IN = Easing.bezier(0.7, 0, 0.84, 0);

/** Rule 4: Standard transition overlap window (10–18 frames) */
export const MIN_TRANSITION_OVERLAP_FRAMES = 10;
export const MAX_TRANSITION_OVERLAP_FRAMES = 18;

export function clampTransitionOverlap(durationFrames: number): number {
  if (durationFrames <= 0) return 0;
  return Math.max(
    MIN_TRANSITION_OVERLAP_FRAMES,
    Math.min(MAX_TRANSITION_OVERLAP_FRAMES, Math.round(durationFrames))
  );
}

/** Rule 2 helper: Elastic spring normalized to frame & fps (default 60) */
export function elasticSpring(frame: number, fps: number = 60): number {
  return spring({
    frame: Math.max(0, frame),
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });
}

export interface BeatPhysicsState {
  lastBeatFrame: number;
  beatIndex: number;
  /** Frames elapsed since `lastBeatFrame` */
  dt: number;
  /** Rule 3: Sharp peak at beat (1.0), smooth exponential decay over 15–20 frames */
  impact: number;
  /** Rule 3: Smooth damped sine wave `Math.sin(dt * 0.45) * impact` */
  swing: number;
  /** Orthogonal damped cosine wave for 2D orbital drift */
  swingOrtho: number;
  /** Instantaneous velocity magnitude proxy (0 when settled, high right at beat) */
  velocity: number;
}

/**
 * Rule 3: Computes deterministic Jedag-Jedug (JJ) beat impact & smooth wave swing
 * without any Math.random() or stepped jitter.
 */
export function computeBeatPhysics(
  globalFrame: number,
  fps: number,
  beatFrames?: number[]
): BeatPhysicsState {
  let lastBeatFrame = 0;
  let beatIndex = 0;

  if (beatFrames && beatFrames.length > 0) {
    let found = false;
    for (let i = 0; i < beatFrames.length; i++) {
      if (globalFrame >= beatFrames[i]) {
        lastBeatFrame = beatFrames[i];
        beatIndex = i;
        found = true;
      } else {
        break;
      }
    }
    if (!found) {
      return {
        lastBeatFrame: 0,
        beatIndex: 0,
        dt: 999,
        impact: 0,
        swing: 0,
        swingOrtho: 0,
        velocity: 0,
      };
    }
  } else {
    // Fallback rhythmic beat (~120 BPM)
    const interval = Math.max(1, Math.round(fps / 2));
    beatIndex = Math.floor(Math.max(0, globalFrame) / interval);
    lastBeatFrame = beatIndex * interval;
  }

  const dt = Math.max(0, globalFrame - lastBeatFrame);
  // Rule 3 exact formula: exponential decay over ~15-20 frames
  const impact = dt <= 28 ? Math.exp(-dt / 4.5) : 0;
  const swing = Math.sin(dt * 0.45) * impact;
  const swingOrtho = Math.cos(dt * 0.45) * impact;
  // Derivative magnitude of impact for velocity-driven motion blur
  const velocity = dt <= 16 ? Math.exp(-dt / 3.2) : 0;

  return {
    lastBeatFrame,
    beatIndex,
    dt,
    impact,
    swing,
    swingOrtho,
    velocity,
  };
}
