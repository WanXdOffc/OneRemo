import React, { useId } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CuratedFont } from "../schema";
import { useCuratedFont } from "../typography/fonts";

// =============================================================================
// 1. PrismaticRainbowVignette (Video 4 4-corner rainbow optical dispersion)
// =============================================================================

export interface PrismaticRainbowVignetteProps {
  intensity?: number;
}

export const PrismaticRainbowVignette: React.FC<PrismaticRainbowVignetteProps> = ({
  intensity = 0.75,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / Math.max(1, fps);
  const clamped = Math.max(0, Math.min(1, intensity));
  if (clamped <= 0.01) return null;

  const drift = Math.sin(t * 1.1) * 5;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {/* Top-left prism rainbow dispersion */}
      <div
        style={{
          position: "absolute",
          top: `${-14 + drift}%`,
          left: `${-16 - drift * 0.5}%`,
          width: "56%",
          height: "44%",
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at 35% 35%, rgba(255,105,180,0.52) 0%, rgba(255,210,75,0.34) 30%, rgba(72,224,255,0.28) 58%, rgba(160,115,255,0) 80%)",
          filter: "blur(36px)",
          mixBlendMode: "screen",
          opacity: clamped * 0.72,
        }}
      />
      {/* Top-right cyan/violet flare */}
      <div
        style={{
          position: "absolute",
          top: `${-12 - drift * 0.6}%`,
          right: `${-18 + drift * 0.5}%`,
          width: "54%",
          height: "42%",
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at 65% 35%, rgba(80,235,255,0.48) 0%, rgba(155,120,255,0.34) 36%, rgba(255,120,195,0.22) 64%, rgba(255,255,255,0) 84%)",
          filter: "blur(38px)",
          mixBlendMode: "screen",
          opacity: clamped * 0.68,
        }}
      />
      {/* Bottom-left peach/gold bokeh flare */}
      <div
        style={{
          position: "absolute",
          bottom: `${-16 + drift * 0.5}%`,
          left: `${-14 + drift * 0.4}%`,
          width: "58%",
          height: "42%",
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at 30% 70%, rgba(255,195,120,0.5) 0%, rgba(255,110,165,0.34) 40%, rgba(90,220,255,0) 78%)",
          filter: "blur(38px)",
          mixBlendMode: "screen",
          opacity: clamped * 0.66,
        }}
      />
      {/* Bottom-right magenta/cyan rainbow sheen */}
      <div
        style={{
          position: "absolute",
          bottom: `${-16 - drift * 0.4}%`,
          right: `${-14 - drift * 0.4}%`,
          width: "56%",
          height: "44%",
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at 70% 70%, rgba(185,120,255,0.5) 0%, rgba(90,230,255,0.34) 36%, rgba(255,215,120,0.24) 64%, rgba(255,255,255,0) 84%)",
          filter: "blur(40px)",
          mixBlendMode: "screen",
          opacity: clamped * 0.7,
        }}
      />
    </AbsoluteFill>
  );
};

// =============================================================================
// 2. PerCharWordMorph (Video 1 "berbeda" -> "bersama" per-char suffix swap)
// =============================================================================

export interface PerCharWordMorphProps {
  fromWord: string;
  toWord: string;
  morphAtFrame: number;
  font?: CuratedFont;
  fontSize?: number;
  textColor?: string;
  accentColor?: string;
  style?: React.CSSProperties;
}

