import React, { useId } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { KeyframeEasing } from "../schema";
import { evaluateKeyframes } from "./keyframeEngine";

/**
 * 3D World Camera keyframe (After Effects-style 3D Camera Rig).
 * Supports both `zoom`/`scale` and `rotateZ`/`rotate` aliases seamlessly.
 */
export interface WorldCameraKeyframe {
  frame: number;
  x?: number;
  y?: number;
  z?: number;
  zoom?: number;
  scale?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  rotate?: number;
  easing?: KeyframeEasing;
}

export interface EvaluatedWorldCameraState {
  x: number;
  y: number;
  z: number;
  zoom: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
}

export interface WorldCameraVelocityBlur {
  dx: number;
  dy: number;
  dz: number;
  dzoom: number;
  drot: number;
  blurX: number;
  blurY: number;
}

export const DEFAULT_WORLD_CAMERA_STATE: EvaluatedWorldCameraState = {
  x: 0,
  y: 0,
  z: 0,
  zoom: 1,
  rotateX: 0,
  rotateY: 0,
  rotateZ: 0,
};

function normalizeCameraKeyframes(
  keyframes: readonly WorldCameraKeyframe[] | undefined
): Array<{
  frame: number;
  x?: number;
  y?: number;
  z?: number;
  zoom?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  easing?: KeyframeEasing;
}> {
  if (!keyframes || keyframes.length === 0) return [];
  return keyframes.map((kf) => ({
    frame: kf.frame,
    x: kf.x,
    y: kf.y,
    z: kf.z,
    zoom: kf.zoom ?? kf.scale,
    rotateX: kf.rotateX,
    rotateY: kf.rotateY,
    rotateZ: kf.rotateZ ?? kf.rotate,
    easing: kf.easing,
  }));
}

/**
 * Evaluates raw keyframed 3D camera coordinates at `frame` using deterministic curves
 * (supports custom cubic-bezier like `[0.16, 1, 0.3, 1]` and `[0.85, 0, 0.15, 1]`).
 */
export function evaluateWorldCamera(
  cameraKeyframes: readonly WorldCameraKeyframe[] | undefined,
  frame: number
): EvaluatedWorldCameraState {
  const normalized = normalizeCameraKeyframes(cameraKeyframes);
  return evaluateKeyframes(normalized, frame, DEFAULT_WORLD_CAMERA_STATE);
}

/**
 * Computes Velocity-Mapped Directional Motion Blur directly from finite frame deltas:
 * `dx = camX(f) - camX(f-1)`, `dy = camY(f) - camY(f-1)`, plus zoom/Z/rotation speed.
 * Strictly returns `0` when stationary (below deadzone) so landed typography stays razor-sharp.
 */
