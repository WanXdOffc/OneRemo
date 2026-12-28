import React, { useId } from "react";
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
import type { SceneNewspaperMagazineCollage } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

interface PaperTonePalette {
  bg: string;
  ink: string;
  mutedInk: string;
  rule: string;
  cardBg: string;
}

const PAPER_TONES: Record<
  SceneNewspaperMagazineCollage["props"]["paperTone"],
  PaperTonePalette
> = {
  newsprint_warm: {
    bg: "#EAE2D0",
    ink: "#1A1714",
    mutedInk: "#5C5349",
    rule: "rgba(26, 23, 20, 0.34)",
    cardBg: "#DFD5C0",
  },
  editorial_white: {
    bg: "#F8F7F4",
    ink: "#121211",
    mutedInk: "#66635E",
    rule: "rgba(18, 18, 17, 0.22)",
    cardBg: "#ECEAE4",
  },
  dark_zine: {
    bg: "#121214",
    ink: "#F4EFE6",
    mutedInk: "#9E978D",
    rule: "rgba(244, 239, 230, 0.24)",
    cardBg: "#1D1D21",
  },
};

export const NewspaperMagazineCollage: React.FC<{
  props: SceneNewspaperMagazineCollage["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const grainId = `news-grain-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const serifFont = useCuratedFont("Playfair Display");
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const monoFont = useCuratedFont("JetBrains Mono");

  const tone = PAPER_TONES[props.paperTone] ?? PAPER_TONES.newsprint_warm;
  const masthead =
    context.slots.texts[props.mastheadSlot] || "THE CHRONICLE";
  const issueDate =
    context.slots.texts[props.issueDateSlot] || "VOL. 04 · SPECIAL EDITION";
  const headline =
    context.slots.texts[props.headlineSlot] || "A Story Worth Remembering";

  const photos = props.photoSlots
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));

  const isLandscape = width > height;
  const minSide = Math.min(width, height);
  const padX = Math.round(width * 0.06);
  const padY = Math.round(height * 0.055);

  const mastheadPop = spring({ frame, fps, config: SPRING_ELASTIC_CONFIG });
  const headlinePop = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 16, stiffness: 155 },
  });

  // Animated highlighter brush stroke sweeping smoothly behind the headline
  const brushProgress = interpolate(frame, [16, 44], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const brushLen = 960;
  const brushDashOffset = brushLen * (1 - brushProgress);

  // Photo transition: monochrome/halftone -> rich color reveal
  const colorReveal = interpolate(frame, [26, 72], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const grayscaleAmt = 1 - colorReveal;
  const photoPop = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 16, stiffness: 140 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: tone.bg,
        color: tone.ink,
        padding: `${padY}px ${padX}px`,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Tactile Newsprint Grain Filter */}
      <svg
        width={0}
        height={0}
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <filter id={grainId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.78"
              numOctaves={3}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Top Masthead & Double Editorial Rule */}
      <div
        style={{
          borderTop: `3px solid ${tone.ink}`,
          borderBottom: `1px solid ${tone.rule}`,
          padding: "12px 0 10px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: mastheadPop,
          transform: `translate3d(0, ${interpolate(mastheadPop, [0, 1], [-14, 0]).toFixed(1)}px, 0)`,
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "space-between",
            fontFamily: monoFont,
            fontSize: Math.round(minSide * 0.015),
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: tone.mutedInk,
            marginBottom: 8,
          }}
        >
          <span>{issueDate}</span>
          <span>PRINT ARCHIVE · 60FPS</span>
        </div>
        <h1
          style={{
            margin: 0,
            fontFamily: serifFont,
            fontSize: Math.round(minSide * 0.068),
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            lineHeight: 1.0,
            textAlign: "center",
          }}
        >
          {masthead}
        </h1>
      </div>

      {/* Giant Serif Headline with Animated SVG Highlighter Brush Sweep */}
      <div
        style={{
          position: "relative",
          padding: `${Math.round(minSide * 0.028)}px 0`,
          borderBottom: `1px solid ${tone.rule}`,
          textAlign: "center",
          opacity: headlinePop,
          transform: `translate3d(0, ${interpolate(headlinePop, [0, 1], [22, 0]).toFixed(1)}px, 0)`,
        }}
      >
        <svg
          viewBox="0 0 920 120"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            left: "4%",
            right: "4%",
            top: "24%",
            width: "92%",
            height: "58%",
            pointerEvents: "none",
            zIndex: 0,
          }}
        >
          <path
            d="M 18 68 Q 240 44, 460 64 T 902 58"
            fill="none"
            stroke={props.highlightColor}
            strokeWidth={54}
            strokeLinecap="round"
            strokeDasharray={brushLen}
            strokeDashoffset={brushDashOffset}
            opacity={props.paperTone === "dark_zine" ? 0.55 : 0.78}
          />
        </svg>

        <h2
          style={{
            position: "relative",
            zIndex: 2,
            margin: 0,
            fontFamily: serifFont,
            fontSize: Math.round(minSide * (isLandscape ? 0.062 : 0.072)),
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: "-0.02em",
            color: tone.ink,
          }}
        >
          {headline}
        </h2>
      </div>

      {/* Editorial Multi-Column Grid: Feature Photo(s) + Column Rules + Kinetic Words */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns:
            isLandscape || photos.length > 1 ? "1.35fr 1fr" : "1fr",
          gap: 24,
          paddingTop: 22,
        }}
      >
        {/* Main Photo Frame (Monochrome Halftone -> Full Color Reveal) */}
        <div
          style={{
            position: "relative",
            height: "100%",
            minHeight: 220,
            backgroundColor: tone.cardBg,
            border: `1px solid ${tone.rule}`,
            padding: 10,
            boxShadow: "0 18px 42px rgba(0, 0, 0, 0.16)",
            opacity: photoPop,
            transform: `translate3d(0, ${interpolate(photoPop, [0, 1], [28, 0]).toFixed(1)}px, 0) scale(${interpolate(photoPop, [0, 1], [0.95, 1]).toFixed(4)})`,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              overflow: "hidden",
            }}
          >
            {photos[0] && (
              <Img
                src={photos[0]}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  filter: `grayscale(${grayscaleAmt.toFixed(3)}) contrast(${(1 + grayscaleAmt * 0.25).toFixed(3)})`,
                }}
              />
            )}
            {/* Fading Halftone Print Screen Overlay */}
            <AbsoluteFill
              style={{
                backgroundImage:
                  "radial-gradient(rgba(16,14,12,0.55) 1.3px, transparent 1.3px)",
                backgroundSize: "7px 7px",
                mixBlendMode: "multiply",
                opacity: grayscaleAmt * 0.55,
                pointerEvents: "none",
              }}
            />
          </div>
        </div>

        {/* Right Editorial Column: Secondary Photo / Column Copy / Timed Words */}
        {(isLandscape || photos.length > 1 || props.words.length > 0) && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              borderLeft:
                isLandscape || photos.length > 1
                  ? `1px solid ${tone.rule}`
                  : "none",
              paddingLeft: isLandscape || photos.length > 1 ? 22 : 0,
              gap: 18,
            }}
          >
            {photos[1] && (
              <div
                style={{
                  flex: 1,
                  minHeight: 140,
                  border: `1px solid ${tone.rule}`,
                  padding: 8,
                  backgroundColor: tone.cardBg,
                  overflow: "hidden",
                }}
              >
                <Img
                  src={photos[1]}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    filter: `grayscale(${(grayscaleAmt * 0.85).toFixed(3)})`,
                  }}
                />
              </div>
            )}

            <div
              style={{
                borderTop: `1px solid ${tone.rule}`,
                paddingTop: 14,
                fontFamily: bodyFont,
                fontSize: Math.round(minSide * 0.02),
                lineHeight: 1.5,
                color: tone.mutedInk,
              }}
            >
              {props.words.length > 0 ? (
                <ActiveWordsRenderer
                  words={props.words}
                  font={context.theme.fontHeading}
                  fontSize={Math.round(minSide * 0.044)}
                  textColor={tone.ink}
                  accentColor={props.highlightColor}
                  highlightStyle="pill"
                  highlightTextColor="#141413"
                  align="left"
                />
              ) : (
                <span>
                  Curated editorial archive frame — preserved with tactile paper
                  grain, serif typography, and high-contrast press columns.
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Subtle Paper Grain Overlay */}
      <AbsoluteFill
        style={{
          filter: `url(#${grainId})`,
          opacity: props.paperTone === "dark_zine" ? 0.14 : 0.2,
          mixBlendMode: props.paperTone === "dark_zine" ? "overlay" : "multiply",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
