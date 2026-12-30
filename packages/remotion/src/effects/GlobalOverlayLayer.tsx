import React, { useId } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { computeBeatPhysics } from "./physics";
import {
  PersistentPlayerBadgeOverlay,
  PrismaticRainbowVignette,
} from "./Batch01Primitives";
import { StopMotionWrapper } from "./StopMotionWrapper";
import type {
  BorderFrameStylePreset,
  ColorGradePreset,
  GlobalFxConfig,
  GoboShadowPreset,
  LightLeakPreset,
  ParticlesPreset,
  StopMotionFps,
} from "../schema";

export interface GlobalOverlayLayerProps {
  globalFx?: Partial<GlobalFxConfig>;
  colorGrade?: ColorGradePreset;
  beatFrames?: number[];
  children?: React.ReactNode;
}

const COLOR_GRADE_FILTERS: Record<ColorGradePreset, string | undefined> = {
  none: undefined,
  warm_kodak: "contrast(1.06) saturate(1.14) sepia(0.16) brightness(1.02)",
  cool_cinema: "contrast(1.10) saturate(0.92) hue-rotate(-8deg) brightness(0.97)",
  bw_editorial: "grayscale(1) contrast(1.18) brightness(1.02)",
  pastel_dream: "contrast(0.92) saturate(0.86) brightness(1.08) sepia(0.08)",
  cyber_neon: "contrast(1.16) saturate(1.38) hue-rotate(6deg)",
  muted_film: "contrast(0.94) saturate(0.76) sepia(0.10) brightness(1.01)",
  sunset_golden: "contrast(1.05) saturate(1.24) sepia(0.24) hue-rotate(-6deg)",
  moody_teal: "contrast(1.14) saturate(0.88) hue-rotate(-14deg) brightness(0.93)",
};

const COLOR_GRADE_TINT: Record<
  ColorGradePreset,
  { background: string; mixBlendMode: React.CSSProperties["mixBlendMode"]; opacity: number } | undefined
> = {
  none: undefined,
  warm_kodak: {
    background: "linear-gradient(145deg, rgba(255,204,132,0.16), rgba(190,112,52,0.08))",
    mixBlendMode: "soft-light",
    opacity: 0.7,
  },
  cool_cinema: {
    background: "linear-gradient(180deg, rgba(46,112,186,0.16), rgba(14,32,62,0.14))",
    mixBlendMode: "soft-light",
    opacity: 0.72,
  },
  bw_editorial: undefined,
  pastel_dream: {
    background: "linear-gradient(135deg, rgba(255,214,232,0.20), rgba(196,228,255,0.20))",
    mixBlendMode: "screen",
    opacity: 0.45,
  },
  cyber_neon: {
    background: "linear-gradient(135deg, rgba(255,0,128,0.14), rgba(0,225,255,0.16))",
    mixBlendMode: "color",
    opacity: 0.35,
  },
  muted_film: {
    background: "rgba(222, 214, 198, 0.14)",
    mixBlendMode: "soft-light",
    opacity: 0.65,
  },
  sunset_golden: {
    background: "linear-gradient(160deg, rgba(255,172,72,0.24), rgba(226,92,72,0.14))",
    mixBlendMode: "soft-light",
    opacity: 0.75,
  },
  moody_teal: {
    background: "linear-gradient(180deg, rgba(16,94,104,0.22), rgba(10,24,34,0.22))",
    mixBlendMode: "soft-light",
    opacity: 0.78,
  },
};

