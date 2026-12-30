import React, { useId } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { TransitionConfig } from "../schema";
import { buildStarburstPolygonPoints } from "./DoodleProps";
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
  rotateXDeg: number;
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
  /** 0..1 progress for torn white paper edge ribbon (`paper_rip_wipe`) */
  paperRipProgress?: number;
  /** 0..1 dynamic fold shadow opacity (`origami_unfold`) */
  foldShadowOpacity?: number;
  /** 0..1 airmail envelope flap progress (`envelope_slide_in`) */
  envelopeFlapProgress?: number;
  /** 0..1 expanding comic starburst explosion (`starburst_explode`) */
  starburstExplodeProgress?: number;
  /** 0..1 angled comic speed-stripe bar (`comic_wipe_diagonal`) */
  comicWipeProgress?: number;
}

const IDENTITY_VISUALS: TransitionVisuals = {
  opacity: 1,
  translateX: 0,
  translateY: 0,
  scale: 1,
  rotateDeg: 0,
  rotateXDeg: 0,
  rotateYDeg: 0,
  blurX: 0,
  blurY: 0,
  flashOpacity: 0,
  warmFlareOpacity: 0,
  filmBurnOpacity: 0,
  glitchIntensity: 0,
};

/** Deterministic jagged horizontal paper tear edge polygon (0..100%) */
function buildPaperRipClip(progress: number): {
  clipPolygon: string;
  edgePoints: string;
} {
  const leadX = interpolate(progress, [0, 1], [-8, 108]);
  const steps = 14;
  const jagVerts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const y = (i / steps) * 100;
    const jag =
      Math.sin(i * 2.4 + 0.7) * 3.4 + Math.cos(i * 4.1) * 1.9;
    const x = Math.max(0, Math.min(100, leadX + jag));
    jagVerts.push({ x, y });
  }

  const clipParts = [
    "0% 0%",
    ...jagVerts.map((v) => `${v.x.toFixed(1)}% ${v.y.toFixed(1)}%`),
    "0% 100%",
  ];
  const edgePoints = jagVerts
    .map((v) => `${(v.x * 10).toFixed(1)},${(v.y * 10).toFixed(1)}`)
    .join(" ");

  return {
    clipPolygon: `polygon(${clipParts.join(", ")})`,
    edgePoints,
  };
}