export function computeWorldCameraVelocityBlur(
  cameraKeyframes: readonly WorldCameraKeyframe[] | undefined,
  frame: number,
  motionBlurIntensity: number = 1
): WorldCameraVelocityBlur {
  if (
    !cameraKeyframes ||
    cameraKeyframes.length < 2 ||
    motionBlurIntensity <= 0.001 ||
    frame <= 0
  ) {
    return { dx: 0, dy: 0, dz: 0, dzoom: 0, drot: 0, blurX: 0, blurY: 0 };
  }

  const cur = evaluateWorldCamera(cameraKeyframes, frame);
  const prev = evaluateWorldCamera(cameraKeyframes, Math.max(0, frame - 1));

  const dx = cur.x - prev.x;
  const dy = cur.y - prev.y;
  const dz = cur.z - prev.z;
  const dzoom = cur.zoom - prev.zoom;
  const drot =
    Math.abs(cur.rotateZ - prev.rotateZ) +
    Math.abs(cur.rotateX - prev.rotateX) * 0.7 +
    Math.abs(cur.rotateY - prev.rotateY) * 0.7;

  // Directional translation speed (px/frame) with deadzone so subtle slides stay sharp
  const deadzonePx = 3.5;
  const speedX = Math.max(0, Math.abs(dx) - deadzonePx);
  const speedY = Math.max(0, Math.abs(dy) - deadzonePx);
  const panMag = Math.hypot(speedX, speedY);

  // Soft-knee saturation keeps peak pan blur realistic (<= 34px) while strictly preserving directional ratio (dx:dy)
  const maxPanBlur = 34;
  const compressedPanMag =
    panMag > 0.001 ? maxPanBlur * (1 - Math.exp(-(panMag * 0.18) / maxPanBlur)) : 0;
  const rawPanBlurX = panMag > 0.001 ? compressedPanMag * (speedX / panMag) : 0;
  const rawPanBlurY = panMag > 0.001 ? compressedPanMag * (speedY / panMag) : 0;

  // Isotropic zoom / Z-dolly / whip-spin contribution (soft-capped <= 10px so pan direction stays dominant)
  const zoomSpeed = Math.max(0, Math.abs(dzoom) - 0.012) * 85;
  const zSpeed = Math.max(0, Math.abs(dz) - 4.0) * 0.08;
  const rotSpeed = Math.max(0, drot - 0.45) * 0.65;
  const rawIso = zoomSpeed + zSpeed + rotSpeed;
  const isotropicBlur = rawIso > 0.001 ? 10 * (1 - Math.exp(-rawIso / 10)) : 0;

  const scale = Math.max(0, Math.min(3, motionBlurIntensity));
  const blurX = Math.min(42, (rawPanBlurX + isotropicBlur * 0.5) * scale);
  const blurY = Math.min(42, (rawPanBlurY + isotropicBlur * 0.5) * scale);

  return {
    dx,
    dy,
    dz,
    dzoom,
    drot,
    blurX: blurX >= 0.35 ? Number(blurX.toFixed(2)) : 0,
    blurY: blurY >= 0.35 ? Number(blurY.toFixed(2)) : 0,
  };
}

