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
import type { SceneNotesStoryTyping } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

interface NotesThemePalette {
  pageBg: string;
  cardBg: string;
  ink: string;
  muted: string;
  accent: string;
  rule: string;
  highlightBg: string;
  isDark: boolean;
}

const NOTES_THEMES: Record<
  SceneNotesStoryTyping["props"]["paperStyle"],
  NotesThemePalette
> = {
  apple_notes_light: {
    pageBg: "#F3EFE6",
    cardBg: "#FCFBF7",
    ink: "#1E1D1B",
    muted: "#8C877D",
    accent: "#E0A800",
    rule: "rgba(30, 29, 27, 0.09)",
    highlightBg: "rgba(250, 212, 72, 0.45)",
    isDark: false,
  },
  apple_notes_dark: {
    pageBg: "#121214",
    cardBg: "#1C1C1F",
    ink: "#F4F2EC",
    muted: "#8E8E93",
    accent: "#FFD60A",
    rule: "rgba(255, 255, 255, 0.09)",
    highlightBg: "rgba(255, 214, 10, 0.26)",
    isDark: true,
  },
  lined_journal: {
    pageBg: "#E6DEC8",
    cardBg: "#F9F4E8",
    ink: "#2A241E",
    muted: "#7A6F61",
    accent: "#C85A32",
    rule: "rgba(86, 118, 156, 0.22)",
    highlightBg: "rgba(244, 211, 94, 0.52)",
    isDark: false,
  },
};

