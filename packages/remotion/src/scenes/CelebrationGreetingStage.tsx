import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { EASING_EXPO_OUT, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneCelebrationGreetingStage } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

interface MoodPalette {
  bg: string;
  glow: string;
  ink: string;
  subInk: string;
  accent: string;
  frameBorder: string;
  ornament: string;
}

const MOOD_PALETTES: Record<
  SceneCelebrationGreetingStage["props"]["mood"],
  MoodPalette
> = {
  warm_festive: {
    bg: "#1D1412",
    glow: "radial-gradient(ellipse at 50% 34%, rgba(235, 168, 92, 0.28), rgba(29, 20, 18, 0.96) 72%)",
    ink: "#FAF1E2",
    subInk: "#D9C3A8",
    accent: "#E2A652",
    frameBorder: "#D9A45B",
    ornament: "rgba(226, 166, 82, 0.42)",
  },
  minimal_luxury: {
    bg: "#F3EDE2",
    glow: "radial-gradient(ellipse at 50% 30%, rgba(255, 250, 240, 0.8), rgba(232, 222, 206, 0.95) 75%)",
    ink: "#1E1A16",
    subInk: "#6F6458",
    accent: "#9C7346",
    frameBorder: "#B99A72",
    ornament: "rgba(156, 115, 70, 0.34)",
  },
  pastel_playful: {
    bg: "#F8EEF2",
    glow: "radial-gradient(ellipse at 32% 28%, rgba(255, 198, 224, 0.55), transparent 60%), radial-gradient(ellipse at 72% 72%, rgba(196, 226, 255, 0.52), transparent 62%)",
    ink: "#261E2B",
    subInk: "#71627A",
    accent: "#D95D89",
    frameBorder: "#FFFFFF",
    ornament: "rgba(217, 93, 137, 0.36)",
  },
};

function getFrameStyle(
  shape: SceneCelebrationGreetingStage["props"]["frameShape"],
  borderColor: string
): React.CSSProperties {
  switch (shape) {
    case "arch":
      return {
        borderRadius: "999px 999px 22px 22px",
        border: `3px solid ${borderColor}`,
      };
    case "oval":
      return {
        borderRadius: "50%",
        border: `3px solid ${borderColor}`,
      };
    case "rounded_card":
      return {
        borderRadius: 30,
        border: `3px solid ${borderColor}`,
      };
    case "stamp_scallop":
      return {
        borderRadius: 12,
        padding: 14,
        backgroundColor: "#FAF6EE",
        border: `2px dashed ${borderColor}`,
      };
  }
}