export interface WorldCameraProps {
  cameraKeyframes?: readonly WorldCameraKeyframe[];
  /** CSS perspective distance in px (default 1200) */
  perspectivePx?: number;
  /** Velocity-mapped directional motion blur multiplier (0 = off, 1 = default AE feel, up to 3) */
  motionBlurIntensity?: number;
  /** Subtle continuous trigonometric handheld drift multiplier (0 = locked, 1 = subtle alive drift) */
  driftIntensity?: number;
  /** Optional explicit frame override (defaults to useCurrentFrame()) */
  frameOverride?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

/**
 * 3D World Camera container with After Effects-style perspective, smooth keyframe interpolation,
 * deterministic subtle continuous drift (zero Math.random), and automatic Velocity-Mapped
 * Directional Motion Blur via SVG `<feGaussianBlur stdDeviation="blurX blurY" />`.
 */
export const WorldCamera: React.FC<WorldCameraProps> = ({
  cameraKeyframes,
  perspectivePx = 1200,
  motionBlurIntensity = 1,
  driftIntensity = 1,
  frameOverride,
  children,
  style,
}) => {
  const hookFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frame = frameOverride ?? hookFrame;
  const rawId = useId();
  const filterId = `wc-blur-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const cam = evaluateWorldCamera(cameraKeyframes, frame);
  const velocity = computeWorldCameraVelocityBlur(
    cameraKeyframes,
    frame,
    motionBlurIntensity
  );

  // Subtle continuous deterministic harmonic drift (Rule 1: zero Math.random())
  const t = frame / Math.max(1, fps);
  const d = Math.max(0, Math.min(2, driftIntensity));
  const driftX = (Math.sin(t * 0.82) * 6.5 + Math.cos(t * 1.41 + 0.6) * 2.8) * d;
  const driftY = (Math.cos(t * 0.71 + 0.3) * 6.0 + Math.sin(t * 1.18) * 2.4) * d;
  const driftRotZ = Math.sin(t * 0.56 + 0.2) * 0.55 * d;
  const driftRotX = Math.cos(t * 0.48) * 0.45 * d;
  const driftRotY = Math.sin(t * 0.42 + 0.9) * 0.5 * d;
  const driftZoom = Math.sin(t * 0.64) * 0.008 * d;

  const finalX = cam.x + driftX;
  const finalY = cam.y + driftY;
  const finalZ = cam.z;
  const finalZoom = Math.max(0.1, cam.zoom + driftZoom);
  const finalRotX = cam.rotateX + driftRotX;
  const finalRotY = cam.rotateY + driftRotY;
  const finalRotZ = cam.rotateZ + driftRotZ;

  const hasBlur = velocity.blurX > 0 || velocity.blurY > 0;

  // Inverse camera world transform: focuses world point (finalX, finalY, finalZ) to viewport center
  const worldTransform = `scale(${finalZoom.toFixed(4)}) rotateZ(${(-finalRotZ).toFixed(3)}deg) rotateX(${(-finalRotX).toFixed(3)}deg) rotateY(${(-finalRotY).toFixed(3)}deg) translate3d(${(-finalX).toFixed(2)}px, ${(-finalY).toFixed(2)}px, ${(-finalZ).toFixed(2)}px)`;

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        perspective: `${Math.round(Math.max(200, perspectivePx))}px`,
        perspectiveOrigin: "50% 50%",
        ...style,
      }}
    >
      {hasBlur && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            <filter id={filterId} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${velocity.blurX.toFixed(2)} ${velocity.blurY.toFixed(2)}`}
              />
            </filter>
          </defs>
        </svg>
      )}

      <AbsoluteFill
        style={{
          transformStyle: "preserve-3d",
          filter: hasBlur ? `url(#${filterId})` : undefined,
          willChange: hasBlur ? "transform, filter" : "transform",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 0,
            height: 0,
            transformStyle: "preserve-3d",
            transform: worldTransform,
            willChange: "transform",
          }}
        >
          {children}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export interface WorldNodeProps {
  /** World X coordinate in px relative to world origin (0 = center of stage) */
  x?: number;
  /** World Y coordinate in px relative to world origin (0 = center of stage) */
  y?: number;
  /** World Z depth in px (< 0 = background further away, 0 = focal plane, > 0 = foreground closer) */
  z?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  scale?: number;
  /** Depth-of-field blur in px for out-of-focus background/foreground nodes */
  depthBlur?: number;
  opacity?: number;
  width?: number | string;
  height?: number | string;
  zIndex?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

/**
 * Places any lyric block, shape, glass card, orbital curve, or image inside `<WorldCamera>`
 * at true 3D coordinates `(x, y, z)` for genuine 3D parallax and Depth of Field.
 */
export const WorldNode: React.FC<WorldNodeProps> = ({
  x = 0,
  y = 0,
  z = 0,
  rotateX = 0,
  rotateY = 0,
  rotateZ = 0,
  scale = 1,
  depthBlur = 0,
  opacity = 1,
  width,
  height,
  zIndex,
  style,
  children,
}) => {
  if (opacity <= 0.001) return null;

  const extraFilter = style?.filter;
  const dofFilter =
    depthBlur > 0.05 ? `blur(${depthBlur.toFixed(2)}px)` : undefined;
  const mergedFilter =
    dofFilter && extraFilter
      ? `${dofFilter} ${extraFilter}`
      : dofFilter ?? extraFilter;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width,
        height,
        zIndex,
        opacity,
        transformStyle: "preserve-3d",
        transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) translate3d(-50%, -50%, 0) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) rotateZ(${rotateZ.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
        willChange: "transform, opacity",
        pointerEvents: "none",
        ...style,
        filter: mergedFilter,
      }}
    >
      {children}
    </div>
  );
};
