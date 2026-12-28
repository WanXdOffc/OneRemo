import React, { useId } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { TransitionConfig } from "../schema";
import { clampTransitionOverlap, EASING_EXPO_OUT } from "./physics";

const EASING_STEEP_S = Easing.bezier(0.85, 0, 0.15, 1);

export interface TransitionWrapperProps {
  /** Total mounted frames of this Sequence (including trailing overlapOutFrames) */
  durationInFrames: number;
  /** Incoming transition (overlaps the first `overlapInFrames` of this scene) */
  transitionIn?: TransitionConfig;
  /** Outgoing transition (overlaps the final `overlapOutFrames` of this scene) */
  transitionOut?: TransitionConfig;
  children: React.ReactNode;
}

interface TransitionVisuals {
  opacity: number;
  translateX: number;
  translateY: number;
  scale: number;
  rotateDeg: number;
  rotateYDeg: number;
  perspectivePx?: number;
  transformOrigin?: string;
  blurX: number;
  blurY: number;
  flashOpacity: number;
  warmFlareOpacity: number;
  filmBurnOpacity: number;
  glitchIntensity: number;
  clipPath?: string;
  irisRimRadiusPct?: number;
}

const IDENTITY_VISUALS: TransitionVisuals = {
  opacity: 1,
  translateX: 0,
  translateY: 0,
  scale: 1,
  rotateDeg: 0,
  rotateYDeg: 0,
  blurX: 0,
  blurY: 0,
  flashOpacity: 0,
  warmFlareOpacity: 0,
  filmBurnOpacity: 0,
  glitchIntensity: 0,
};