export const CelebrationGreetingStage: React.FC<{
  props: SceneCelebrationGreetingStage["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const monoFont = useCuratedFont("JetBrains Mono");

  const palette = MOOD_PALETTES[props.mood] ?? MOOD_PALETTES.warm_festive;
  const badgeTop = context.slots.texts[props.badgeTopSlot] || "2026 EDITION";
  const mainTitle =
    context.slots.texts[props.mainTitleSlot] || "Warmest Wishes";
  const subtitle =
    context.slots.texts[props.subtitleSlot] || "Celebrating every moment together.";

  const photos = props.photoSlots
    .slice(0, 4)
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));

  const isLandscape = width > height;
  const minSide = Math.min(width, height);
  const t = frame / Math.max(1, fps);

  const badgePop = spring({ frame, fps, config: SPRING_ELASTIC_CONFIG });
  const titleMask = interpolate(frame, [8, 34], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const subPop = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 16, stiffness: 150 },
  });
  const framePop = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 16, stiffness: 135, mass: 0.75 },
  });
  const lineDraw = interpolate(frame, [4, 38], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const mainFrameW = isLandscape
    ? Math.round(minSide * 0.56)
    : Math.round(minSide * 0.58);
  const mainFrameH =
    props.frameShape === "oval"
      ? Math.round(mainFrameW * 1.18)
      : Math.round(mainFrameW * 1.16);

  const frameStyle = getFrameStyle(props.frameShape, palette.frameBorder);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: palette.bg,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Soft Layered Mood Lighting */}
      <AbsoluteFill style={{ background: palette.glow, pointerEvents: "none" }} />

      {/* Minimalist Architectural Vector Hairline Frame & Corner Filigree (Zero Tacky Emojis) */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <rect
          x={44}
          y={44}
          width={width - 88}
          height={height - 88}
          rx={18}
          fill="none"
          stroke={palette.ornament}
          strokeWidth={1.5}
          strokeDasharray={2 * (width + height)}
          strokeDashoffset={2 * (width + height) * (1 - lineDraw)}
        />
        {/* Thin Minimal Horizon Divider Rays */}
        <line
          x1={width * 0.14}
          y1={96}
          x2={width * (0.14 + 0.18 * lineDraw)}
          y2={96}
          stroke={palette.ornament}
          strokeWidth={1.5}
        />
        <line
          x1={width * 0.86}
          y1={96}
          x2={width * (0.86 - 0.18 * lineDraw)}
          y2={96}
          stroke={palette.ornament}
          strokeWidth={1.5}
        />
      </svg>

      {/* Main Responsive Stage */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          width: "86%",
          height: "84%",
          display: "flex",
          flexDirection: isLandscape ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          gap: Math.round(minSide * 0.048),
        }}
      >
        {/* Photo Showcase Frame (Arch / Oval / Rounded / Stamp Scallop) */}
        <div
          style={{
            position: "relative",
            width: mainFrameW,
            height: mainFrameH,
            flexShrink: 0,
            opacity: framePop,
            transform: `translate3d(0, ${(interpolate(framePop, [0, 1], [34, 0]) + Math.sin(t * 1.1) * 5).toFixed(1)}px, 0) scale(${interpolate(framePop, [0, 1], [0.92, 1]).toFixed(4)})`,
            boxShadow: "0 32px 72px rgba(0, 0, 0, 0.28)",
            ...frameStyle,
            overflow: "hidden",
            willChange: "transform, opacity",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              borderRadius:
                props.frameShape === "stamp_scallop" ? 6 : undefined,
              overflow: "hidden",
              display: "grid",
              gridTemplateColumns: photos.length >= 2 ? "1fr 1fr" : "1fr",
              gridTemplateRows: photos.length >= 3 ? "1fr 1fr" : "1fr",
              gap: photos.length > 1 ? 4 : 0,
            }}
          >
            {(photos.length > 0 ? photos : [""]).map((url, idx) => (
              <div
                key={idx}
                style={{
                  width: "100%",
                  height: "100%",
                  overflow: "hidden",
                  gridColumn:
                    photos.length === 3 && idx === 0 ? "span 2" : undefined,
                }}
              >
                {url ? (
                  <Img
                    src={url}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      transform: `scale(${(1.03 + Math.sin(t * 0.7 + idx) * 0.025).toFixed(4)})`,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      background: `linear-gradient(145deg, ${palette.accent}55, ${palette.bg})`,
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Layered Display Typography Column */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: isLandscape ? "flex-start" : "center",
            textAlign: isLandscape ? "left" : "center",
            maxWidth: isLandscape ? "48%" : "92%",
            gap: 16,
          }}
        >
          {/* Minimal Top Date / Occasion Pill */}
          <div
            style={{
              padding: "8px 20px",
              borderRadius: 999,
              border: `1px solid ${palette.accent}`,
              fontFamily: monoFont,
              fontSize: Math.round(minSide * 0.018),
              fontWeight: 700,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: palette.accent,
              opacity: badgePop,
              transform: `translate3d(0, ${interpolate(badgePop, [0, 1], [-14, 0]).toFixed(1)}px, 0)`,
            }}
          >
            {badgeTop}
          </div>

          {/* Masked Display Headline */}
          <div style={{ overflow: "hidden", padding: "4px 2px" }}>
            <h1
              style={{
                margin: 0,
                fontFamily: headingFont,
                fontSize: Math.round(minSide * (isLandscape ? 0.068 : 0.074)),
                fontWeight: 700,
                lineHeight: 1.06,
                letterSpacing: "-0.025em",
                color: palette.ink,
                transform: `translate3d(0, ${interpolate(titleMask, [0, 1], [100, 0]).toFixed(1)}%, 0)`,
                opacity: titleMask,
                willChange: "transform, opacity",
              }}
            >
              {mainTitle}
            </h1>
          </div>

          {/* Minimal Hairline Rule */}
          <div
            style={{
              width: `${Math.round(120 * lineDraw)}px`,
              height: 2,
              backgroundColor: palette.accent,
              opacity: 0.75,
            }}
          />

          {/* Refined Subtitle */}
          <p
            style={{
              margin: 0,
              fontFamily: bodyFont,
              fontSize: Math.round(minSide * 0.025),
              fontWeight: 500,
              lineHeight: 1.48,
              color: palette.subInk,
              opacity: subPop,
              transform: `translate3d(0, ${interpolate(subPop, [0, 1], [16, 0]).toFixed(1)}px, 0)`,
            }}
          >
            {subtitle}
          </p>
        </div>
      </div>
    </AbsoluteFill>
  );
};