export const PerCharWordMorph: React.FC<PerCharWordMorphProps> = ({
  fromWord,
  toWord,
  morphAtFrame,
  font = "Poppins",
  fontSize = 86,
  textColor = "#1C141A",
  accentColor = "#EC4899",
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fontFamily = useCuratedFont(font);
  const safeSize = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 86;

  // Find common prefix length
  let prefixLen = 0;
  const minLen = Math.min(fromWord.length, toWord.length);
  while (
    prefixLen < minLen &&
    fromWord[prefixLen].toLowerCase() === toWord[prefixLen].toLowerCase()
  ) {
    prefixLen++;
  }

  const sharedPrefix = fromWord.slice(0, prefixLen);
  const oldSuffix = fromWord.slice(prefixLen);
  const newSuffix = toWord.slice(prefixLen);

  const morphProgress =
    frame >= morphAtFrame
      ? spring({
          frame: frame - morphAtFrame,
          fps,
          config: { damping: 13, stiffness: 210, mass: 0.7 },
        })
      : 0;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        justifyContent: "center",
        fontFamily,
        fontSize: safeSize,
        fontWeight: 800,
        letterSpacing: "-0.03em",
        lineHeight: 1.05,
        color: textColor,
        ...style,
      }}
    >
      {/* Shared locked prefix */}
      <span>{sharedPrefix}</span>

      {/* Morphing suffix slot */}
      <span
        style={{
          position: "relative",
          display: "inline-flex",
          overflow: "visible",
        }}
      >
        {/* Outgoing old suffix */}
        {morphProgress < 0.98 && (
          <span
            style={{
              display: "inline-flex",
              position: morphProgress > 0.01 ? "absolute" : "relative",
              left: 0,
              top: 0,
              whiteSpace: "nowrap",
              opacity: interpolate(morphProgress, [0, 0.55], [1, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              transform: `translate3d(0px, ${interpolate(
                morphProgress,
                [0, 1],
                [0, -safeSize * 0.72]
              ).toFixed(2)}px, 0px) scale(${interpolate(
                morphProgress,
                [0, 1],
                [1, 0.78]
              ).toFixed(3)})`,
            }}
          >
            {oldSuffix}
          </span>
        )}

        {/* Incoming new suffix with per-char spring pop */}
        <span
          style={{
            display: "inline-flex",
            color: accentColor,
            opacity: frame >= morphAtFrame ? 1 : 0,
            pointerEvents: "none",
          }}
        >
          {newSuffix.split("").map((ch, idx) => {
            const charSpring =
              frame >= morphAtFrame
                ? spring({
                    frame: Math.max(0, frame - morphAtFrame - idx * 2),
                    fps,
                    config: { damping: 12, stiffness: 230, mass: 0.65 },
                  })
                : 0;
            const y = interpolate(charSpring, [0, 1], [safeSize * 0.65, 0]);
            const sc = interpolate(charSpring, [0, 1], [0.55, 1]);
            const rot = interpolate(charSpring, [0, 1], [idx % 2 === 0 ? -14 : 14, 0]);
            return (
              <span
                key={idx}
                style={{
                  display: "inline-block",
                  transform: `translate3d(0px, ${y.toFixed(2)}px, 0px) scale(${sc.toFixed(
                    3
                  )}) rotate(${rot.toFixed(2)}deg)`,
                  opacity: interpolate(charSpring, [0, 0.4], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                }}
              >
                {ch === " " ? "\u00A0" : ch}
              </span>
            );
          })}
        </span>
      </span>
    </div>
  );
};

// =============================================================================
// 3. CircularOrbitTextRing (Video 6 spinning text ring around subject)
// =============================================================================

export interface CircularOrbitTextRingProps {
  text: string;
  radius?: number;
  fontSize?: number;
  color?: string;
  font?: CuratedFont;
  speedDegPerSec?: number;
  style?: React.CSSProperties;
}

export const CircularOrbitTextRing: React.FC<CircularOrbitTextRingProps> = ({
  text,
  radius = 190,
  fontSize = 24,
  color = "#18181B",
  font = "Plus Jakarta Sans",
  speedDegPerSec = 34,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fontFamily = useCuratedFont(font);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pathId = `orbit_ring_${uid}`;

  const safeR = Math.max(60, Number.isFinite(radius) ? radius : 190);
  const safeFs = Math.max(12, Number.isFinite(fontSize) ? fontSize : 24);
  const size = (safeR + safeFs * 2) * 2;
  const cx = size / 2;
  const cy = size / 2;
  const angle = (frame / Math.max(1, fps)) * speedDegPerSec;

  const base = (text || "ALWAYS WITH YOU ★ ").trim() + " ";
  const repeated = base.repeat(Math.max(2, Math.ceil(48 / Math.max(1, base.length))));

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{
        overflow: "visible",
        transform: `rotate(${angle.toFixed(2)}deg)`,
        ...style,
      }}
    >
      <defs>
        <path
          id={pathId}
          d={`M ${cx},${cy} m -${safeR},0 a ${safeR},${safeR} 0 1,1 ${
            safeR * 2
          },0 a ${safeR},${safeR} 0 1,1 -${safeR * 2},0`}
        />
      </defs>
      <text
        fill={color}
        fontFamily={fontFamily}
        fontSize={safeFs}
        fontWeight={800}
        letterSpacing="0.14em"
      >
        <textPath href={`#${pathId}`} startOffset="0%">
          {repeated}
        </textPath>
      </text>
    </svg>
  );
};

