import React, { useId } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

export type ProceduralBgStyle =
  | "notebook_lined"
  | "blueprint_grid"
  | "comic_sunburst"
  | "halftone_radial"
  | "crumpled_kraft";

export interface ProceduralBackgroundProps {
  bgStyle: ProceduralBgStyle;
  /** Primary background / ray / paper color */
  primaryColor?: string;
  /** Secondary ray / grid line / halftone dot color */
  secondaryColor?: string;
  /** Optional accent color (e.g. notebook red margin or starburst highlight) */
  accentColor?: string;
  /** Number of sunburst rays for `comic_sunburst` (default 18) */
  rayCount?: number;
  /** Rotation speed in degrees per second for `comic_sunburst` (default 8) */
  spinDegPerSec?: number;
  /** Subtle grain/texture strength 0..1 (default 0.35) */
  grainOpacity?: number;
}

/**
 * 100% Procedural Vector/Texture 60fps Backgrounds — zero heavy image assets needed.
 * Presets: `notebook_lined`, `blueprint_grid`, `comic_sunburst`, `halftone_radial`, `crumpled_kraft`.
 */
export const ProceduralBackground: React.FC<ProceduralBackgroundProps> = ({
  bgStyle,
  primaryColor,
  secondaryColor,
  accentColor,
  rayCount = 18,
  spinDegPerSec = 8,
  grainOpacity = 0.35,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const grainId = `proc-bg-grain-${uid}`;
  const halftoneId = `proc-bg-ht-${uid}`;

  const t = frame / Math.max(1, fps);
  const safeGrain = Math.max(0, Math.min(1, grainOpacity));

  if (bgStyle === "notebook_lined") {
    const paperBg = primaryColor ?? "#F7F1E3";
    const lineColor = secondaryColor ?? "rgba(96, 134, 186, 0.34)";
    const marginRed = accentColor ?? "rgba(218, 72, 72, 0.52)";
    const lineSpacing = Math.max(44, Math.round(height / 28));
    const marginX = Math.round(width * 0.13);
    const holeX = Math.round(width * 0.055);
    const holeCount = Math.max(3, Math.round(height / 360));

    return (
      <AbsoluteFill style={{ backgroundColor: paperBg, overflow: "hidden" }}>
        {/* Horizontal Ruled Notebook Lines */}
        <AbsoluteFill
          style={{
            backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent ${lineSpacing - 2}px, ${lineColor} ${lineSpacing - 2}px, ${lineColor} ${lineSpacing}px)`,
            backgroundPosition: `0 ${Math.round(lineSpacing * 1.4)}px`,
          }}
        />

        {/* Thin Double Red Margin Line on Left */}
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: marginX,
            width: 2,
            backgroundColor: marginRed,
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: marginX + 6,
            width: 1,
            backgroundColor: marginRed,
            opacity: 0.55,
          }}
        />

        {/* Punched Binder Holes on Left Edge */}
        {Array.from({ length: holeCount }).map((_, i) => {
          const yPct = ((i + 0.65) / holeCount) * 100;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: holeX,
                top: `${yPct.toFixed(1)}%`,
                width: 34,
                height: 34,
                borderRadius: "50%",
                backgroundColor: "#201D1A",
                transform: "translate(-50%, -50%)",
                boxShadow:
                  "inset 3px 4px 8px rgba(0,0,0,0.65), 0 0 0 3px rgba(255,255,255,0.45)",
              }}
            />
          );
        })}

        {/* Vertical Paper Fold / Torn Spine Crease in Center */}
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: "50%",
            width: 26,
            transform: "translateX(-50%)",
            background:
              "linear-gradient(to right, rgba(40,30,18,0) 0%, rgba(40,30,18,0.11) 46%, rgba(255,255,255,0.42) 52%, rgba(40,30,18,0.08) 60%, rgba(40,30,18,0) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Subtle Paper Grain */}
        {safeGrain > 0 && (
          <>
            <svg width={0} height={0} style={{ position: "absolute" }}>
              <defs>
                <filter id={grainId}>
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.65"
                    numOctaves={3}
                    seed={12}
                    stitchTiles="stitch"
                  />
                  <feColorMatrix type="saturate" values="0" />
                </filter>
              </defs>
            </svg>
            <AbsoluteFill
              style={{
                filter: `url(#${grainId})`,
                mixBlendMode: "multiply",
                opacity: safeGrain * 0.24,
                pointerEvents: "none",
              }}
            />
          </>
        )}
      </AbsoluteFill>
    );
  }

  if (bgStyle === "blueprint_grid") {
    const bg = primaryColor ?? "#123C73";
    const line = secondaryColor ?? "rgba(218, 238, 255, 0.22)";
    const majorLine = accentColor ?? "rgba(218, 238, 255, 0.42)";
    const minorStep = 36;
    const majorStep = minorStep * 4;

    return (
      <AbsoluteFill style={{ backgroundColor: bg, overflow: "hidden" }}>
        {/* Minor + Major Technical Grid */}
        <AbsoluteFill
          style={{
            backgroundImage: `
              linear-gradient(to right, ${majorLine} 1.5px, transparent 1.5px),
              linear-gradient(to bottom, ${majorLine} 1.5px, transparent 1.5px),
              linear-gradient(to right, ${line} 1px, transparent 1px),
              linear-gradient(to bottom, ${line} 1px, transparent 1px)
            `,
            backgroundSize: `${majorStep}px ${majorStep}px, ${majorStep}px ${majorStep}px, ${minorStep}px ${minorStep}px, ${minorStep}px ${minorStep}px`,
            backgroundPosition: `${(t * 6).toFixed(1)}px ${(t * 4).toFixed(1)}px`,
          }}
        />

        {/* Subtle Radial Paper Vignette & Grain */}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.28) 100%)",
            pointerEvents: "none",
          }}
        />
        {safeGrain > 0 && (
          <>
            <svg width={0} height={0} style={{ position: "absolute" }}>
              <defs>
                <filter id={grainId}>
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.72"
                    numOctaves={2}
                    seed={29}
                    stitchTiles="stitch"
                  />
                  <feColorMatrix type="saturate" values="0" />
                </filter>
              </defs>
            </svg>
            <AbsoluteFill
              style={{
                filter: `url(#${grainId})`,
                mixBlendMode: "overlay",
                opacity: safeGrain * 0.28,
                pointerEvents: "none",
              }}
            />
          </>
        )}
      </AbsoluteFill>
    );
  }

  if (bgStyle === "comic_sunburst") {
    const colA = primaryColor ?? "#FF542E";
    const colB = secondaryColor ?? "#FFD447";
    const dotCol = accentColor ?? "rgba(18, 12, 10, 0.24)";
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.hypot(width, height) * 0.85;
    const safeRays = Math.max(6, Math.min(48, Math.round(rayCount)));
    const stepRad = (Math.PI * 2) / (safeRays * 2);
    const spinDeg = (t * spinDegPerSec) % 360;

    return (
      <AbsoluteFill style={{ backgroundColor: colA, overflow: "hidden" }}>
        <svg
          width={width}
          height={height}
          style={{ position: "absolute", inset: 0 }}
        >
          <defs>
            <pattern
              id={halftoneId}
              width="18"
              height="18"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(24)"
            >
              <circle cx="5" cy="5" r="3.4" fill={dotCol} />
              <circle cx="14" cy="14" r="2.2" fill={dotCol} />
            </pattern>
            <radialGradient id={`${uid}-ht-mask`} cx="50%" cy="50%" r="65%">
              <stop offset="0%" stopColor="white" stopOpacity="0.15" />
              <stop offset="55%" stopColor="white" stopOpacity="0.55" />
              <stop offset="100%" stopColor="white" stopOpacity="0.95" />
            </radialGradient>
            <mask id={`${uid}-mask`}>
              <rect width={width} height={height} fill={`url(#${uid}-ht-mask)`} />
            </mask>
          </defs>

          {/* Rotating Sunburst Wedges */}
          <g transform={`rotate(${spinDeg.toFixed(2)} ${cx} ${cy})`}>
            {Array.from({ length: safeRays }).map((_, i) => {
              const a1 = i * 2 * stepRad;
              const a2 = a1 + stepRad;
              const x1 = cx + Math.cos(a1) * radius;
              const y1 = cy + Math.sin(a1) * radius;
              const x2 = cx + Math.cos(a2) * radius;
              const y2 = cy + Math.sin(a2) * radius;
              return (
                <polygon
                  key={i}
                  points={`${cx},${cy} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
                  fill={colB}
                />
              );
            })}
          </g>

          {/* Radial Gradient Halftone Dots Overlay */}
          <rect
            width={width}
            height={height}
            fill={`url(#${halftoneId})`}
            mask={`url(#${uid}-mask)`}
          />
        </svg>
      </AbsoluteFill>
    );
  }

  if (bgStyle === "halftone_radial") {
    const bg = primaryColor ?? "#FFF2CC";
    const dotCol = secondaryColor ?? "#FF6B9D";
    const centerGlow = accentColor ?? "#FFFFFF";
    const cols = 18;
    const rows = Math.round((height / Math.max(1, width)) * cols);
    const cellW = width / cols;
    const cellH = height / rows;
    const maxDist = Math.hypot(width / 2, height / 2);

    return (
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 50%, ${centerGlow} 0%, ${bg} 72%)`,
          overflow: "hidden",
        }}
      >
        <svg
          width={width}
          height={height}
          style={{ position: "absolute", inset: 0 }}
        >
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const x = (c + 0.5) * cellW + (r % 2 === 0 ? 0 : cellW * 0.25);
              const y = (r + 0.5) * cellH;
              const distNorm = Math.min(
                1,
                Math.hypot(x - width / 2, y - height / 2) / maxDist
              );
              // Dots grow progressively larger toward canvas edges with gentle breathing
              const pulse = 1 + Math.sin(t * 2.1 - distNorm * 4.5) * 0.1;
              const dotR = Math.max(
                1.2,
                (distNorm * distNorm * Math.min(cellW, cellH) * 0.44) * pulse
              );
              return (
                <circle
                  key={`${r}-${c}`}
                  cx={x.toFixed(1)}
                  cy={y.toFixed(1)}
                  r={dotR.toFixed(2)}
                  fill={dotCol}
                  opacity={(0.22 + distNorm * 0.65).toFixed(2)}
                />
              );
            })
          )}
        </svg>
      </AbsoluteFill>
    );
  }

  // crumpled_kraft: Warm archival kraft / crumpled vintage paper
  const kraftBg = primaryColor ?? "#DFCBAE";
  const creaseColor = secondaryColor ?? "rgba(74, 52, 32, 0.22)";

  return (
    <AbsoluteFill style={{ backgroundColor: kraftBg, overflow: "hidden" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id={grainId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.025 0.032"
              numOctaves={4}
              seed={77}
              result="CRUMPLE"
            />
            <feDiffuseLighting
              in="CRUMPLE"
              lightingColor="#FFF6E5"
              surfaceScale={3.4}
            >
              <feDistantLight azimuth={38} elevation={52} />
            </feDiffuseLighting>
          </filter>
        </defs>
      </svg>

      {/* Crumpled Paper Fiber Lighting */}
      <AbsoluteFill
        style={{
          filter: `url(#${grainId})`,
          mixBlendMode: "multiply",
          opacity: 0.48 + safeGrain * 0.25,
          pointerEvents: "none",
        }}
      />

      {/* Organic Fold Crease Lines */}
      <AbsoluteFill
        style={{
          backgroundImage: `
            linear-gradient(112deg, transparent 42%, ${creaseColor} 42.6%, rgba(255,250,240,0.35) 43.2%, transparent 44%),
            linear-gradient(24deg, transparent 61%, ${creaseColor} 61.5%, rgba(255,250,240,0.3) 62%, transparent 62.8%),
            linear-gradient(178deg, transparent 49.4%, ${creaseColor} 50%, rgba(255,250,240,0.32) 50.5%, transparent 51.3%)
          `,
          pointerEvents: "none",
        }}
      />

      {/* Warm Newsprint Edge Vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 48%, rgba(255,248,234,0.16) 0%, rgba(68,46,24,0.28) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
