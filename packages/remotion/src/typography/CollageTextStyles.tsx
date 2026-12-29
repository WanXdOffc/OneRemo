import React, { useId } from "react";
import { interpolate, spring } from "remotion";
import type { ComicBubbleTail, TextStylePreset } from "../schema";
import { EASING_EXPO_OUT } from "../effects/physics";

export type CollageTextStylePreset =
  | "rubber_stamp"
  | "sticker_outline"
  | "ransom_tape"
  | "comic_bubble"
  | "underline_scribble";

export function isCollageTextStyle(
  style: TextStylePreset
): style is CollageTextStylePreset {
  return (
    style === "rubber_stamp" ||
    style === "sticker_outline" ||
    style === "ransom_tape" ||
    style === "comic_bubble" ||
    style === "underline_scribble"
  );
}

/** Deterministic string hash for SVG turbulence seeds & subtle angle offsets (zero Math.random()). */
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

// =============================================================================
// 1. RubberStampText — Double rounded border, grunge ink erosion, slam + 4f shake
// =============================================================================

export interface RubberStampTextProps {
  text: string;
  children?: React.ReactNode;
  localFrame: number;
  fps: number;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  stampColor?: string;
  tiltDeg?: number;
  letterSpacing?: string;
  opacity?: number;
}

export const RubberStampText: React.FC<RubberStampTextProps> = ({
  text,
  children,
  localFrame,
  fps,
  fontFamily,
  fontSize,
  fontWeight = 900,
  stampColor = "#C92A2A",
  tiltDeg,
  letterSpacing = "0.08em",
  opacity = 1,
}) => {
  const uid = sanitizeId(useId());
  const seed = (hashString(text) % 97) + 3;
  const resolvedTilt =
    tiltDeg !== undefined && Math.abs(tiltDeg) > 0.05
      ? tiltDeg
      : ((seed % 9) - 4) * 1.4 || -4.2;

  // Slam-impact: scale 2.2 -> 1.0 in 6 frames with sharp expoOut landing
  const slamProgress = interpolate(localFrame, [0, 6], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const slamScale = interpolate(slamProgress, [0, 1], [2.2, 1.0]);
  const slamOpacity = interpolate(localFrame, [0, 3], [0, 0.94], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 4-frame micro screen shake right on impact (frames 5..9)
  let shakeX = 0;
  let shakeY = 0;
  let shakeRot = 0;
  if (localFrame >= 5 && localFrame <= 9) {
    const dt = localFrame - 5;
    const decay = Math.exp(-dt / 1.8);
    shakeX = Math.sin(dt * 3.1 + seed) * 7.5 * decay;
    shakeY = Math.cos(dt * 3.7 + seed) * 5.5 * decay;
    shakeRot = Math.sin(dt * 2.9) * 1.6 * decay;
  }

  const borderThickness = Math.max(4, Math.round(fontSize * 0.075));
  const innerBorder = Math.max(2, Math.round(fontSize * 0.028));
  const padY = Math.max(8, Math.round(fontSize * 0.16));
  const padX = Math.max(18, Math.round(fontSize * 0.34));
  const filterId = `stamp-grunge-${uid}`;

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        transform: `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0) scale(${slamScale.toFixed(4)}) rotate(${(resolvedTilt + shakeRot).toFixed(2)}deg)`,
        opacity: slamOpacity * opacity,
        willChange: "transform, opacity",
      }}
    >
      {/* Grunge ink erosion SVG filter — breaks up edges and speckles ink deterministically */}
      <svg
        width={0}
        height={0}
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.16 0.22"
              numOctaves={3}
              seed={seed}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale={2.4}
              xChannelSelector="R"
              yChannelSelector="G"
              result="distorted"
            />
            <feColorMatrix
              in="noise"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 3.0 -1.92"
              result="erosionMask"
            />
            <feComposite
              in="distorted"
              in2="erosionMask"
              operator="out"
            />
          </filter>
        </defs>
      </svg>

      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: `${padY}px ${padX}px`,
          borderRadius: Math.max(10, Math.round(fontSize * 0.16)),
          border: `${borderThickness}px solid ${stampColor}`,
          boxShadow: `inset 0 0 0 ${Math.max(3, Math.round(fontSize * 0.05))}px transparent, inset 0 0 0 ${Math.max(5, Math.round(fontSize * 0.08))}px ${stampColor}`,
          backgroundColor: `${stampColor}12`,
          color: stampColor,
          fontFamily,
          fontSize,
          fontWeight,
          letterSpacing,
          lineHeight: 1.0,
          textTransform: "uppercase",
          filter: `url(#${filterId})`,
          position: "relative",
        }}
      >
        <span
          style={{
            position: "absolute",
            inset: Math.max(4, Math.round(fontSize * 0.065)),
            borderRadius: Math.max(6, Math.round(fontSize * 0.1)),
            border: `${innerBorder}px solid ${stampColor}`,
            pointerEvents: "none",
            opacity: 0.85,
          }}
        />
        {children ?? text}
      </span>
    </span>
  );
};