function clamp01(value?: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Deterministic pseudo-random in [0, 1) keyed by integer seed (zero Math.random()) */
function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

const LightLeakOverlay: React.FC<{ preset: LightLeakPreset; frame: number; fps: number }> = ({
  preset,
  frame,
  fps,
}) => {
  if (preset === "none") return null;
  const t = frame / Math.max(1, fps);
  const cx1 = 22 + Math.sin(t * 0.55) * 18;
  const cy1 = 28 + Math.cos(t * 0.42) * 16;
  const cx2 = 78 + Math.cos(t * 0.48 + 1.2) * 16;
  const cy2 = 70 + Math.sin(t * 0.38 + 0.8) * 16;
  const breathe = 0.62 + Math.sin(t * 0.9) * 0.16;

  let gradient = "";
  switch (preset) {
    case "warm_amber":
      gradient = `radial-gradient(ellipse 68% 58% at ${cx1.toFixed(1)}% ${cy1.toFixed(1)}%, rgba(255, 198, 108, 0.55), transparent 68%), radial-gradient(ellipse 56% 52% at ${cx2.toFixed(1)}% ${cy2.toFixed(1)}%, rgba(255, 134, 62, 0.38), transparent 70%)`;
      break;
    case "vintage_burn":
      gradient = `radial-gradient(ellipse 62% 72% at ${cx1.toFixed(1)}% 48%, rgba(255, 96, 36, 0.58), rgba(255, 188, 92, 0.25) 40%, transparent 72%), radial-gradient(circle at ${cx2.toFixed(1)}% ${cy2.toFixed(1)}%, rgba(210, 48, 32, 0.36), transparent 62%)`;
      break;
    case "prism_rainbow":
      gradient = `radial-gradient(ellipse 58% 52% at ${cx1.toFixed(1)}% ${cy1.toFixed(1)}%, rgba(255, 120, 198, 0.44), rgba(112, 224, 255, 0.26) 44%, transparent 72%), radial-gradient(ellipse 52% 58% at ${cx2.toFixed(1)}% ${cy2.toFixed(1)}%, rgba(255, 226, 118, 0.38), rgba(140, 118, 255, 0.24) 48%, transparent 72%)`;
      break;
    case "cool_cyan":
      gradient = `radial-gradient(ellipse 64% 58% at ${cx1.toFixed(1)}% ${cy1.toFixed(1)}%, rgba(72, 224, 255, 0.46), transparent 68%), radial-gradient(ellipse 58% 54% at ${cx2.toFixed(1)}% ${cy2.toFixed(1)}%, rgba(92, 132, 255, 0.36), transparent 70%)`;
      break;
    case "rose_glow":
      gradient = `radial-gradient(ellipse 66% 58% at ${cx1.toFixed(1)}% ${cy1.toFixed(1)}%, rgba(255, 138, 178, 0.48), transparent 68%), radial-gradient(ellipse 56% 56% at ${cx2.toFixed(1)}% ${cy2.toFixed(1)}%, rgba(255, 196, 172, 0.36), transparent 70%)`;
      break;
  }

  return (
    <AbsoluteFill
      style={{
        background: gradient,
        mixBlendMode: "screen",
        opacity: breathe,
        pointerEvents: "none",
      }}
    />
  );
};

const GoboShadowOverlay: React.FC<{ preset: GoboShadowPreset; frame: number; fps: number }> = ({
  preset,
  frame,
  fps,
}) => {
  if (preset === "none") return null;
  const t = frame / Math.max(1, fps);
  const driftX = Math.sin(t * 0.28) * 46;
  const driftY = Math.cos(t * 0.22) * 24;

  if (preset === "window_blinds") {
    return (
      <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
        <div
          style={{
            position: "absolute",
            inset: "-45%",
            transform: `translate3d(${driftX.toFixed(1)}px, ${driftY.toFixed(1)}px, 0) rotate(-24deg)`,
            backgroundImage:
              "repeating-linear-gradient(to bottom, rgba(24, 18, 12, 0.24) 0px, rgba(24, 18, 12, 0.24) 74px, transparent 74px, transparent 176px)",
            filter: "blur(14px)",
            willChange: "transform",
          }}
        />
      </AbsoluteFill>
    );
  }

  // leaf_dapple: organic blurred foliage clusters drifting gently
  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          inset: "-15%",
          transform: `translate3d(${driftX.toFixed(1)}px, ${driftY.toFixed(1)}px, 0) rotate(${(Math.sin(t * 0.35) * 2.4).toFixed(2)}deg)`,
          filter: "blur(18px)",
          willChange: "transform",
        }}
      >
        {Array.from({ length: 10 }).map((_, idx) => {
          const xPct = hash01(idx * 17 + 3) * 100;
          const yPct = hash01(idx * 29 + 7) * 100;
          const rx = 110 + hash01(idx * 41 + 11) * 140;
          const ry = 55 + hash01(idx * 53 + 13) * 75;
          const rot = -45 + hash01(idx * 67 + 19) * 90;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: `${xPct.toFixed(1)}%`,
                top: `${yPct.toFixed(1)}%`,
                width: rx,
                height: ry,
                borderRadius: "60% 40% 55% 45%",
                backgroundColor: "rgba(22, 26, 18, 0.22)",
                transform: `translate(-50%, -50%) rotate(${rot.toFixed(1)}deg)`,
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const ParticlesOverlay: React.FC<{
  preset: ParticlesPreset;
  frame: number;
  fps: number;
  width: number;
  height: number;
}> = ({ preset, frame, fps, width, height }) => {
  if (preset === "none") return null;
  const t = frame / Math.max(1, fps);

  const count =
    preset === "rain_streaks"
      ? 42
      : preset === "bokeh_warm"
        ? 18
        : preset === "confetti_minimal"
          ? 28
          : 34;

  const confettiPalette = ["#FF6B6B", "#FFD166", "#4ECDC4", "#F8F7F4", "#C77DFF"];

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      {Array.from({ length: count }).map((_, idx) => {
        const s1 = hash01(idx * 31 + 1);
        const s2 = hash01(idx * 47 + 5);
        const s3 = hash01(idx * 73 + 9);
        const s4 = hash01(idx * 97 + 13);

        if (preset === "floating_dust") {
          const x = ((s1 * width + Math.sin(t * (0.45 + s3 * 0.6) + s4 * 6.28) * 42) + width) % width;
          const y = ((s2 * height - t * (16 + s3 * 24)) % height + height) % height;
          const size = 2.5 + s4 * 5.5;
          const opacity = 0.22 + (Math.sin(t * 1.4 + idx) * 0.5 + 0.5) * 0.45;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                width: size,
                height: size,
                borderRadius: "50%",
                backgroundColor: "#FFF6E5",
                boxShadow: "0 0 8px rgba(255, 240, 210, 0.7)",
                opacity,
                transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`,
                willChange: "transform",
              }}
            />
          );
        }

        if (preset === "snow_soft") {
          const x = ((s1 * width + Math.sin(t * (0.8 + s3 * 0.7) + s4 * 6.28) * 34) + width) % width;
          const y = ((s2 * height + t * (48 + s3 * 55)) % height + height) % height;
          const size = 4 + s4 * 8;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                width: size,
                height: size,
                borderRadius: "50%",
                backgroundColor: "rgba(255, 255, 255, 0.85)",
                filter: size > 8 ? "blur(1.5px)" : undefined,
                opacity: 0.4 + s3 * 0.45,
                transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`,
                willChange: "transform",
              }}
            />
          );
        }

        if (preset === "bokeh_warm") {
          const x = ((s1 * width + Math.sin(t * (0.25 + s3 * 0.3) + s4 * 6.28) * 55) + width) % width;
          const y = ((s2 * height - t * (12 + s3 * 16)) % height + height) % height;
          const size = 34 + s4 * 72;
          const opacity = 0.1 + (Math.sin(t * 0.85 + idx) * 0.5 + 0.5) * 0.18;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                width: size,
                height: size,
                borderRadius: "50%",
                background:
                  "radial-gradient(circle, rgba(255,232,178,0.85) 0%, rgba(255,198,118,0.35) 55%, rgba(255,198,118,0) 75%)",
                mixBlendMode: "screen",
                opacity,
                transform: `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px, 0)`,
                willChange: "transform",
              }}
            />
          );
        }

        if (preset === "confetti_minimal") {
          const x = ((s1 * width + Math.sin(t * (1.2 + s3) + idx) * 28) + width) % width;
          const y = ((s2 * height + t * (85 + s3 * 95)) % height + height) % height;
          const rot = (t * (90 + s4 * 160) + idx * 37) % 360;
          const color = confettiPalette[idx % confettiPalette.length];
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                width: 8 + s4 * 6,
                height: 4 + s3 * 4,
                borderRadius: 1.5,
                backgroundColor: color,
                opacity: 0.78,
                transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`,
                willChange: "transform",
              }}
            />
          );
        }

        if (preset === "embers_spark") {
          const x = ((s1 * width + Math.sin(t * (1.5 + s3 * 1.4) + s4 * 6.28) * 48) + width) % width;
          const y = ((s2 * height - t * (95 + s3 * 130)) % height + height) % height;
          const size = 2.5 + s4 * 5;
          const glow = 0.45 + (Math.sin(t * 6 + idx) * 0.5 + 0.5) * 0.5;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                width: size,
                height: size * 1.4,
                borderRadius: "50%",
                backgroundColor: "#FFB347",
                boxShadow: "0 0 10px rgba(255, 102, 26, 0.9)",
                mixBlendMode: "screen",
                opacity: glow,
                transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`,
                willChange: "transform",
              }}
            />
          );
        }

        if (preset === "sky_mist") {
          const x = ((s1 * width + t * (16 + s3 * 22)) % (width + 260)) - 130;
          const y = ((s2 * height + Math.sin(t * 0.6 + idx) * 28) % height + height) % height;
          const size = 90 + s4 * 140;
          const opacity = 0.08 + (Math.sin(t * 0.7 + idx) * 0.5 + 0.5) * 0.14;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                width: size * 1.6,
                height: size,
                borderRadius: "50%",
                background:
                  "radial-gradient(ellipse, rgba(255,255,255,0.72) 0%, rgba(230,244,255,0.28) 52%, rgba(255,255,255,0) 78%)",
                filter: "blur(14px)",
                opacity,
                transform: `translate3d(${(x - size * 0.8).toFixed(1)}px, ${(y - size * 0.5).toFixed(1)}px, 0)`,
                willChange: "transform",
              }}
            />
          );
        }

        // rain_streaks
        const x = ((s1 * width - t * 140) % width + width) % width;
        const y = ((s2 * height + t * (620 + s3 * 360)) % height + height) % height;
        const streakLen = 28 + s4 * 46;
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              width: 1.5,
              height: streakLen,
              background:
                "linear-gradient(to bottom, rgba(220,235,255,0), rgba(220,235,255,0.52))",
              transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(12deg)`,
              willChange: "transform",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * Tactile Border Frame Overlays (`airmail_stripes`, `film_sprocket`, `polaroid_mat`, `stamp_scallop`, `crt_bezel`).
 */
const BorderFrameOverlay: React.FC<{
  stylePreset: BorderFrameStylePreset;
  width: number;
  height: number;
  frame: number;
  fps: number;
  uid: string;
}> = ({ stylePreset, width, height, frame, fps, uid }) => {
  if (stylePreset === "none") return null;
  const minSide = Math.min(width, height);
  const t = frame / Math.max(1, fps);

  if (stylePreset === "airmail_stripes") {
    const borderPx = Math.round(minSide * 0.026);
    const stripeBg =
      "repeating-linear-gradient(135deg, #D93829 0px, #D93829 22px, #F8F4EC 22px, #F8F4EC 36px, #1D58A8 36px, #1D58A8 58px, #F8F4EC 58px, #F8F4EC 72px)";
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: borderPx, background: stripeBg }} />
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: borderPx, background: stripeBg }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: borderPx, background: stripeBg }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: borderPx, background: stripeBg }} />
        <div
          style={{
            position: "absolute",
            inset: borderPx,
            border: "2px solid rgba(28, 24, 20, 0.25)",
          }}
        />
      </AbsoluteFill>
    );
  }

  if (stylePreset === "film_sprocket") {
    const railW = Math.round(width * 0.068);
    const holeW = Math.round(railW * 0.5);
    const holeH = Math.round(railW * 0.34);
    const spacing = Math.round(holeH * 2.15);
    const offset = (t * 95) % spacing;
    const count = Math.ceil(height / spacing) + 2;

    const renderRail = (side: "left" | "right") => (
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          [side]: 0,
          width: railW,
          backgroundColor: "#0B0A0A",
          borderRight: side === "left" ? "1.5px solid rgba(255,214,150,0.22)" : undefined,
          borderLeft: side === "right" ? "1.5px solid rgba(255,214,150,0.22)" : undefined,
          overflow: "hidden",
        }}
      >
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: "50%",
              top: i * spacing + offset - spacing,
              width: holeW,
              height: holeH,
              borderRadius: 4,
              transform: "translateX(-50%)",
              backgroundColor: "#E8E2D4",
              opacity: 0.85,
              boxShadow: "inset 0 2px 4px rgba(0,0,0,0.5)",
            }}
          />
        ))}
      </div>
    );

    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {renderRail("left")}
        {renderRail("right")}
      </AbsoluteFill>
    );
  }

  if (stylePreset === "polaroid_mat") {
    const sidePad = Math.round(minSide * 0.048);
    const bottomPad = Math.round(minSide * 0.145);
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderTop: `${sidePad}px solid #F6F3EC`,
            borderLeft: `${sidePad}px solid #F6F3EC`,
            borderRight: `${sidePad}px solid #F6F3EC`,
            borderBottom: `${bottomPad}px solid #F6F3EC`,
            boxShadow: "inset 0 0 24px rgba(0,0,0,0.28)",
          }}
        />
      </AbsoluteFill>
    );
  }

  if (stylePreset === "stamp_scallop") {
    const pad = Math.round(minSide * 0.036);
    const holeR = Math.max(8, Math.round(pad * 0.42));
    const step = holeR * 3.0;
    const cols = Math.ceil(width / step) + 1;
    const rows = Math.ceil(height / step) + 1;
    const maskId = `stamp-mask-${uid}`;

    return (
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <mask id={maskId}>
            <rect width={width} height={height} fill="white" />
            {/* Cut inner window */}
            <rect
              x={pad}
              y={pad}
              width={width - pad * 2}
              height={height - pad * 2}
              rx={4}
              fill="black"
            />
            {/* Perforated stamp scallops along all 4 outer edges */}
            {Array.from({ length: cols }).map((_, i) => (
              <React.Fragment key={`h-${i}`}>
                <circle cx={i * step} cy={0} r={holeR} fill="black" />
                <circle cx={i * step} cy={height} r={holeR} fill="black" />
              </React.Fragment>
            ))}
            {Array.from({ length: rows }).map((_, i) => (
              <React.Fragment key={`v-${i}`}>
                <circle cx={0} cy={i * step} r={holeR} fill="black" />
                <circle cx={width} cy={i * step} r={holeR} fill="black" />
              </React.Fragment>
            ))}
          </mask>
        </defs>
        <rect
          width={width}
          height={height}
          fill="#FAF6ED"
          mask={`url(#${maskId})`}
        />
        <rect
          x={pad}
          y={pad}
          width={width - pad * 2}
          height={height - pad * 2}
          fill="none"
          stroke="rgba(26, 22, 18, 0.2)"
          strokeWidth={2}
        />
      </svg>
    );
  }

  if (stylePreset === "doodle_torn_dark") {
    const pad = Math.round(minSide * 0.035);
    const cornerSize = Math.round(minSide * 0.18);
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {/* Double editorial hairline border */}
        <div
          style={{
            position: "absolute",
            inset: pad,
            border: "4px solid rgba(255,245,248,0.92)",
            boxShadow: "0 0 0 2px rgba(24,24,27,0.72)",
          }}
        />
        {/* Jagged dark torn-paper corner triangles */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0 }}
        >
          <polygon
            points={`0,0 ${cornerSize},0 ${cornerSize * 0.74},${cornerSize * 0.24} ${cornerSize * 0.34},${cornerSize * 0.52} 0,${cornerSize}`}
            fill="#141418"
          />
          <polygon
            points={`${width},0 ${width - cornerSize},0 ${width - cornerSize * 0.72},${cornerSize * 0.26} ${width - cornerSize * 0.32},${cornerSize * 0.55} ${width},${cornerSize}`}
            fill="#141418"
          />
          <polygon
            points={`0,${height} ${cornerSize},${height} ${cornerSize * 0.7},${height - cornerSize * 0.26} ${cornerSize * 0.28},${height - cornerSize * 0.56} 0,${height - cornerSize}`}
            fill="#141418"
          />
          <polygon
            points={`${width},${height} ${width - cornerSize},${height} ${width - cornerSize * 0.68},${height - cornerSize * 0.24} ${width - cornerSize * 0.3},${height - cornerSize * 0.52} ${width},${height - cornerSize}`}
            fill="#141418"
          />
        </svg>
      </AbsoluteFill>
    );
  }

  // crt_bezel: Curved retro CRT monitor housing
  const bezel = Math.round(minSide * 0.038);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          border: `${bezel}px solid #090A0D`,
          boxShadow:
            "inset 0 0 60px rgba(0,0,0,0.85), inset 0 0 0 2px rgba(255,255,255,0.12)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: bezel - 6,
          borderRadius: Math.round(minSide * 0.055),
          boxShadow: "0 0 0 40px #090A0D, inset 0 0 42px rgba(0,0,0,0.75)",
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Non-destructive post-FX & color grading wrapper for `MasterComposition`.
 * Backward-compatible: when `globalFx` and `colorGrade` are omitted or zero/"none",
 * renders `children` directly with zero extra overhead.
 */
