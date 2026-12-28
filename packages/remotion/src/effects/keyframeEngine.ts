import { Easing } from "remotion";
import type {
  FreeformCameraKeyframe,
  FreeformLayerKeyframe,
  KeyframeEasing,
} from "../schema";

export type EasingFn = (t: number) => number;

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function safeNumber(val: number | undefined, fallback: number): number {
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}

/**
 * Resolves either a named EasingPreset or a custom cubic-bezier [x1, y1, x2, y2]
 * into a deterministic 60fps easing function (zero Math.random, zero NaN).
 */
export function resolveEasing(easing?: KeyframeEasing): EasingFn {
  if (Array.isArray(easing) && easing.length === 4) {
    const [rawX1, rawY1, rawX2, rawY2] = easing;
    const x1 = clamp(rawX1, 0, 1);
    const y1 = Number.isFinite(rawY1) ? rawY1 : 0;
    const x2 = clamp(rawX2, 0, 1);
    const y2 = Number.isFinite(rawY2) ? rawY2 : 1;
    try {
      const fn = Easing.bezier(x1, y1, x2, y2);
      return (t: number) => {
        const out = fn(clamp(t, 0, 1));
        return Number.isFinite(out) ? out : clamp(t, 0, 1);
      };
    } catch {
      return Easing.bezier(0.16, 1, 0.3, 1);
    }
  }

  switch (easing) {
    case "linear":
      return Easing.linear;
    case "easeOut":
      return Easing.out(Easing.cubic);
    case "easeInOut":
      return Easing.inOut(Easing.cubic);
    case "springSnappy":
      // Analytical elastic overshoot curve matching damping=14, stiffness=160 feel
      return Easing.bezier(0.16, 1.18, 0.3, 1);
    case "springSmooth":
      return Easing.bezier(0.22, 1.06, 0.36, 1);
    case "expoOut":
    default:
      return Easing.bezier(0.16, 1, 0.3, 1);
  }
}

export interface KeyframeBase {
  frame: number;
  easing?: KeyframeEasing;
}

/**
 * Generic sparse multi-property keyframe evaluator.
 * - Sorts keyframes ascending by `frame` (stable tie-break: later entry wins at identical frames).
 * - Interpolates each numeric property independently across keyframes that define it.
 * - Safely handles 0 keyframes, 1 keyframe, or duplicate frames without NaN or division-by-zero.
 */
export function evaluateKeyframes<
  TState extends { [K in keyof TState]: number },
  TKeyframe extends KeyframeBase & Partial<TState>,
>(
  keyframes: readonly TKeyframe[] | undefined,
  currentFrame: number,
  defaults: TState
): TState {
  const result: Record<string, number> = { ...defaults };

  if (!keyframes || keyframes.length === 0) {
    return result as TState;
  }

  const safeCurrent = Number.isFinite(currentFrame) ? currentFrame : 0;

  // Stable sort by frame ascending
  const sorted = keyframes
    .map((kf, idx) => ({ kf, idx }))
    .sort((a, b) =>
      a.kf.frame !== b.kf.frame ? a.kf.frame - b.kf.frame : a.idx - b.idx
    )
    .map((entry) => entry.kf);

  const keys = Object.keys(defaults) as (keyof TState & string)[];

  for (const prop of keys) {
    // Collect keyframes that define this specific numeric property, deduplicating same-frame entries
    const track: Array<{
      frame: number;
      value: number;
      easing?: KeyframeEasing;
    }> = [];

    for (const kf of sorted) {
      const rawVal = (kf as Record<string, unknown>)[prop];
      if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
        const frameNum = Number.isFinite(kf.frame) ? kf.frame : 0;
        if (track.length > 0 && track[track.length - 1].frame === frameNum) {
          // Same-frame duplicate: overwrite with later keyframe cleanly (prevents 0-length division)
          track[track.length - 1] = {
            frame: frameNum,
            value: rawVal,
            easing: kf.easing ?? track[track.length - 1].easing,
          };
        } else {
          track.push({
            frame: frameNum,
            value: rawVal,
            easing: kf.easing,
          });
        }
      }
    }

    if (track.length === 0) {
      continue;
    }
    if (track.length === 1 || safeCurrent <= track[0].frame) {
      result[prop] = track[0].value;
      continue;
    }
    if (safeCurrent >= track[track.length - 1].frame) {
      result[prop] = track[track.length - 1].value;
      continue;
    }

    // Locate bracketing segment [prev, next]
    for (let i = 0; i < track.length - 1; i++) {
      const prev = track[i];
      const next = track[i + 1];
      if (safeCurrent >= prev.frame && safeCurrent <= next.frame) {
        const span = next.frame - prev.frame;
        if (span <= 0) {
          result[prop] = next.value;
        } else {
          const rawProgress = clamp((safeCurrent - prev.frame) / span, 0, 1);
          const easeFn = resolveEasing(next.easing ?? prev.easing);
          const eased = easeFn(rawProgress);
          const interpolated = prev.value + (next.value - prev.value) * eased;
          result[prop] = safeNumber(interpolated, prev.value);
        }
        break;
      }
    }
  }

  return result as TState;
}

export interface EvaluatedCameraState {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotate: number;
  rotateX: number;
  rotateY: number;
}

export const DEFAULT_CAMERA_STATE: EvaluatedCameraState = {
  x: 0,
  y: 0,
  z: 0,
  scale: 1,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
};

export function evaluateCameraKeyframes(
  cameraKeyframes: readonly FreeformCameraKeyframe[] | undefined,
  currentFrame: number
): EvaluatedCameraState {
  return evaluateKeyframes(cameraKeyframes, currentFrame, DEFAULT_CAMERA_STATE);
}

export interface EvaluatedLayerState {
  xPct: number;
  yPct: number;
  scale: number;
  scaleX: number;
  scaleY: number;
  rotate: number;
  rotateX: number;
  rotateY: number;
  skewX: number;
  opacity: number;
  blurPx: number;
  brightness: number;
  letterSpacingPx: number;
  clipInsetTopPct: number;
  clipInsetBottomPct: number;
  strokeProgress: number;
}

export const DEFAULT_LAYER_STATE: EvaluatedLayerState = {
  xPct: 50,
  yPct: 50,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  skewX: 0,
  opacity: 1,
  blurPx: 0,
  brightness: 1,
  letterSpacingPx: 0,
  clipInsetTopPct: 0,
  clipInsetBottomPct: 0,
  strokeProgress: 1,
};

export function evaluateLayerKeyframes(
  layerKeyframes: readonly FreeformLayerKeyframe[] | undefined,
  currentFrame: number
): EvaluatedLayerState {
  return evaluateKeyframes(layerKeyframes, currentFrame, DEFAULT_LAYER_STATE);
}