// =============================================================================
// 2. StickerOutlineText — Layered SVG contour stroke (no corner spikes!) + hard shadow
// =============================================================================

export interface StickerOutlineTextProps {
  text: string;
  localFrame: number;
  fps: number;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  fillColor?: string;
  outlineColor?: string;
  shadowColor?: string;
  tiltDeg?: number;
  letterSpacing?: string;
  opacity?: number;
}

export const StickerOutlineText: React.FC<StickerOutlineTextProps> = ({
  text,
  localFrame,
  fps,
  fontFamily,
  fontSize,
  fontWeight = 900,
  fillColor = "#FF4D2D",
  outlineColor = "#FFFFFF",
  shadowColor = "#111318",
  tiltDeg = 0,
  letterSpacing = "-0.01em",
  opacity = 1,
}) => {
  const uid = sanitizeId(useId());
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 13, stiffness: 175, mass: 0.58 },
  });
  const scale = interpolate(pop, [0, 1], [0.78, 1]);
  const translateY = interpolate(pop, [0, 1], [22, 0]);
  const enterOpacity = interpolate(pop, [0, 0.55], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Estimate SVG canvas size safely so bold retro fonts never clip on edges
  const strokeW = Math.max(10, Math.round(fontSize * 0.24));
  const darkRimW = Math.max(3, Math.round(fontSize * 0.06));
  const shadowOffsetX = Math.max(4, Math.round(fontSize * 0.08));
  const shadowOffsetY = Math.max(6, Math.round(fontSize * 0.11));
  const estCharWidth = fontSize * 0.66;
  const svgWidth = Math.max(
    Math.ceil(text.length * estCharWidth + strokeW * 2.8 + shadowOffsetX * 2),
    Math.ceil(fontSize * 2.4)
  );
  const svgHeight = Math.ceil(fontSize * 1.48 + strokeW * 1.6 + shadowOffsetY);
  const baselineY = Math.round(svgHeight * 0.54);
  const filterId = `sticker-hard-shadow-${uid}`;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${tiltDeg.toFixed(2)}deg)`,
        opacity: enterOpacity * opacity,
        willChange: "transform, opacity",
        lineHeight: 1,
      }}
    >
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        style={{ overflow: "visible", display: "block" }}
      >
        <defs>
          <filter id={filterId} x="-20%" y="-20%" width="145%" height="150%">
            <feDropShadow
              dx={shadowOffsetX}
              dy={shadowOffsetY}
              stdDeviation={0}
              floodColor={shadowColor}
              floodOpacity={0.92}
            />
            <feDropShadow
              dx={0}
              dy={Math.round(shadowOffsetY * 1.3)}
              stdDeviation={Math.max(4, Math.round(fontSize * 0.08))}
              floodColor="#000000"
              floodOpacity={0.32}
            />
          </filter>
        </defs>

        <g filter={`url(#${filterId})`}>
          {/* Outer crisp white die-cut sticker contour (rounded joins prevent miter spikes) */}
          <text
            x={svgWidth / 2}
            y={baselineY}
            textAnchor="middle"
            dominantBaseline="central"
            fill={outlineColor}
            stroke={outlineColor}
            strokeWidth={strokeW}
            strokeLinejoin="round"
            strokeLinecap="round"
            style={{
              fontFamily,
              fontSize,
              fontWeight,
              letterSpacing,
            }}
          >
            {text}
          </text>

          {/* Subtle dark comic ink inner rim separating white sticker contour from fill */}
          <text
            x={svgWidth / 2}
            y={baselineY}
            textAnchor="middle"
            dominantBaseline="central"
            fill={fillColor}
            stroke={shadowColor}
            strokeWidth={darkRimW}
            strokeLinejoin="round"
            strokeLinecap="round"
            paintOrder="stroke fill"
            style={{
              fontFamily,
              fontSize,
              fontWeight,
              letterSpacing,
            }}
          >
            {text}
          </text>
        </g>
      </svg>
    </span>
  );
};

