import React, { useId } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CloudSkyStyle, CuratedFont } from "../schema";
import { useCuratedFont } from "../typography/fonts";

export interface CloudTextFXProps {
  text: string;
  font?: CuratedFont;
  maxWidth: number;
  maxFontSize?: number;
  minFontSize?: number;
  cloudTintColor?: string;
  cloudShadowColor?: string;
  puffiness?: number;
  atFrame?: number;
  align?: "left" | "center" | "right";
  style?: React.CSSProperties;
}

function safePositive(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function estimateCloudFontSize(
  text: string,
  maxWidth: number,
  maxFontSize: number,
  minFontSize: number
): number {
  const safeMaxW = safePositive(maxWidth, 820);
  const safeMaxF = safePositive(maxFontSize, 168);
  const safeMinF = Math.min(safeMaxF, safePositive(minFontSize, 42));
  const lines = text.split("\n");
  const longest = Math.max(1, ...lines.map((l) => l.trim().length));
  // Cloud/bubble fonts are wider + displacement adds ~14% horizontal puff
  const widthFactor = 0.68;
  const computed = Math.floor((safeMaxW * 0.86) / (longest * widthFactor));
  return Math.max(safeMinF, Math.min(safeMaxF, computed));
}

/**
 * Multi-layer Volumetric 3D Cloud Typography (`CloudTextFX`):
 * Combines SVG `feTurbulence` + `feDisplacementMap` (organic evolving cotton edges),
 * `feMorphology` dilate (fluffy cumulus puffiness), cool slate-blue inner bottom volume shadow,
 * bright top sunlit rim highlight, and outer misty atmospheric halo.
 */
export const CloudTextFX: React.FC<CloudTextFXProps> = ({
  text,
  font = "Bagel Fat One",
  maxWidth,
  maxFontSize = 172,
  minFontSize = 44,
  cloudTintColor = "#FFFFFF",
  cloudShadowColor = "#7C93C3",
  puffiness = 1.15,
  atFrame = 0,
  align = "center",
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fontFamily = useCuratedFont(font);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const localFrame = frame - atFrame;
  if (localFrame < 0) return null;

  const enterSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.9 },
  });

  const t = localFrame / Math.max(1, fps);
  const safePuff = Math.max(0.2, Math.min(2.5, safePositive(puffiness, 1.15)));
  const fontSize = estimateCloudFontSize(text, maxWidth, maxFontSize, minFontSize);

  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  const safeLines = lines.length > 0 ? lines : [text];
  const lineHeight = fontSize * 1.18;

  // Generous SVG canvas padding so displacement + mist glow NEVER clip!
  const padX = Math.round(fontSize * 0.55);
  const padY = Math.round(fontSize * 0.48);
  const svgW = Math.max(320, Math.round(safePositive(maxWidth, 860) + padX * 2));
  const svgH = Math.max(180, Math.round(safeLines.length * lineHeight + padY * 2));

  // Subtle living cloud turbulence drift (deterministic per frame)
  const baseFreqX = (0.018 + Math.sin(t * 0.65) * 0.0022).toFixed(4);
  const baseFreqY = (0.024 + Math.cos(t * 0.55) * 0.0022).toFixed(4);
  const dispScale = (fontSize * 0.145 * safePuff).toFixed(2);
  const dilateRadius = Math.max(1.2, Math.min(10, fontSize * 0.032 * safePuff)).toFixed(2);
  const mistBlur = Math.max(4, fontSize * 0.12 * safePuff).toFixed(2);
  const shadowOffsetY = Math.max(4, fontSize * 0.075).toFixed(1);

  const driftY = Math.sin(t * 1.6) * 6;
  const enterScale = interpolate(enterSpring, [0, 1], [0.84, 1]);
  const enterOpacity = interpolate(enterSpring, [0, 0.65], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const anchorX =
    align === "left" ? padX : align === "right" ? svgW - padX : svgW / 2;
  const textAnchor =
    align === "left" ? "start" : align === "right" ? "end" : "middle";

  const bodyFilterId = `cloud_body_${uid}`;
  const shadowFilterId = `cloud_shadow_${uid}`;
  const mistFilterId = `cloud_mist_${uid}`;
  const gradId = `cloud_grad_${uid}`;

  return (
    <div
      style={{
        width: safePositive(maxWidth, 860),
        display: "flex",
        justifyContent:
          align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
        alignItems: "center",
        overflow: "visible",
        opacity: enterOpacity,
        transform: `translate3d(0px, ${(driftY + (1 - enterSpring) * 28).toFixed(
          2
        )}px, 0px) scale(${enterScale.toFixed(4)})`,
        ...style,
      }}
    >
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        style={{
          overflow: "visible",
          maxWidth: "100%",
          height: "auto",
          display: "block",
        }}
      >
        <defs>
          {/* Vertical volumetric cumulus light gradient: bright sunlit top -> cool soft blue belly */}
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="56%" stopColor={cloudTintColor} stopOpacity="0.98" />
            <stop offset="100%" stopColor={cloudShadowColor} stopOpacity="0.92" />
          </linearGradient>

          {/* Outer atmospheric mist halo */}
          <filter id={mistFilterId} x="-35%" y="-35%" width="170%" height="170%">
            <feMorphology operator="dilate" radius={dilateRadius} in="SourceAlpha" result="fat" />
            <feGaussianBlur in="fat" stdDeviation={mistBlur} result="glow" />
            <feFlood floodColor="#FFFFFF" floodOpacity="0.72" result="whiteMist" />
            <feComposite in="whiteMist" in2="glow" operator="in" />
          </filter>

          {/* Deep volumetric 3D cloud underside shadow */}
          <filter id={shadowFilterId} x="-30%" y="-30%" width="160%" height="170%">
            <feMorphology operator="dilate" radius={dilateRadius} in="SourceGraphic" result="puffed" />
            <feTurbulence
              type="fractalNoise"
              baseFrequency={`${baseFreqX} ${baseFreqY}`}
              numOctaves={4}
              seed={7}
              result="noise"
            />
            <feDisplacementMap
              in="puffed"
              in2="noise"
              scale={dispScale}
              xChannelSelector="R"
              yChannelSelector="G"
              result="warped"
            />
            <feGaussianBlur in="warped" stdDeviation={(fontSize * 0.045).toFixed(2)} />
          </filter>

          {/* Main fluffy cumulus cotton text filter */}
          <filter id={bodyFilterId} x="-30%" y="-30%" width="160%" height="160%">
            <feMorphology
              operator="dilate"
              radius={(Number(dilateRadius) * 0.72).toFixed(2)}
              in="SourceGraphic"
              result="dilated"
            />
            <feTurbulence
              type="fractalNoise"
              baseFrequency={`${baseFreqX} ${baseFreqY}`}
              numOctaves={5}
              seed={19}
              result="cloudNoise"
            />
            <feDisplacementMap
              in="dilated"
              in2="cloudNoise"
              scale={(Number(dispScale) * 0.85).toFixed(2)}
              xChannelSelector="R"
              yChannelSelector="G"
              result="fluffy"
            />
            {/* Soft feathery cotton edge + keep interior luminous */}
            <feGaussianBlur in="fluffy" stdDeviation="1.4" result="softEdge" />
            <feMerge>
              <feMergeNode in="softEdge" />
              <feMergeNode in="fluffy" />
            </feMerge>
          </filter>
        </defs>

        {safeLines.map((line, i) => {
          const yPos = padY + fontSize * 0.86 + i * lineHeight;
          const commonProps = {
            x: anchorX,
            y: yPos,
            textAnchor,
            fontFamily,
            fontSize,
            fontWeight: 800,
            letterSpacing: "0.015em",
          } as const;

          return (
            <g key={i}>
              {/* Layer 1: Atmospheric mist halo */}
              <text {...commonProps} fill="#FFFFFF" filter={`url(#${mistFilterId})`} opacity={0.78}>
                {line}
              </text>

              {/* Layer 2: Cool 3D cumulus underbelly shadow */}
              <text
                {...commonProps}
                y={yPos + Number(shadowOffsetY)}
                fill={cloudShadowColor}
                filter={`url(#${shadowFilterId})`}
                opacity={0.72}
              >
                {line}
              </text>

              {/* Layer 3: Sculpted fluffy cloud cotton body */}
              <text {...commonProps} fill={`url(#${gradId})`} filter={`url(#${bodyFilterId})`}>
                {line}
              </text>

              {/* Layer 4: Sunlit top specular highlight for crisp legibility & 3D depth */}
              <text
                {...commonProps}
                y={yPos - Math.max(2, fontSize * 0.024)}
                fill="#FFFFFF"
                opacity={0.74}
                style={{ filter: "blur(1.2px)" }}
              >
                {line}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export interface VolumetricSkyBackdropProps {
  skyStyle?: CloudSkyStyle;
  showSunbeams?: boolean;
  showCloudBirds?: boolean;
  topColorOverride?: string;
  bottomColorOverride?: string;
}

const SKY_PALETTES: Record<CloudSkyStyle, { top: string; mid: string; bottom: string; mist: string }> = {
  cobalt_dream: {
    top: "#0A2A74",
    mid: "#2C73D2",
    bottom: "#9CD2FF",
    mist: "#E6F4FF",
  },
  sunset_peach: {
    top: "#2D3B7A",
    mid: "#A27BB8",
    bottom: "#F6BEAA",
    mist: "#FFE8DF",
  },
  twilight_lavender: {
    top: "#181C4B",
    mid: "#5856A8",
    bottom: "#C9B6F2",
    mist: "#EFE7FF",
  },
  morning_pastel: {
    top: "#4B8CE8",
    mid: "#8BC6FC",
    bottom: "#F7D9E3",
    mist: "#FFFFFF",
  },
};

export const VolumetricSkyBackdrop: React.FC<VolumetricSkyBackdropProps> = ({
  skyStyle = "cobalt_dream",
  showSunbeams = true,
  showCloudBirds = true,
  topColorOverride,
  bottomColorOverride,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / Math.max(1, fps);
  const pal = SKY_PALETTES[skyStyle] ?? SKY_PALETTES.cobalt_dream;

  const topColor = topColorOverride ?? pal.top;
  const bottomColor = bottomColorOverride ?? pal.bottom;

  const cloudBanks = [
    { xPct: -10, yPct: 76, w: 620, h: 240, speed: 18, opacity: 0.78 },
    { xPct: 38, yPct: 80, w: 700, h: 260, speed: -14, opacity: 0.85 },
    { xPct: 70, yPct: 72, w: 560, h: 220, speed: 12, opacity: 0.72 },
    { xPct: 14, yPct: 12, w: 460, h: 150, speed: 9, opacity: 0.36 },
    { xPct: 68, yPct: 18, w: 500, h: 165, speed: -11, opacity: 0.32 },
  ];

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${topColor} 0%, ${pal.mid} 52%, ${bottomColor} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Diagonal heavenly sunbeams */}
      {showSunbeams && (
        <AbsoluteFill
          style={{
            background: `conic-gradient(from ${(-25 + Math.sin(t * 0.4) * 4).toFixed(
              2
            )}deg at 50% -10%, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.18) 16deg, rgba(255,255,255,0) 34deg, rgba(255,255,255,0.14) 52deg, rgba(255,255,255,0) 74deg, rgba(255,255,255,0.2) 96deg, rgba(255,255,255,0) 122deg)`,
            mixBlendMode: "screen",
            opacity: 0.75,
          }}
        />
      )}

      {/* Drifting fluffy cloud banks */}
      {cloudBanks.map((bank, idx) => {
        const dx = Math.sin(t * 0.35 + idx * 1.4) * 42 + t * bank.speed;
        const wrappedX = ((bank.xPct / 100) * width + dx + width * 0.35) % (width * 1.35) - width * 0.25;
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: wrappedX,
              top: (bank.yPct / 100) * height,
              width: bank.w,
              height: bank.h,
              borderRadius: "50%",
              background: `radial-gradient(ellipse at 50% 42%, ${pal.mist} 0%, rgba(255,255,255,0.68) 46%, rgba(255,255,255,0) 76%)`,
              filter: "blur(18px)",
              opacity: bank.opacity,
            }}
          />
        );
      })}

      {/* Distant white soaring birds / doves */}
      {showCloudBirds && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          {[0, 1, 2, 3].map((bIdx) => {
            const bx = ((width * (0.18 + bIdx * 0.2) + t * (28 + bIdx * 8)) % (width + 120)) - 60;
            const by = height * (0.2 + (bIdx % 2) * 0.08) + Math.sin(t * 2.2 + bIdx) * 16;
            const flap = Math.sin(t * 7.5 + bIdx * 1.7) * 10;
            const s = 0.72 + (bIdx % 3) * 0.2;
            return (
              <path
                key={bIdx}
                d={`M ${(bx - 24 * s).toFixed(1)} ${(by + flap * s).toFixed(
                  1
                )} Q ${(bx - 10 * s).toFixed(1)} ${(by - 12 * s).toFixed(
                  1
                )} ${bx.toFixed(1)} ${by.toFixed(1)} Q ${(bx + 10 * s).toFixed(
                  1
                )} ${(by - 12 * s).toFixed(1)} ${(bx + 24 * s).toFixed(1)} ${(
                  by +
                  flap * s
                ).toFixed(1)}`}
                fill="none"
                stroke="rgba(255,255,255,0.78)"
                strokeWidth={2.8 * s}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};