// =============================================================================
// 4. LetterHolePhotoMask (Photo masked inside a huge geometric letter)
// =============================================================================

export interface LetterHolePhotoMaskProps {
  letter: string;
  photoUrl: string;
  width?: number;
  height?: number;
  font?: CuratedFont;
  strokeColor?: string;
}

export const LetterHolePhotoMask: React.FC<LetterHolePhotoMaskProps> = ({
  letter,
  photoUrl,
  width = 460,
  height = 540,
  font = "Archivo Black",
  strokeColor = "#FFFFFF",
}) => {
  const fontFamily = useCuratedFont(font);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const maskId = `letter_hole_${uid}`;
  const glyph = (letter || "A").slice(0, 2).toUpperCase();

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <mask id={maskId}>
          <rect width={width} height={height} fill="black" />
          <text
            x={width / 2}
            y={height * 0.8}
            textAnchor="middle"
            fontFamily={fontFamily}
            fontSize={Math.round(height * 0.82)}
            fontWeight={900}
            fill="white"
          >
            {glyph}
          </text>
        </mask>
      </defs>
      <image
        href={photoUrl}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMid slice"
        mask={`url(#${maskId})`}
      />
      <text
        x={width / 2}
        y={height * 0.8}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={Math.round(height * 0.82)}
        fontWeight={900}
        fill="none"
        stroke={strokeColor}
        strokeWidth={5}
      >
        {glyph}
      </text>
    </svg>
  );
};

// =============================================================================
// 5. PageCurlPhotoCard (3D diagonal page-curl corner shadow & highlight)
// =============================================================================