// =============================================================================
// 3. RansomTapeText — Tilted masking-tape / torn-paper strip behind word
// =============================================================================

export interface RansomTapeTextProps {
  text: string;
  children?: React.ReactNode;
  localFrame: number;
  fps: number;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  tapeColor?: string;
  textColor?: string;
  tiltDeg?: number;
  letterSpacing?: string;
  opacity?: number;
}

export const RansomTapeText: React.FC<RansomTapeTextProps> = ({
  text,
  children,
  localFrame,
  fps,
  fontFamily,
  fontSize,
  fontWeight = 800,
  tapeColor = "#FFE14D",
  textColor = "#141210",
  tiltDeg,
  letterSpacing = "-0.02em",
  opacity = 1,
}) => {
  const uid = sanitizeId(useId());
  const h = hashString(text);
  const resolvedTilt =
    tiltDeg !== undefined && Math.abs(tiltDeg) > 0.05
      ? tiltDeg
      : ((h % 7) - 3) * 1.15 || -2.4;

  const stickSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 185, mass: 0.55 },
  });
  const scaleX = interpolate(stickSpring, [0, 1], [0.76, 1]);
  const scaleY = interpolate(stickSpring, [0, 1], [1.14, 1]);
  const translateY = interpolate(stickSpring, [0, 1], [-18, 0]);
  const enterOpacity = interpolate(stickSpring, [0, 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Deterministic jagged left & right torn edges (0..100 polygon points)
  const leftJag = (i: number) => ((h + i * 17) % 3) + 0.8;
  const rightJag = (i: number) => 99.2 - ((h + i * 23) % 3);
  const tornPolygon = [
    `${leftJag(0)}% 2%`,
    `98.5% 0.5%`,
    `${rightJag(1)}% 18%`,
    `${rightJag(2) - 1.2}% 36%`,
    `${rightJag(3)}% 54%`,
    `${rightJag(4) - 1.1}% 74%`,
    `99% 96%`,
    `${leftJag(5) + 0.8}% 99%`,
    `${leftJag(4)}% 80%`,
    `${leftJag(3) + 1.2}% 60%`,
    `${leftJag(2)}% 40%`,
    `${leftJag(1) + 1.1}% 20%`,
  ].join(", ");

  const padY = Math.max(8, Math.round(fontSize * 0.14));
  const padX = Math.max(20, Math.round(fontSize * 0.36));
  const grainId = `ransom-grain-${uid}`;

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}) rotate(${resolvedTilt.toFixed(2)}deg)`,
        opacity: enterOpacity * opacity,
        filter: "drop-shadow(0 8px 16px rgba(10, 8, 6, 0.28)) drop-shadow(0 2px 3px rgba(10, 8, 6, 0.22))",
        willChange: "transform, opacity",
      }}
    >
      <span
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: `${padY}px ${padX}px`,
          backgroundColor: tapeColor,
          color: textColor,
          fontFamily,
          fontSize,
          fontWeight,
          letterSpacing,
          lineHeight: 1.04,
          clipPath: `polygon(${tornPolygon})`,
          WebkitClipPath: `polygon(${tornPolygon})`,
          overflow: "hidden",
        }}
      >
        {/* Subtle masking-tape fiber texture */}
        <svg
          width="100%"
          height="100%"
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.16,
            mixBlendMode: "multiply",
            pointerEvents: "none",
          }}
        >
          <defs>
            <filter id={grainId}>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.65 0.08"
                numOctaves={2}
                seed={(h % 50) + 1}
              />
            </filter>
          </defs>
          <rect width="100%" height="100%" filter={`url(#${grainId})`} />
        </svg>

        {/* Subtle translucent top sheen like paper/washi tape */}
        <span
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(175deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.08) 100%)",
            pointerEvents: "none",
          }}
        />

        <span style={{ position: "relative", zIndex: 1 }}>
          {children ?? text}
        </span>
      </span>
    </span>
  );
};