function computeOverlapVisuals(
  config: TransitionConfig,
  u: number, // 0 at overlap start -> 1 at overlap end
  direction: "in" | "out",
  width: number,
  height: number
): TransitionVisuals {
  const clampedU = Math.max(0, Math.min(1, u));
  const eased = EASING_EXPO_OUT(clampedU);

  // Instantaneous velocity envelope: peaks during whip, settles cleanly to 0
  const velocity =
    Math.pow(1 - clampedU, 1.6) *
    Math.sin(Math.min(1, clampedU * 3.2) * (Math.PI / 2));

  switch (config.type) {
    case "cut":
      return IDENTITY_VISUALS;

    case "cross_fade":
      return {
        ...IDENTITY_VISUALS,
        opacity: direction === "in" ? eased : 1 - eased,
      };

    case "whip_pan_left": {
      const translateX =
        direction === "out" ? -width * eased : width * (1 - eased);
      return {
        ...IDENTITY_VISUALS,
        translateX,
        blurX: velocity * 28,
      };
    }

    case "whip_pan_right": {
      const translateX =
        direction === "out" ? width * eased : -width * (1 - eased);
      return {
        ...IDENTITY_VISUALS,
        translateX,
        blurX: velocity * 28,
      };
    }

    case "whip_zoom": {
      // Alight Motion high-velocity S-curve Whip Zoom + Spin Transition (10–14f)
      const sCurve = EASING_STEEP_S(clampedU);
      const peakBlur = Math.sin(clampedU * Math.PI) * 18;
      const scale =
        direction === "out"
          ? 1 + sCurve * 0.92
          : interpolate(sCurve, [0, 1], [0.76, 1.0]);
      const rotateDeg =
        direction === "out" ? sCurve * -8.5 : (1 - sCurve) * 8.5;
      const opacity =
        direction === "out"
          ? interpolate(clampedU, [0, 0.6, 1], [1, 0.45, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : interpolate(clampedU, [0, 0.4, 1], [0, 0.85, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
      return {
        ...IDENTITY_VISUALS,
        opacity,
        scale,
        rotateDeg,
        blurX: peakBlur,
        blurY: peakBlur,
        flashOpacity: direction === "in" ? Math.sin(clampedU * Math.PI) * 0.25 : 0,
      };
    }

    case "whip_spin": {
      // Crisp rotational whip spin with S-curve and peak motion blur
      const sCurve = EASING_STEEP_S(clampedU);
      const peakBlur = Math.sin(clampedU * Math.PI) * 20;
      const rotateDeg =
        direction === "out"
          ? interpolate(sCurve, [0, 1], [0, -72])
          : interpolate(sCurve, [0, 1], [72, 0]);
      const scale =
        direction === "out"
          ? 1 + Math.sin(clampedU * Math.PI) * 0.28
          : interpolate(sCurve, [0, 1], [1.24, 1.0]);
      const opacity =
        direction === "out"
          ? interpolate(clampedU, [0, 0.55, 1], [1, 0.4, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : interpolate(clampedU, [0, 0.35, 1], [0, 0.85, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
      return {
        ...IDENTITY_VISUALS,
        opacity,
        scale,
        rotateDeg,
        blurX: peakBlur,
        blurY: peakBlur * 0.6,
      };
    }

    case "slide_up": {
      const translateY =
        direction === "out" ? -height * 0.32 * eased : height * (1 - eased);
      const opacity =
        direction === "out"
          ? interpolate(clampedU, [0, 0.85, 1], [1, 0.45, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : 1;
      return {
        ...IDENTITY_VISUALS,
        opacity,
        translateY,
        blurY: velocity * 20,
      };
    }

    case "flash_white": {
      const flashPeak = Math.sin(clampedU * Math.PI);
      return {
        ...IDENTITY_VISUALS,
        opacity: direction === "in" ? eased : 1 - eased,
        flashOpacity: direction === "in" ? flashPeak * 0.9 : 0,
      };
    }

    case "blur_dissolve": {
      const blur = Math.sin(clampedU * Math.PI) * 18;
      return {
        ...IDENTITY_VISUALS,
        opacity: direction === "in" ? eased : 1 - eased,
        scale: direction === "out" ? 1 + eased * 0.06 : 1.04 - eased * 0.04,
        blurX: blur,
        blurY: blur,
      };
    }

    case "warm_sunlight_flare": {
      // Soft golden-white exposure flare connecting aesthetic scrapbook / polaroid / sunlit scenes
      const flareEnvelope = Math.pow(Math.sin(clampedU * Math.PI), 0.85);
      const softBlur = flareEnvelope * 10;
      const scale =
        direction === "out"
          ? 1 + eased * 0.05
          : interpolate(eased, [0, 1], [1.04, 1.0]);
      return {
        ...IDENTITY_VISUALS,
        opacity: direction === "in" ? eased : 1 - eased * 0.95,
        scale,
        blurX: softBlur,
        blurY: softBlur,
        warmFlareOpacity: direction === "in" ? flareEnvelope * 0.94 : 0,
      };
    }

    case "circular_iris": {
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          scale: 1 + clampedU * 0.06,
        };
      }
      const irisCurve =
        clampedU < 0.5
          ? 2 * clampedU * clampedU
          : 1 - Math.pow(-2 * clampedU + 2, 2) / 2;
      const radiusPct = interpolate(irisCurve, [0, 1], [6, 130]);
      return {
        ...IDENTITY_VISUALS,
        clipPath: `circle(${radiusPct.toFixed(2)}% at 50% 50%)`,
        irisRimRadiusPct: clampedU < 0.94 ? radiusPct : undefined,
      };
    }

    case "film_burn": {
      // Analog 35mm amber-red film burn flash & dissolve
      const burnPeak = Math.pow(Math.sin(clampedU * Math.PI), 0.72);
      const scale =
        direction === "out" ? 1 + clampedU * 0.08 : 1.06 - eased * 0.06;
      return {
        ...IDENTITY_VISUALS,
        opacity: direction === "in" ? eased : 1 - clampedU * 0.9,
        scale,
        blurX: burnPeak * 8,
        blurY: burnPeak * 8,
        filmBurnOpacity: direction === "in" ? burnPeak : 0,
      };
    }

    case "paper_fold": {
      // Editorial 3D scrapbook / page turn fold
      const sCurve = EASING_STEEP_S(clampedU);
      const rotateYDeg =
        direction === "out"
          ? interpolate(sCurve, [0, 1], [0, -86])
          : interpolate(sCurve, [0, 1], [86, 0]);
      const opacity =
        direction === "out"
          ? interpolate(clampedU, [0, 0.72, 1], [1, 0.7, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : interpolate(clampedU, [0, 0.25, 1], [0, 0.85, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
      return {
        ...IDENTITY_VISUALS,
        opacity,
        rotateYDeg,
        perspectivePx: 1400,
        transformOrigin: direction === "out" ? "left center" : "right center",
        scale: 1 - Math.sin(clampedU * Math.PI) * 0.08,
      };
    }

    case "glitch_tear": {
      // Deterministic horizontal chromatic tear (zero Math.random())
      const tearEnv = Math.sin(clampedU * Math.PI);
      const shiftX = Math.sin(clampedU * Math.PI * 5) * 44 * tearEnv;
      const cutThreshold = direction === "in" ? (clampedU > 0.35 ? 1 : 0) : (clampedU < 0.65 ? 1 : 0);
      return {
        ...IDENTITY_VISUALS,
        opacity: cutThreshold,
        translateX: shiftX,
        blurX: tearEnv * 14,
        glitchIntensity: direction === "in" ? tearEnv : 0,
      };
    }

    case "shutter_slice": {
      // Crisp angled camera shutter slice reveal
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          scale: 1 + clampedU * 0.04,
          opacity: interpolate(clampedU, [0.5, 1], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        };
      }
      const p = EASING_STEEP_S(clampedU);
      const topX = interpolate(p, [0, 1], [0, 125]);
      const botX = interpolate(p, [0, 1], [-25, 100]);
      return {
        ...IDENTITY_VISUALS,
        clipPath: `polygon(0% 0%, ${topX.toFixed(1)}% 0%, ${botX.toFixed(1)}% 100%, 0% 100%)`,
        scale: interpolate(p, [0, 1], [1.06, 1.0]),
        blurX: Math.sin(clampedU * Math.PI) * 10,
      };
    }
  }
}

export const TransitionWrapper: React.FC<TransitionWrapperProps> = ({
  durationInFrames,
  transitionIn,
  transitionOut,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const rawId = useId();
  const filterId = `tr-blur-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const inFrames =
    transitionIn && transitionIn.type !== "cut"
      ? Math.min(
          clampTransitionOverlap(transitionIn.durationFrames),
          Math.floor(durationInFrames / 2)
        )
      : 0;

  const outFrames =
    transitionOut && transitionOut.type !== "cut"
      ? Math.min(
          clampTransitionOverlap(transitionOut.durationFrames),
          Math.floor(durationInFrames / 2)
        )
      : 0;

  let visuals = IDENTITY_VISUALS;

  if (inFrames > 0 && frame < inFrames && transitionIn) {
    const u = frame / Math.max(1, inFrames);
    visuals = computeOverlapVisuals(transitionIn, u, "in", width, height);
  } else if (
    outFrames > 0 &&
    frame >= durationInFrames - outFrames &&
    transitionOut
  ) {
    const u = (frame - (durationInFrames - outFrames)) / Math.max(1, outFrames);
    visuals = computeOverlapVisuals(transitionOut, u, "out", width, height);
  }

  const hasDirectionalBlur = visuals.blurX > 0.35 || visuals.blurY > 0.35;
  const perspectivePrefix = visuals.perspectivePx
    ? `perspective(${visuals.perspectivePx}px) `
    : "";
  const rotateYPart =
    Math.abs(visuals.rotateYDeg) > 0.05
      ? ` rotateY(${visuals.rotateYDeg.toFixed(2)}deg)`
      : "";

  return (
    <AbsoluteFill>
      {hasDirectionalBlur && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            <filter id={filterId} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${visuals.blurX.toFixed(2)} ${visuals.blurY.toFixed(2)}`}
              />
            </filter>
          </defs>
        </svg>
      )}

      <AbsoluteFill
        style={{
          opacity: visuals.opacity,
          clipPath: visuals.clipPath,
          WebkitClipPath: visuals.clipPath,
          transform: `${perspectivePrefix}translate3d(${visuals.translateX.toFixed(1)}px, ${visuals.translateY.toFixed(1)}px, 0) scale(${visuals.scale.toFixed(4)}) rotate(${visuals.rotateDeg.toFixed(2)}deg)${rotateYPart}`,
          filter: hasDirectionalBlur ? `url(#${filterId})` : undefined,
          transformOrigin: visuals.transformOrigin ?? "center center",
          willChange: hasDirectionalBlur
            ? "transform, opacity, filter"
            : "transform, opacity",
        }}
      >
        {children}
      </AbsoluteFill>

      {/* Delicate gradient rim along expanding circular iris edge */}
      {visuals.irisRimRadiusPct !== undefined && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <defs>
            <linearGradient id={`${filterId}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F06292" />
              <stop offset="50%" stopColor="#AB47BC" />
              <stop offset="100%" stopColor="#64B5F6" />
            </linearGradient>
          </defs>
          <circle
            cx={width / 2}
            cy={height / 2}
            r={(visuals.irisRimRadiusPct / 100) * Math.hypot(width / 2, height / 2)}
            fill="none"
            stroke={`url(#${filterId}-rim)`}
            strokeWidth={6}
            opacity={0.75}
          />
        </svg>
      )}

      {visuals.flashOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#FFFFFF",
            opacity: visuals.flashOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {visuals.warmFlareOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse at 52% 44%, rgba(255,253,245,0.98) 0%, rgba(255,226,168,0.90) 38%, rgba(244,178,102,0.58) 72%, rgba(255,244,224,0.25) 100%)",
            mixBlendMode: "screen",
            opacity: visuals.warmFlareOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {visuals.filmBurnOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse at 28% 54%, rgba(255,232,172,0.96) 0%, rgba(255,112,32,0.88) 38%, rgba(196,26,18,0.72) 74%, rgba(40,6,4,0.3) 100%)",
            mixBlendMode: "screen",
            opacity: visuals.filmBurnOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {visuals.glitchIntensity > 0.05 && (
        <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              top: "22%",
              height: "14%",
              backgroundColor: "rgba(0, 232, 255, 0.34)",
              mixBlendMode: "screen",
              transform: `translate3d(${(visuals.glitchIntensity * 32).toFixed(1)}px, 0, 0)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              top: "58%",
              height: "18%",
              backgroundColor: "rgba(255, 36, 82, 0.36)",
              mixBlendMode: "screen",
              transform: `translate3d(${(-visuals.glitchIntensity * 36).toFixed(1)}px, 0, 0)`,
            }}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
