import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer } from "../effects/KineticText";
import { EASING_EXPO_OUT, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneSpotifyWrappedCard } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

function animateNumericString(raw: string, progress: number): string {
  // Smoothly count up the first numeric segment while preserving formatting/units (e.g. "42,810 min" or "Top 0.5%")
  const match = raw.match(/([\d,.]+)/);
  if (!match) return raw;
  const numStr = match[1];
  const hasComma = numStr.includes(",");
  const decimalParts = numStr.replace(/,/g, "").split(".");
  const decimals = decimalParts.length > 1 ? decimalParts[1].length : 0;
  const target = parseFloat(numStr.replace(/,/g, ""));
  if (!Number.isFinite(target)) return raw;
  const current = target * progress;
  const formatted = current.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: hasComma,
  });
  return raw.replace(numStr, formatted);
}

export const SpotifyWrappedCard: React.FC<{
  props: SceneSpotifyWrappedCard["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const monoFont = useCuratedFont("JetBrains Mono");

  const coverUrl = context.slots.photos[props.coverPhotoSlot];
  const titleText = context.slots.texts[props.titleSlot] || "Your Top Moment";
  const subtitleText =
    context.slots.texts[props.subtitleSlot] || "WRAPPED EDITION";
  const statNumberRaw = props.statNumberSlot
    ? context.slots.texts[props.statNumberSlot]
    : undefined;
  const statLabel = props.statLabelSlot
    ? context.slots.texts[props.statLabelSlot]
    : undefined;

  const t = frame / Math.max(1, fps);
  const isLandscape = width > height;
  const minSide = Math.min(width, height);

  const c0 = props.gradientColors[0] ?? "#FF3B5C";
  const c1 = props.gradientColors[1] ?? "#7B2FF7";
  const c2 = props.gradientColors[2] ?? "#0E101A";
  const c3 = props.gradientColors[3] ?? context.theme.accentColor;

  // Fluid animated mesh gradient blob orbits (100% deterministic trig)
  const b1x = 24 + Math.sin(t * 0.85) * 18;
  const b1y = 26 + Math.cos(t * 0.68) * 18;
  const b2x = 76 + Math.cos(t * 0.72 + 1.1) * 18;
  const b2y = 72 + Math.sin(t * 0.62 + 0.7) * 18;
  const b3x = 52 + Math.sin(t * 0.55 + 2.2) * 24;
  const b3y = 50 + Math.cos(t * 0.48 + 1.6) * 20;

  // Card 3D beveled spring entrance + gentle continuous hover tilt
  const cardPop = spring({ frame, fps, config: SPRING_ELASTIC_CONFIG });
  const rotY = Math.sin(t * 1.05) * 5.5 + interpolate(cardPop, [0, 1], [-18, 0]);
  const rotX = Math.cos(t * 0.85) * 3.5 + interpolate(cardPop, [0, 1], [12, 0]);
  const floatY = Math.sin(t * 1.4) * 8;

  // Diagonal specular glass sheen sweep
  const sheenPct = ((t * 36) % 180) - 40;

  // Animated stat counter + progress bar fill
  const statProgress = interpolate(frame, [10, 56], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const displayedStat = statNumberRaw
    ? animateNumericString(statNumberRaw, statProgress)
    : undefined;

  const cardW = isLandscape ? Math.round(width * 0.66) : Math.round(minSide * 0.78);
  const coverSize = isLandscape
    ? Math.round(minSide * 0.44)
    : Math.round(cardW * 0.68);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: c2,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Animated Fluid Mesh Gradient Background */}
      <AbsoluteFill
        style={{
          background: `
            radial-gradient(circle 68% at ${b1x.toFixed(1)}% ${b1y.toFixed(1)}%, ${c0}CC 0%, transparent 65%),
            radial-gradient(circle 64% at ${b2x.toFixed(1)}% ${b2y.toFixed(1)}%, ${c1}CC 0%, transparent 66%),
            radial-gradient(circle 54% at ${b3x.toFixed(1)}% ${b3y.toFixed(1)}%, ${c3}88 0%, transparent 62%),
            linear-gradient(145deg, ${c2} 0%, #07080D 100%)
          `,
        }}
      />

      {/* 3D Perspective Stage */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          perspective: 1200,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
        }}
      >
        {/* 3D Beveled Glass Card with Specular Sheen */}
        <div
          style={{
            position: "relative",
            width: cardW,
            padding: Math.round(minSide * 0.044),
            borderRadius: 34,
            background:
              "linear-gradient(145deg, rgba(255,255,255,0.18) 0%, rgba(16,18,28,0.68) 46%, rgba(8,10,16,0.88) 100%)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: "1.5px solid rgba(255, 255, 255, 0.28)",
            boxShadow:
              "0 44px 100px rgba(0,0,0,0.62), inset 0 2px 1px rgba(255,255,255,0.38), inset 0 -2px 14px rgba(0,0,0,0.45)",
            display: "flex",
            flexDirection: isLandscape ? "row" : "column",
            alignItems: "center",
            gap: Math.round(minSide * 0.036),
            opacity: cardPop,
            transform: `translate3d(0, ${(floatY + interpolate(cardPop, [0, 1], [48, 0])).toFixed(1)}px, 0) rotate(${props.tiltDeg}deg) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${interpolate(cardPop, [0, 1], [0.88, 1]).toFixed(4)})`,
            overflow: "hidden",
            willChange: "transform, opacity",
          }}
        >
          {/* Specular Diagonal Glass Sheen */}
          <AbsoluteFill
            style={{
              background: `linear-gradient(118deg, transparent ${sheenPct.toFixed(1)}%, rgba(255,255,255,0.22) ${(sheenPct + 10).toFixed(1)}%, transparent ${(sheenPct + 22).toFixed(1)}%)`,
              pointerEvents: "none",
            }}
          />

          {/* Album / Feature Cover */}
          <div
            style={{
              width: coverSize,
              height: coverSize,
              flexShrink: 0,
              borderRadius: 22,
              overflow: "hidden",
              boxShadow: "0 24px 52px rgba(0, 0, 0, 0.52)",
              border: "1px solid rgba(255,255,255,0.22)",
            }}
          >
            {coverUrl ? (
              <Img
                src={coverUrl}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  background: `linear-gradient(135deg, ${c0}, ${c1})`,
                }}
              />
            )}
          </div>

          {/* Bold Wrapped Typography & Animated Stat Bar */}
          <div
            style={{
              flex: 1,
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: isLandscape ? "flex-start" : "center",
              textAlign: isLandscape ? "left" : "center",
              gap: 10,
            }}
          >
            <span
              style={{
                fontFamily: monoFont,
                fontSize: Math.round(minSide * 0.017),
                fontWeight: 700,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: c0,
              }}
            >
              {subtitleText}
            </span>

            <h2
              style={{
                margin: 0,
                fontFamily: headingFont,
                fontSize: Math.round(minSide * (isLandscape ? 0.05 : 0.056)),
                fontWeight: 800,
                lineHeight: 1.06,
                letterSpacing: "-0.03em",
                color: "#FFFFFF",
              }}
            >
              {titleText}
            </h2>

            {displayedStat && (
              <div style={{ width: "100%", marginTop: 10 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: isLandscape ? "flex-start" : "center",
                    gap: 12,
                  }}
                >
                  <span
                    style={{
                      fontFamily: monoFont,
                      fontSize: Math.round(minSide * 0.054),
                      fontWeight: 800,
                      color: "#FFFFFF",
                      letterSpacing: "-0.03em",
                    }}
                  >
                    {displayedStat}
                  </span>
                  {statLabel && (
                    <span
                      style={{
                        fontFamily: bodyFont,
                        fontSize: Math.round(minSide * 0.02),
                        fontWeight: 600,
                        color: "rgba(255,255,255,0.72)",
                      }}
                    >
                      {statLabel}
                    </span>
                  )}
                </div>

                {/* Animated Stat Progress Bar */}
                <div
                  style={{
                    marginTop: 12,
                    width: "100%",
                    height: 8,
                    borderRadius: 999,
                    backgroundColor: "rgba(255, 255, 255, 0.14)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${(statProgress * 88).toFixed(1)}%`,
                      height: "100%",
                      borderRadius: 999,
                      background: `linear-gradient(90deg, ${c0}, ${c1})`,
                      boxShadow: `0 0 18px ${c0}AA`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Optional Timed Kinetic Callout Words */}
        {props.words.length > 0 && (
          <div style={{ maxWidth: cardW }}>
            <ActiveWordsRenderer
              words={props.words}
              font={context.theme.fontHeading}
              fontSize={Math.round(minSide * 0.048)}
              textColor="#FFFFFF"
              accentColor={c0}
              highlightStyle="glow"
              textStyle="editorial_shadow"
            />
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