// =============================================================================
// 4. ComicBubbleText — Speech bubble with directional tail, double B&W outline
// =============================================================================

export interface ComicBubbleTextProps {
  text: string;
  children?: React.ReactNode;
  localFrame: number;
  fps: number;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  fillColor?: string;
  textColor?: string;
  inkColor?: string;
  tailDirection?: ComicBubbleTail;
  tiltDeg?: number;
  letterSpacing?: string;
  opacity?: number;
}

export const ComicBubbleText: React.FC<ComicBubbleTextProps> = ({
  text,
  children,
  localFrame,
  fps,
  fontFamily,
  fontSize,
  fontWeight = 800,
  fillColor = "#FFF7CC",
  textColor = "#111216",
  inkColor = "#111216",
  tailDirection = "bottom",
  tiltDeg = 0,
  letterSpacing = "-0.01em",
  opacity = 1,
}) => {
  const bounce = spring({
    frame: localFrame,
    fps,
    config: { damping: 11, stiffness: 205, mass: 0.56 },
  });
  const scale = interpolate(bounce, [0, 1], [0.42, 1]);
  const enterOpacity = interpolate(bounce, [0, 0.35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const padY = Math.max(14, Math.round(fontSize * 0.24));
  const padX = Math.max(26, Math.round(fontSize * 0.48));
  const inkW = Math.max(4, Math.round(fontSize * 0.068));
  const whiteRimW = Math.max(4, Math.round(fontSize * 0.072));
  const tailSize = Math.max(20, Math.round(fontSize * 0.34));

  const transformOrigin =
    tailDirection === "left"
      ? "left center"
      : tailDirection === "right"
        ? "right center"
        : "center bottom";

  const tailStyle: React.CSSProperties =
    tailDirection === "left"
      ? {
          position: "absolute",
          left: -tailSize + 4,
          top: "52%",
          transform: "translateY(-50%)",
        }
      : tailDirection === "right"
        ? {
            position: "absolute",
            right: -tailSize + 4,
            top: "52%",
            transform: "translateY(-50%) scaleX(-1)",
          }
        : {
            position: "absolute",
            left: "50%",
            bottom: -tailSize + 4,
            transform: "translateX(-50%)",
          };

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        marginBottom: tailDirection === "bottom" ? tailSize * 0.65 : 0,
        marginLeft: tailDirection === "left" ? tailSize * 0.65 : 0,
        marginRight: tailDirection === "right" ? tailSize * 0.65 : 0,
        transform: `translate3d(0, 0, 0) scale(${scale.toFixed(4)}) rotate(${tiltDeg.toFixed(2)}deg)`,
        transformOrigin,
        opacity: enterOpacity * opacity,
        filter: `drop-shadow(0 0 0 ${whiteRimW}px #FFFFFF) drop-shadow(5px 7px 0px ${inkColor})`,
        willChange: "transform, opacity",
      }}
    >
      {/* Main comic pill body with double white + black outline */}
      <span
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: `${padY}px ${padX}px`,
          borderRadius: 999,
          backgroundColor: fillColor,
          border: `${inkW}px solid ${inkColor}`,
          boxShadow: `0 0 0 ${whiteRimW}px #FFFFFF`,
          color: textColor,
          fontFamily,
          fontSize,
          fontWeight,
          letterSpacing,
          lineHeight: 1.06,
          zIndex: 2,
        }}
      >
        {children ?? text}
      </span>

      {/* Directional comic tail */}
      {tailDirection === "bottom" ? (
        <svg
          width={tailSize * 1.4}
          height={tailSize}
          viewBox="0 0 42 30"
          style={{ ...tailStyle, zIndex: 3, overflow: "visible" }}
        >
          <path
            d="M 8 0 L 21 26 L 34 0"
            fill={fillColor}
            stroke="#FFFFFF"
            strokeWidth={inkW + whiteRimW * 1.6}
            strokeLinejoin="round"
          />
          <path
            d="M 7 -2 L 21 25 L 35 -2"
            fill={fillColor}
            stroke={inkColor}
            strokeWidth={inkW}
            strokeLinejoin="round"
          />
          <rect x={8} y={-6} width={26} height={9} fill={fillColor} />
        </svg>
      ) : (
        <svg
          width={tailSize}
          height={tailSize * 1.3}
          viewBox="0 0 30 38"
          style={{ ...tailStyle, zIndex: 3, overflow: "visible" }}
        >
          <path
            d="M 30 6 L 4 19 L 30 32"
            fill={fillColor}
            stroke="#FFFFFF"
            strokeWidth={inkW + whiteRimW * 1.6}
            strokeLinejoin="round"
          />
          <path
            d="M 32 6 L 5 19 L 32 32"
            fill={fillColor}
            stroke={inkColor}
            strokeWidth={inkW}
            strokeLinejoin="round"
          />
          <rect x={26} y={7} width={8} height={24} fill={fillColor} />
        </svg>
      )}
    </span>
  );
};