export interface PageCurlPhotoCardProps {
  curlProgress?: number; // 0..1
  width: number;
  height: number;
  borderColor?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

export const PageCurlPhotoCard: React.FC<PageCurlPhotoCardProps> = ({
  curlProgress = 0.25,
  width,
  height,
  borderColor = "#FFFFFF",
  children,
  style,
}) => {
  const curl = Math.max(0, Math.min(1, curlProgress));
  const foldSize = Math.round(Math.min(width, height) * (0.06 + curl * 0.28));

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: 16,
        border: `8px solid ${borderColor}`,
        overflow: "hidden",
        boxShadow: "0 22px 48px rgba(0,0,0,0.28)",
        ...style,
      }}
    >
      {children}
      {/* Folded bottom-right page curl triangle */}
      {foldSize > 8 && (
        <div
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: foldSize,
            height: foldSize,
            background:
              "linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(226,232,240,0.92) 48%, rgba(15,23,42,0.45) 52%, rgba(15,23,42,0.72) 100%)",
            boxShadow: "-6px -6px 18px rgba(0,0,0,0.26)",
            borderTopLeftRadius: Math.round(foldSize * 0.22),
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
};

// =============================================================================
// 6. PersistentPlayerBadgeOverlay (Videos 3 & 5 sleek glassmorphic music pill)
// =============================================================================

export interface PersistentPlayerBadgeOverlayProps {
  title: string;
  handle: string;
  accentColor?: string;
}

export const PersistentPlayerBadgeOverlay: React.FC<
  PersistentPlayerBadgeOverlayProps
> = ({ title, handle, accentColor = "#1DB954" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / Math.max(1, fps);

  return (
    <div
      style={{
        position: "absolute",
        left: 34,
        bottom: 42,
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        padding: "11px 18px 11px 13px",
        borderRadius: 999,
        backgroundColor: "rgba(12, 14, 20, 0.72)",
        border: "1px solid rgba(255,255,255,0.18)",
        backdropFilter: "blur(12px)",
        boxShadow: "0 10px 28px rgba(0,0,0,0.34)",
        pointerEvents: "none",
        zIndex: 90,
      }}
    >
      {/* Animated EQ icon disc */}
      <div
        style={{
          width: 34,
          height: 34,
          borderRadius: "50%",
          backgroundColor: accentColor,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 3,
          paddingBottom: 9,
        }}
      >
        {[0, 1, 2].map((i) => {
          const h = 6 + Math.abs(Math.sin(t * 7.2 + i * 1.4)) * 12;
          return (
            <div
              key={i}
              style={{
                width: 3.5,
                height: h,
                borderRadius: 2,
                backgroundColor: "#0B0D12",
              }}
            />
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span
          style={{
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            fontSize: 17,
            fontWeight: 700,
            color: "#FFFFFF",
            lineHeight: 1.1,
            letterSpacing: "-0.01em",
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 12,
            fontWeight: 600,
            color: "rgba(255,255,255,0.72)",
            lineHeight: 1.1,
          }}
        >
          {handle}
        </span>
      </div>
    </div>
  );
};

// =============================================================================
// 7. KawaiiFaceDoodleOverlay (Video 6 15fps stop-motion cute hand-drawn doodles)
// =============================================================================

export interface KawaiiFaceDoodleOverlayProps {
  accentColor?: string;
  secondaryColor?: string;
  stopMotionFps?: number;
}

export const KawaiiFaceDoodleOverlay: React.FC<KawaiiFaceDoodleOverlayProps> = ({
  accentColor = "#FF6B9D",
  secondaryColor = "#FFE066",
  stopMotionFps = 15,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = Math.max(1, Math.round(fps / Math.max(6, stopMotionFps)));
  const qFrame = Math.floor(frame / step) * step;
  const jitter = Math.sin(qFrame * 0.9) * 3.5;
  const scalePulse = 1 + Math.sin(qFrame * 0.45) * 0.06;

  return (
    <svg
      viewBox="0 0 600 720"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        overflow: "visible",
      }}
    >
      {/* Cute tilted sparkle top-left */}
      <g
        transform={`translate(${112 + jitter}, ${145 - jitter}) scale(${scalePulse.toFixed(
          3
        )})`}
      >
        <path
          d="M0 -24 L5 -5 L24 0 L5 5 L0 24 L-5 5 L-24 0 L-5 -5 Z"
          fill={secondaryColor}
          stroke="#18181B"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      </g>

      {/* Hand-drawn doodle halo crown top-center */}
      <g transform={`translate(300, ${108 + jitter * 0.7}) rotate(${(jitter * 1.4).toFixed(1)})`}>
        <ellipse
          cx="0"
          cy="0"
          rx="58"
          ry="16"
          fill="none"
          stroke={secondaryColor}
          strokeWidth="6"
          strokeDasharray="16 6"
          strokeLinecap="round"
        />
      </g>

      {/* Hand-drawn pink hearts right side */}
      <g transform={`translate(${486 - jitter}, ${200 + jitter}) rotate(${(12 + jitter).toFixed(1)})`}>
        <path
          d="M 0 12 C -24 -10 -34 14 0 36 C 34 14 24 -10 0 12 Z"
          fill={accentColor}
          stroke="#FFFFFF"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </g>

      {/* Kawaii rosy cheek hatch marks */}
      <g stroke={accentColor} strokeWidth="5" strokeLinecap="round" opacity="0.88">
        <line x1="175" y1="382" x2="188" y2="365" />
        <line x1="194" y1="384" x2="207" y2="367" />
        <line x1="395" y1="384" x2="408" y2="367" />
        <line x1="414" y1="382" x2="427" y2="365" />
      </g>

      {/* Bottom-left cute swirl ribbon */}
      <path
        d={`M ${95 + jitter} 560 Q 130 520 155 562 T 205 552`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
};

// =============================================================================
// 8. EyeCensorBar (Video 1 sharp editorial censor bar over subject eyes)
// =============================================================================

export interface EyeCensorBarProps {
  text?: string;
  barColor?: string;
  textColor?: string;
  tiltDeg?: number;
  widthPct?: number;
  topPct?: number;
}

export const EyeCensorBar: React.FC<EyeCensorBarProps> = ({
  text = "EYES ONLY",
  barColor = "#141418",
  textColor = "#F8D6E4",
  tiltDeg = -3,
  widthPct = 62,
  topPct = 36,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        top: `${topPct}%`,
        left: "50%",
        width: `${widthPct}%`,
        transform: `translate(-50%, -50%) rotate(${tiltDeg}deg)`,
        backgroundColor: barColor,
        padding: "10px 22px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 10px 24px rgba(0,0,0,0.32)",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 22,
          fontWeight: 800,
          letterSpacing: "0.24em",
          color: textColor,
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </span>
    </div>
  );
};