/** Deterministic comic starburst clip polygon centered at (50%, 50%) */
function buildStarburstClip(radiusPct: number, spinRad: number): string {
  const spikes = 14;
  const verts = spikes * 2;
  const pts: string[] = [];
  for (let i = 0; i < verts; i++) {
    const a = (i / verts) * Math.PI * 2 + spinRad;
    const isOuter = i % 2 === 0;
    const r = radiusPct * (isOuter ? 1.0 : 0.62);
    const x = 50 + Math.cos(a) * r;
    const y = 50 + Math.sin(a) * r;
    pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  return `polygon(${pts.join(", ")})`;
}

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

    // =========================================================================
    // 7 NEW COLLAGE / PAPER / COMIC / MOTION GRAPHICS TRANSITIONS
    // =========================================================================

    case "paper_rip_wipe": {
      // Jagged paper tear wipe revealing next scene with crisp white torn paper rim
      const p = EASING_STEEP_S(clampedU);
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          scale: 1 + p * 0.03,
          translateX: -p * 26,
        };
      }
      const { clipPolygon } = buildPaperRipClip(p);
      return {
        ...IDENTITY_VISUALS,
        clipPath: clipPolygon,
        scale: interpolate(p, [0, 1], [1.03, 1.0]),
        paperRipProgress: clampedU < 0.96 ? p : undefined,
      };
    }

    case "origami_unfold": {
      // 3D origami crease fold/unfold with rotateX + rotateY hinge & dynamic fold shadow
      const p = EASING_STEEP_S(clampedU);
      const shadowPeak = Math.sin(clampedU * Math.PI) * 0.56;
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          perspectivePx: 1400,
          transformOrigin: "center top",
          rotateXDeg: interpolate(p, [0, 1], [0, 84]),
          rotateYDeg: interpolate(p, [0, 1], [0, -14]),
          scale: interpolate(p, [0, 1], [1, 0.92]),
          opacity: interpolate(clampedU, [0, 0.72, 1], [1, 0.75, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          foldShadowOpacity: shadowPeak,
        };
      }
      return {
        ...IDENTITY_VISUALS,
        perspectivePx: 1400,
        transformOrigin: "center bottom",
        rotateXDeg: interpolate(p, [0, 1], [-88, 0]),
        rotateYDeg: interpolate(p, [0, 1], [12, 0]),
        scale: interpolate(p, [0, 1], [0.94, 1.0]),
        opacity: interpolate(clampedU, [0, 0.22, 1], [0, 0.9, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        foldShadowOpacity: shadowPeak,
      };
    }

    case "envelope_slide_in": {
      // Scene slides cleanly out of / into an airmail envelope slot
      const p = EASING_EXPO_OUT(clampedU);
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          translateY: height * 0.14 * p,
          scale: interpolate(p, [0, 1], [1.0, 0.92]),
          opacity: interpolate(clampedU, [0, 0.78, 1], [1, 0.55, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        };
      }
      return {
        ...IDENTITY_VISUALS,
        translateY: height * (1 - p) * 0.88,
        scale: interpolate(p, [0, 1], [0.94, 1.0]),
        blurY: velocity * 14,
        envelopeFlapProgress: clampedU < 0.96 ? p : undefined,
      };
    }

    case "starburst_explode": {
      // Spiky comic starburst explodes from center to reveal next scene
      const p = EASING_STEEP_S(clampedU);
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          scale: 1 + p * 0.12,
          rotateDeg: -p * 6,
        };
      }
      const radiusPct = interpolate(p, [0, 1], [6, 175]);
      return {
        ...IDENTITY_VISUALS,
        clipPath: buildStarburstClip(radiusPct, p * 0.52),
        scale: interpolate(p, [0, 1], [1.14, 1.0]),
        starburstExplodeProgress: clampedU < 0.92 ? p : undefined,
      };
    }

    case "whip_zoom_blur": {
      // Extreme speed zoom into center with heavy peak directional/radial SVG blur
      const sCurve = EASING_STEEP_S(clampedU);
      const peakBlur = Math.pow(Math.sin(clampedU * Math.PI), 0.75) * 32;
      const scale =
        direction === "out"
          ? interpolate(sCurve, [0, 1], [1.0, 2.35])
          : interpolate(sCurve, [0, 1], [0.46, 1.0]);
      const opacity =
        direction === "out"
          ? interpolate(clampedU, [0, 0.55, 1], [1, 0.4, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : interpolate(clampedU, [0, 0.35, 1], [0, 0.88, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
      return {
        ...IDENTITY_VISUALS,
        opacity,
        scale,
        blurX: peakBlur,
        blurY: peakBlur,
        flashOpacity: direction === "in" ? Math.sin(clampedU * Math.PI) * 0.34 : 0,
      };
    }

    case "comic_wipe_diagonal": {
      // Diagonal comic wipe with bold multi-color speed-stripe edge accent
      const p = EASING_STEEP_S(clampedU);
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          scale: 1 + p * 0.05,
        };
      }
      const leadTop = interpolate(p, [0, 1], [-18, 134]);
      const leadBot = leadTop - 32;
      return {
        ...IDENTITY_VISUALS,
        clipPath: `polygon(0% 0%, ${leadTop.toFixed(1)}% 0%, ${leadBot.toFixed(1)}% 100%, 0% 100%)`,
        scale: interpolate(p, [0, 1], [1.04, 1.0]),
        comicWipeProgress: clampedU < 0.96 ? p : undefined,
      };
    }

    case "camera_pan_slide": {
      // Seamless shared-paper-board camera glide (zero seam gap, gentle velocity blur)
      const p = EASING_EXPO_OUT(clampedU);
      const translateX =
        direction === "out" ? -width * p : width * (1 - p);
      return {
        ...IDENTITY_VISUALS,
        translateX,
        blurX: velocity * 16,
      };
    }

    case "swirl_spin_blur": {
      // Video 3: Vortex 360-deg spin + radial velocity blur
      const sCurve = EASING_STEEP_S(clampedU);
      const peakBlur = Math.pow(Math.sin(clampedU * Math.PI), 0.72) * 26;
      const rotateDeg =
        direction === "out"
          ? interpolate(sCurve, [0, 1], [0, -180])
          : interpolate(sCurve, [0, 1], [180, 0]);
      const scale =
        direction === "out"
          ? interpolate(sCurve, [0, 1], [1.0, 1.48])
          : interpolate(sCurve, [0, 1], [0.68, 1.0]);
      const opacity =
        direction === "out"
          ? interpolate(clampedU, [0, 0.58, 1], [1, 0.5, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : interpolate(clampedU, [0, 0.35, 1], [0, 0.86, 1], {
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
      };
    }

    case "meadow_cloud_parting": {
      // Video 4: Dreamy center parting cloud/meadow reveal with soft mist glow
      const p = EASING_STEEP_S(clampedU);
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          scale: 1 + p * 0.14,
          blurX: p * 10,
          blurY: p * 10,
          opacity: interpolate(clampedU, [0, 0.7, 1], [1, 0.65, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        };
      }
      const insetX = Math.max(0, (1 - p) * 50);
      return {
        ...IDENTITY_VISUALS,
        clipPath: `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}%)`,
        scale: interpolate(p, [0, 1], [1.08, 1.0]),
        warmFlareOpacity: Math.sin(clampedU * Math.PI) * 0.36,
      };
    }

    case "vhs_scanline_glitch_tear": {
      // Video 5: Heavy analog VHS tracking bar & horizontal chromatic tear
      const env = Math.sin(clampedU * Math.PI);
      const jitterX = Math.sin(clampedU * Math.PI * 9) * 56 * env;
      const jitterY = Math.cos(clampedU * Math.PI * 7) * 10 * env;
      const opacity =
        direction === "in"
          ? clampedU > 0.28
            ? 1
            : 0
          : clampedU < 0.72
            ? 1
            : 0;
      return {
        ...IDENTITY_VISUALS,
        opacity,
        translateX: jitterX,
        translateY: jitterY,
        blurX: env * 18,
        glitchIntensity: Math.min(1, env * 1.25),
      };
    }

    case "horizontal_strip_slice": {
      // Video 1: Crisp horizontal strip wipe reveal with directional velocity blur
      const p = EASING_STEEP_S(clampedU);
      if (direction === "out") {
        return {
          ...IDENTITY_VISUALS,
          translateX: -width * 0.22 * p,
          opacity: interpolate(clampedU, [0.45, 1], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          blurX: velocity * 14,
        };
      }
      const rightReveal = interpolate(p, [0, 1], [0, 100]);
      const midReveal = interpolate(Math.min(1, p * 1.12), [0, 1], [0, 100]);
      const botReveal = interpolate(Math.max(0, (p - 0.08) / 0.92), [0, 1], [0, 100]);
      return {
        ...IDENTITY_VISUALS,
        clipPath: `polygon(0% 0%, ${rightReveal.toFixed(1)}% 0%, ${rightReveal.toFixed(
          1
        )}% 33.4%, ${midReveal.toFixed(1)}% 33.4%, ${midReveal.toFixed(
          1
        )}% 66.7%, ${botReveal.toFixed(1)}% 66.7%, ${botReveal.toFixed(
          1
        )}% 100%, 0% 100%)`,
        blurX: velocity * 16,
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
  const rotateXPart =
    Math.abs(visuals.rotateXDeg) > 0.05
      ? ` rotateX(${visuals.rotateXDeg.toFixed(2)}deg)`
      : "";
  const rotateYPart =
    Math.abs(visuals.rotateYDeg) > 0.05
      ? ` rotateY(${visuals.rotateYDeg.toFixed(2)}deg)`
      : "";

  const paperRipData =
    visuals.paperRipProgress !== undefined
      ? buildPaperRipClip(visuals.paperRipProgress)
      : null;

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
          transform: `${perspectivePrefix}translate3d(${visuals.translateX.toFixed(1)}px, ${visuals.translateY.toFixed(1)}px, 0) scale(${visuals.scale.toFixed(4)}) rotate(${visuals.rotateDeg.toFixed(2)}deg)${rotateXPart}${rotateYPart}`,
          filter: hasDirectionalBlur ? `url(#${filterId})` : undefined,
          transformOrigin: visuals.transformOrigin ?? "center center",
          willChange: hasDirectionalBlur
            ? "transform, opacity, filter"
            : "transform, opacity",
        }}
      >
        {children}

        {/* Origami dynamic fold shadow gradient */}
        {visuals.foldShadowOpacity !== undefined &&
          visuals.foldShadowOpacity > 0.02 && (
            <AbsoluteFill
              style={{
                background:
                  "linear-gradient(180deg, rgba(12, 10, 8, 0.72) 0%, rgba(12, 10, 8, 0.14) 55%, rgba(255, 255, 255, 0.08) 100%)",
                opacity: visuals.foldShadowOpacity,
                pointerEvents: "none",
              }}
            />
          )}
      </AbsoluteFill>

      {/* Torn white paper fiber rim along `paper_rip_wipe` edge */}
      {paperRipData && (
        <svg
          width={width}
          height={height}
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            filter: "drop-shadow(8px 0px 10px rgba(0, 0, 0, 0.28))",
          }}
        >
          <polyline
            points={paperRipData.edgePoints}
            fill="none"
            stroke="#FAF6EC"
            strokeWidth={22}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points={paperRipData.edgePoints}
            fill="none"
            stroke="#D6CCB8"
            strokeWidth={3}
            strokeLinejoin="round"
            opacity={0.75}
          />
        </svg>
      )}

      {/* Airmail envelope pocket flap for `envelope_slide_in` */}
      {visuals.envelopeFlapProgress !== undefined && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: height * 0.24,
            transform: `translate3d(0, ${(visuals.envelopeFlapProgress * height * 0.28).toFixed(1)}px, 0)`,
            backgroundColor: "#F6EFE0",
            borderTop: "14px solid transparent",
            backgroundImage:
              "repeating-linear-gradient(-45deg, #D9383A 0px, #D9383A 22px, #FAF6EC 22px, #FAF6EC 36px, #255AA8 36px, #255AA8 58px, #FAF6EC 58px, #FAF6EC 72px)",
            backgroundSize: "100% 14px",
            backgroundRepeat: "no-repeat",
            boxShadow: "0 -14px 36px rgba(15, 12, 8, 0.36)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Expanding comic starburst rim for `starburst_explode` */}
      {visuals.starburstExplodeProgress !== undefined && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
          }}
        >
          <polygon
            points={buildStarburstPolygonPoints(
              width / 2,
              height / 2,
              interpolate(
                visuals.starburstExplodeProgress,
                [0, 1],
                [width * 0.08, Math.hypot(width, height) * 0.92]
              ),
              0.62,
              14
            )}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={22}
            strokeLinejoin="round"
            opacity={1 - visuals.starburstExplodeProgress * 0.7}
          />
          <polygon
            points={buildStarburstPolygonPoints(
              width / 2,
              height / 2,
              interpolate(
                visuals.starburstExplodeProgress,
                [0, 1],
                [width * 0.08, Math.hypot(width, height) * 0.92]
              ),
              0.62,
              14
            )}
            fill="none"
            stroke="#121318"
            strokeWidth={8}
            strokeLinejoin="round"
            opacity={1 - visuals.starburstExplodeProgress * 0.65}
          />
        </svg>
      )}

      {/* Multi-color diagonal comic accent ribbon for `comic_wipe_diagonal` */}
      {visuals.comicWipeProgress !== undefined && (() => {
        const p = visuals.comicWipeProgress;
        const leadTopX = interpolate(p, [0, 1], [-18, 134]) * (width / 100);
        const leadBotX = leadTopX - width * 0.32;
        const stripeColors = ["#FFD447", "#FF4D2D", "#25C2E8"];
        return (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {stripeColors.map((col, idx) => {
              const offset = (idx - 1) * 28;
              return (
                <line
                  key={col}
                  x1={leadTopX + offset}
                  y1={-40}
                  x2={leadBotX + offset}
                  y2={height + 40}
                  stroke={col}
                  strokeWidth={24}
                  opacity={0.94}
                />
              );
            })}
            <line
              x1={leadTopX - 42}
              y1={-40}
              x2={leadBotX - 42}
              y2={height + 40}
              stroke="#121318"
              strokeWidth={6}
            />
            <line
              x1={leadTopX + 42}
              y1={-40}
              x2={leadBotX + 42}
              y2={height + 40}
              stroke="#121318"
              strokeWidth={6}
            />
          </svg>
        );
      })()}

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