export const GlobalOverlayLayer: React.FC<GlobalOverlayLayerProps> = ({
  globalFx,
  colorGrade = "none",
  beatFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const rawId = useId();
  const cleanId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const filmGrain = clamp01(globalFx?.filmGrain);
  const vignette = clamp01(globalFx?.vignette);
  const scanlines = clamp01(globalFx?.scanlines);
  const chromaticEdge = clamp01(globalFx?.chromaticEdge);
  const halftoneDots = clamp01(globalFx?.halftoneDots);
  const paperTexture = clamp01(globalFx?.paperTexture);
  const lightLeak: LightLeakPreset = globalFx?.lightLeak ?? "none";
  const goboShadow: GoboShadowPreset = globalFx?.goboShadow ?? "none";
  const particles: ParticlesPreset = globalFx?.particles ?? "none";
  const stopMotionFps: StopMotionFps = globalFx?.stopMotionFps ?? 60;
  const paperFoldCrease = clamp01(globalFx?.paperFoldCrease);
  const halftoneOverlay = clamp01(globalFx?.halftoneOverlay);
  const chromaticBeatBoost = clamp01(globalFx?.chromaticBeatBoost);
  const borderFrameStyle: BorderFrameStylePreset =
    globalFx?.borderFrameStyle ?? "none";
  const prismaticVignette = clamp01(globalFx?.prismaticVignette);
  const persistentPlayerBadge = globalFx?.persistentPlayerBadge;

  const hasColorGrade = colorGrade !== "none";
  const hasStopMotion = stopMotionFps < 60;
  const hasAnyFx =
    filmGrain > 0 ||
    vignette > 0 ||
    scanlines > 0 ||
    chromaticEdge > 0 ||
    halftoneDots > 0 ||
    paperTexture > 0 ||
    lightLeak !== "none" ||
    goboShadow !== "none" ||
    particles !== "none" ||
    hasStopMotion ||
    paperFoldCrease > 0 ||
    halftoneOverlay > 0 ||
    chromaticBeatBoost > 0 ||
    borderFrameStyle !== "none" ||
    prismaticVignette > 0 ||
    Boolean(persistentPlayerBadge);

  if (!hasColorGrade && !hasAnyFx) {
    return <>{children}</>;
  }

  const gradeFilter = COLOR_GRADE_FILTERS[colorGrade];
  const gradeTint = COLOR_GRADE_TINT[colorGrade];
  // 35mm organic film grain seed updates deterministically every 2 frames
  const grainSeed = (Math.floor(frame / 2) % 900) + 1;
  const grainFilterId = `gfx-grain-${cleanId}`;
  const paperFilterId = `gfx-paper-${cleanId}`;
  const htOverlayPatternId = `gfx-ht-ov-${cleanId}`;
  const htOverlayMaskId = `gfx-ht-mask-${cleanId}`;

  // Beat-boosted chromatic edge fringing (strictly deterministic via computeBeatPhysics)
  const beatState =
    chromaticBeatBoost > 0
      ? computeBeatPhysics(frame, fps, beatFrames)
      : null;
  const beatChromaBonus =
    beatState && beatState.dt <= 10
      ? chromaticBeatBoost * Math.exp(-beatState.dt / 3.2)
      : 0;
  const effectiveChromatic = Math.min(1.5, chromaticEdge + beatChromaBonus);

  const gradedContent = (
    <AbsoluteFill
      style={{
        filter: gradeFilter,
        willChange: gradeFilter ? "filter" : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* Graded Scene Stack (optionally wrapped in StopMotionWrapper when stopMotionFps < 60) */}
      {hasStopMotion ? (
        <StopMotionWrapper
          posterizeFps={stopMotionFps}
          lineBoilIntensity={0.28}
          tactileWobble={0.18}
        >
          {gradedContent}
        </StopMotionWrapper>
      ) : (
        gradedContent
      )}

      {/* Optional Color Grade Atmospheric Tint */}
      {gradeTint && (
        <AbsoluteFill
          style={{
            background: gradeTint.background,
            mixBlendMode: gradeTint.mixBlendMode,
            opacity: gradeTint.opacity,
            pointerEvents: "none",
          }}
        />
      )}

      {/* SVG Filters for Film Grain & Archival Paper Texture */}
      {(filmGrain > 0 || paperTexture > 0) && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            {filmGrain > 0 && (
              <filter id={grainFilterId}>
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.82"
                  numOctaves={2}
                  seed={grainSeed}
                  stitchTiles="stitch"
                />
                <feColorMatrix type="saturate" values="0" />
              </filter>
            )}
            {paperTexture > 0 && (
              <filter id={paperFilterId}>
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.58"
                  numOctaves={3}
                  seed={42}
                  stitchTiles="stitch"
                />
                <feColorMatrix type="saturate" values="0" />
              </filter>
            )}
          </defs>
        </svg>
      )}

      {/* 1. Paper Texture */}
      {paperTexture > 0 && (
        <AbsoluteFill
          style={{
            filter: `url(#${paperFilterId})`,
            backgroundColor: "rgba(240, 232, 214, 0.25)",
            mixBlendMode: "multiply",
            opacity: paperTexture * 0.42,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 2. Halftone Dots */}
      {halftoneDots > 0 && (
        <AbsoluteFill
          style={{
            backgroundImage:
              "radial-gradient(rgba(18, 16, 14, 0.55) 1.25px, transparent 1.25px)",
            backgroundSize: "9px 9px",
            mixBlendMode: "multiply",
            opacity: halftoneDots * 0.35,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 3. Gobo Organic Shadows */}
      <GoboShadowOverlay preset={goboShadow} frame={frame} fps={fps} />

      {/* 4. Deterministic Particles */}
      <ParticlesOverlay
        preset={particles}
        frame={frame}
        fps={fps}
        width={width}
        height={height}
      />

      {/* 5. Light Leaks (screen blend) */}
      {lightLeak === "prismatic_vignette" ? (
        <PrismaticRainbowVignette intensity={0.82} />
      ) : (
        <LightLeakOverlay preset={lightLeak} frame={frame} fps={fps} />
      )}

      {/* 5b. Dedicated Prismatic Rainbow Vignette slider */}
      {prismaticVignette > 0 && lightLeak !== "prismatic_vignette" && (
        <PrismaticRainbowVignette intensity={prismaticVignette} />
      )}

      {/* 6. CRT Scanlines */}
      {scanlines > 0 && (
        <AbsoluteFill
          style={{
            backgroundImage:
              "repeating-linear-gradient(to bottom, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1.5px, transparent 1.5px, transparent 4px)",
            opacity: scanlines * 0.48,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 7. Chromatic Lens Edge Fringing (+ Beat Boost) */}
      {effectiveChromatic > 0 && (
        <AbsoluteFill
          style={{
            boxShadow: `inset ${(effectiveChromatic * 14).toFixed(1)}px 0 ${(effectiveChromatic * 28).toFixed(1)}px rgba(255, 32, 72, ${Math.min(0.65, effectiveChromatic * 0.34).toFixed(3)}), inset -${(effectiveChromatic * 14).toFixed(1)}px 0 ${(effectiveChromatic * 28).toFixed(1)}px rgba(0, 224, 255, ${Math.min(0.65, effectiveChromatic * 0.34).toFixed(3)})`,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}

      {/* 7b. Paper Fold Crease (Center Horizontal & Vertical Cross-Fold) */}
      {paperFoldCrease > 0 && (
        <AbsoluteFill
          style={{
            opacity: paperFoldCrease,
            backgroundImage: `
              linear-gradient(to bottom, transparent 48.8%, rgba(28, 22, 16, 0.24) 49.7%, rgba(255, 252, 245, 0.45) 50.2%, rgba(28, 22, 16, 0.14) 50.9%, transparent 52%),
              linear-gradient(to right, transparent 48.6%, rgba(28, 22, 16, 0.2) 49.6%, rgba(255, 252, 245, 0.38) 50.2%, rgba(28, 22, 16, 0.12) 50.9%, transparent 52%)
            `,
            mixBlendMode: "multiply",
            pointerEvents: "none",
          }}
        />
      )}

      {/* 7c. Comic Edge Halftone Overlay (Radially Masked Around Vignette) */}
      {halftoneOverlay > 0 && (
        <svg
          width={width}
          height={height}
          style={{
            position: "absolute",
            inset: 0,
            opacity: halftoneOverlay * 0.62,
            mixBlendMode: "multiply",
            pointerEvents: "none",
          }}
        >
          <defs>
            <pattern
              id={htOverlayPatternId}
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(26)"
            >
              <circle cx="4" cy="4" r="2.8" fill="#141210" />
              <circle cx="11" cy="11" r="1.8" fill="#141210" />
            </pattern>
            <radialGradient id={`${htOverlayMaskId}-grad`} cx="50%" cy="50%" r="62%">
              <stop offset="0%" stopColor="black" />
              <stop offset="56%" stopColor="black" />
              <stop offset="100%" stopColor="white" />
            </radialGradient>
            <mask id={htOverlayMaskId}>
              <rect width={width} height={height} fill={`url(#${htOverlayMaskId}-grad)`} />
            </mask>
          </defs>
          <rect
            width={width}
            height={height}
            fill={`url(#${htOverlayPatternId})`}
            mask={`url(#${htOverlayMaskId})`}
          />
        </svg>
      )}

      {/* 8. 35mm Film Grain */}
      {filmGrain > 0 && (
        <AbsoluteFill
          style={{
            filter: `url(#${grainFilterId})`,
            mixBlendMode: "overlay",
            opacity: filmGrain * 0.36,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 9. Radial Vignette */}
      {vignette > 0 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) ${(54 - vignette * 14).toFixed(1)}%, rgba(0,0,0,${(vignette * 0.78).toFixed(3)}) 100%)`,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 10. Tactile Border Frame Style */}
      <BorderFrameOverlay
        stylePreset={borderFrameStyle}
        width={width}
        height={height}
        frame={frame}
        fps={fps}
        uid={cleanId}
      />

      {/* 11. Persistent Music / Social Player Badge */}
      {persistentPlayerBadge && (
        <PersistentPlayerBadgeOverlay
          title={persistentPlayerBadge.title}
          handle={persistentPlayerBadge.handle}
          accentColor={persistentPlayerBadge.accentColor}
        />
      )}
    </AbsoluteFill>
  );
};