// =============================================================================
// 5. UnderlineScribbleText — Animated repeated hand-drawn SVG scribble underline
// =============================================================================

export interface UnderlineScribbleTextProps {
  text: string;
  children?: React.ReactNode;
  localFrame: number;
  fps: number;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  textColor?: string;
  scribbleColor?: string;
  tiltDeg?: number;
  letterSpacing?: string;
  opacity?: number;
}

export const UnderlineScribbleText: React.FC<UnderlineScribbleTextProps> = ({
  text,
  children,
  localFrame,
  fps,
  fontFamily,
  fontSize,
  fontWeight = 800,
  textColor = "#141210",
  scribbleColor = "#FF4D2D",
  tiltDeg = 0,
  letterSpacing = "-0.02em",
  opacity = 1,
}) => {
  const enterSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 180 },
  });
  const translateY = interpolate(enterSpring, [0, 1], [18, 0]);
  const enterOpacity = interpolate(enterSpring, [0, 0.7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Animated 3-pass back-and-forth hand-drawn underline scribble
  const drawProgress = interpolate(localFrame, [4, 24], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const totalPathLen = 920;
  const dashOffset = totalPathLen * (1 - drawProgress);
  const strokeH = Math.max(18, Math.round(fontSize * 0.34));

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        paddingBottom: Math.round(strokeH * 0.62),
        color: textColor,
        fontFamily,
        fontSize,
        fontWeight,
        letterSpacing,
        lineHeight: 1.06,
        transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`,
        opacity: enterOpacity * opacity,
        willChange: "transform, opacity",
      }}
    >
      <span style={{ position: "relative", zIndex: 2 }}>
        {children ?? text}
      </span>

      <svg
        width="104%"
        height={strokeH}
        viewBox="0 0 300 42"
        preserveAspectRatio="none"
        style={{
          position: "absolute",
          left: "-2%",
          bottom: 0,
          overflow: "visible",
          pointerEvents: "none",
          zIndex: 1,
        }}
      >
        <path
          d="M 4 14 Q 76 6, 152 12 T 296 10 C 228 19, 128 24, 14 25 C 88 26, 206 25, 286 33"
          fill="none"
          stroke={scribbleColor}
          strokeWidth={6.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={totalPathLen}
          strokeDashoffset={dashOffset}
          opacity={0.94}
        />
      </svg>
    </span>
  );
};

// =============================================================================
// Unified CollageTextRenderer — bridges KineticText.tsx to all 5 collage styles
// =============================================================================

export interface CollageTextRendererProps {
  stylePreset: CollageTextStylePreset;
  text: string;
  children?: React.ReactNode;
  localFrame: number;
  fps: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  textColor: string;
  accentColor: string;
  fillColor?: string;
  strokeColor?: string;
  bubbleTail?: ComicBubbleTail;
  tiltDeg: number;
  letterSpacing: string;
  opacity: number;
}

export const CollageTextRenderer: React.FC<CollageTextRendererProps> = ({
  stylePreset,
  text,
  children,
  localFrame,
  fps,
  fontFamily,
  fontSize,
  fontWeight,
  textColor,
  accentColor,
  fillColor,
  strokeColor,
  bubbleTail = "bottom",
  tiltDeg,
  letterSpacing,
  opacity,
}) => {
  switch (stylePreset) {
    case "rubber_stamp":
      return (
        <RubberStampText
          text={text}
          localFrame={localFrame}
          fps={fps}
          fontFamily={fontFamily}
          fontSize={fontSize}
          fontWeight={fontWeight}
          stampColor={strokeColor ?? fillColor ?? accentColor}
          tiltDeg={tiltDeg}
          opacity={opacity}
        >
          {children}
        </RubberStampText>
      );

    case "sticker_outline":
      return (
        <StickerOutlineText
          text={text}
          localFrame={localFrame}
          fps={fps}
          fontFamily={fontFamily}
          fontSize={fontSize}
          fontWeight={fontWeight}
          fillColor={fillColor ?? accentColor}
          outlineColor={strokeColor ?? "#FFFFFF"}
          tiltDeg={tiltDeg}
          letterSpacing={letterSpacing}
          opacity={opacity}
        />
      );

    case "ransom_tape":
      return (
        <RansomTapeText
          text={text}
          localFrame={localFrame}
          fps={fps}
          fontFamily={fontFamily}
          fontSize={fontSize}
          fontWeight={fontWeight}
          tapeColor={fillColor ?? accentColor}
          textColor={strokeColor ?? "#141210"}
          tiltDeg={tiltDeg}
          letterSpacing={letterSpacing}
          opacity={opacity}
        >
          {children}
        </RansomTapeText>
      );

    case "comic_bubble":
      return (
        <ComicBubbleText
          text={text}
          localFrame={localFrame}
          fps={fps}
          fontFamily={fontFamily}
          fontSize={fontSize}
          fontWeight={fontWeight}
          fillColor={fillColor ?? "#FFF7CC"}
          textColor={textColor === "#FFFFFF" || textColor === "#F8F7F4" ? "#111216" : textColor}
          inkColor={strokeColor ?? "#111216"}
          tailDirection={bubbleTail}
          tiltDeg={tiltDeg}
          letterSpacing={letterSpacing}
          opacity={opacity}
        >
          {children}
        </ComicBubbleText>
      );

    case "underline_scribble":
      return (
        <UnderlineScribbleText
          text={text}
          localFrame={localFrame}
          fps={fps}
          fontFamily={fontFamily}
          fontSize={fontSize}
          fontWeight={fontWeight}
          textColor={textColor}
          scribbleColor={strokeColor ?? fillColor ?? accentColor}
          tiltDeg={tiltDeg}
          letterSpacing={letterSpacing}
          opacity={opacity}
        >
          {children}
        </UnderlineScribbleText>
      );
  }
};