export const NotesStoryTyping: React.FC<{
  props: SceneNotesStoryTyping["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const monoFont = useCuratedFont("JetBrains Mono");

  const palette =
    NOTES_THEMES[props.paperStyle] ?? NOTES_THEMES.apple_notes_light;
  const dateHeader =
    context.slots.texts[props.dateHeaderSlot] || "Today · 09:41";
  const titleText =
    context.slots.texts[props.titleSlot] || "Notes to Remember";
  const photoUrl = props.photoSlot
    ? context.slots.photos[props.photoSlot]
    : undefined;

  const isLandscape = width > height;
  const minSide = Math.min(width, height);
  const cardW = isLandscape ? Math.round(width * 0.78) : Math.round(width * 0.88);
  const cardH = isLandscape ? Math.round(height * 0.84) : Math.round(height * 0.82);

  const cardEnter = spring({ frame, fps, config: SPRING_ELASTIC_CONFIG });
  const photoEnter = spring({
    frame: Math.max(0, frame - 16),
    fps,
    config: { damping: 15, stiffness: 150, mass: 0.7 },
  });

  // Determine which line is currently typing to place the blinking caret
  let activeTypingLineIdx = -1;
  props.lines.forEach((line, idx) => {
    if (frame >= line.startFrame && frame <= line.endFrame + 18) {
      activeTypingLineIdx = idx;
    }
  });
  const caretVisible = Math.floor(frame / 14) % 2 === 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: palette.pageBg,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {/* Soft Desk Vignette */}
      <AbsoluteFill
        style={{
          background: palette.isDark
            ? "radial-gradient(circle at 50% 40%, rgba(255,214,10,0.06), rgba(0,0,0,0.55) 80%)"
            : "radial-gradient(circle at 50% 40%, rgba(255,255,255,0.35), rgba(74,58,36,0.18) 85%)",
          pointerEvents: "none",
        }}
      />

      {/* Digital Note Sheet / Journal Page */}
      <div
        style={{
          position: "relative",
          width: cardW,
          height: cardH,
          borderRadius: props.paperStyle === "lined_journal" ? 12 : 30,
          backgroundColor: palette.cardBg,
          backgroundImage:
            props.paperStyle === "lined_journal"
              ? `repeating-linear-gradient(to bottom, transparent, transparent 54px, ${palette.rule} 55px)`
              : undefined,
          border: `1px solid ${palette.rule}`,
          boxShadow: palette.isDark
            ? "0 36px 90px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255,255,255,0.08)"
            : "0 32px 76px rgba(32, 24, 14, 0.18), 0 4px 14px rgba(32, 24, 14, 0.08)",
          padding: `${Math.round(minSide * 0.055)}px ${Math.round(minSide * 0.065)}px`,
          display: "flex",
          flexDirection: "column",
          opacity: cardEnter,
          transform: `translate3d(0, ${interpolate(cardEnter, [0, 1], [28, 0]).toFixed(1)}px, 0) scale(${interpolate(cardEnter, [0, 1], [0.96, 1]).toFixed(4)})`,
          overflow: "hidden",
        }}
      >
        {/* Top Apple Notes Toolbar / Journal Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: 18,
            borderBottom: `1px solid ${palette.rule}`,
          }}
        >
          <span
            style={{
              fontFamily: bodyFont,
              fontSize: Math.round(minSide * 0.022),
              fontWeight: 600,
              color: palette.accent,
            }}
          >
            &lt; Notes
          </span>
          <span
            style={{
              fontFamily: monoFont,
              fontSize: Math.round(minSide * 0.017),
              color: palette.muted,
            }}
          >
            {dateHeader}
          </span>
        </div>

        {/* Title */}
        <h2
          style={{
            margin: "24px 0 22px",
            fontFamily: headingFont,
            fontSize: Math.round(minSide * 0.052),
            fontWeight: 700,
            lineHeight: 1.14,
            letterSpacing: "-0.02em",
            color: palette.ink,
            maxWidth: photoUrl ? "72%" : "100%",
          }}
        >
          {titleText}
        </h2>

        {/* Typed Journal Lines with Hand-Drawn SVG Emphasis */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: Math.round(minSide * 0.024),
            maxWidth: photoUrl && isLandscape ? "66%" : "100%",
          }}
        >
          {props.lines.map((line, idx) => {
            if (frame < line.startFrame) return null;
            const resolvedText =
              (line.textSlotId && context.slots.texts[line.textSlotId]) ||
              line.text;
            const typingSpan = Math.max(8, line.endFrame - line.startFrame);
            const typeRatio = interpolate(
              frame,
              [line.startFrame, line.startFrame + typingSpan],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );
            const charsVisible = Math.max(
              1,
              Math.round(resolvedText.length * typeRatio)
            );
            const visibleText = resolvedText.slice(0, charsVisible);

            // Emphasis stroke draws right after typing nears completion
            const emphProgress = interpolate(
              frame,
              [
                line.startFrame + Math.round(typingSpan * 0.72),
                line.endFrame + 16,
              ],
              [0, 1],
              {
                easing: EASING_EXPO_OUT,
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }
            );

            return (
              <div
                key={idx}
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  alignSelf: "flex-start",
                  padding: line.emphasis === "highlight" ? "4px 12px" : "4px 2px",
                }}
              >
                {/* Highlighter Sweep Background */}
                {line.emphasis === "highlight" && (
                  <span
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: 8,
                      backgroundColor: palette.highlightBg,
                      transformOrigin: "left center",
                      transform: `scaleX(${emphProgress.toFixed(4)})`,
                      zIndex: 0,
                    }}
                  />
                )}

                <span
                  style={{
                    position: "relative",
                    zIndex: 2,
                    fontFamily: bodyFont,
                    fontSize: Math.round(minSide * 0.034),
                    fontWeight: 500,
                    lineHeight: 1.38,
                    color: palette.ink,
                  }}
                >
                  {visibleText}
                  {idx === activeTypingLineIdx && caretVisible && (
                    <span
                      style={{
                        display: "inline-block",
                        width: 3,
                        height: "0.95em",
                        backgroundColor: palette.accent,
                        marginLeft: 4,
                        verticalAlign: "-0.12em",
                        borderRadius: 2,
                      }}
                    />
                  )}
                </span>

                {/* Hand-Drawn SVG Underline */}
                {line.emphasis === "underline_handdrawn" && emphProgress > 0.01 && (
                  <svg
                    viewBox="0 0 320 22"
                    preserveAspectRatio="none"
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: -8,
                      width: "100%",
                      height: 16,
                      overflow: "visible",
                      pointerEvents: "none",
                    }}
                  >
                    <path
                      d="M 4 14 Q 90 4, 165 13 T 316 10"
                      fill="none"
                      stroke={palette.accent}
                      strokeWidth={4.5}
                      strokeLinecap="round"
                      strokeDasharray={360}
                      strokeDashoffset={360 * (1 - emphProgress)}
                    />
                  </svg>
                )}

                {/* Hand-Drawn SVG Circle */}
                {line.emphasis === "circle_handdrawn" && emphProgress > 0.01 && (
                  <svg
                    viewBox="0 0 320 90"
                    preserveAspectRatio="none"
                    style={{
                      position: "absolute",
                      left: -16,
                      right: -16,
                      top: -12,
                      bottom: -12,
                      width: "calc(100% + 32px)",
                      height: "calc(100% + 24px)",
                      overflow: "visible",
                      pointerEvents: "none",
                    }}
                  >
                    <path
                      d="M 28 14 C 120 2, 290 6, 308 42 C 322 74, 210 86, 120 82 C 30 78, 6 62, 16 34 C 24 14, 96 8, 170 10"
                      fill="none"
                      stroke={palette.accent}
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeDasharray={860}
                      strokeDashoffset={860 * (1 - emphProgress)}
                    />
                  </svg>
                )}
              </div>
            );
          })}
        </div>

        {/* Optional Pinned Mini Photo with Translucent Washi Tape */}
        {photoUrl && (
          <div
            style={{
              position: "absolute",
              right: Math.round(minSide * 0.048),
              bottom: Math.round(minSide * 0.052),
              width: Math.round(minSide * 0.27),
              padding: "10px 10px 28px 10px",
              backgroundColor: "#FFFDF8",
              boxShadow: "0 18px 40px rgba(0, 0, 0, 0.26)",
              transform: `rotate(5.5deg) scale(${(0.84 + photoEnter * 0.16).toFixed(4)})`,
              opacity: photoEnter,
              willChange: "transform, opacity",
            }}
          >
            {/* Translucent Washi Tape Strip */}
            <div
              style={{
                position: "absolute",
                top: -12,
                left: "50%",
                width: 74,
                height: 24,
                marginLeft: -37,
                backgroundColor: "rgba(232, 212, 174, 0.72)",
                transform: "rotate(-6deg)",
                boxShadow: "0 1px 4px rgba(0,0,0,0.10)",
              }}
            />
            <div
              style={{
                width: "100%",
                aspectRatio: "1 / 1",
                overflow: "hidden",
                backgroundColor: "#DDD6C8",
              }}
            >
              <Img
                src={photoUrl}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
