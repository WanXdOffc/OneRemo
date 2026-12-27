import React from "react";
import {
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CuratedFont, TimedWord } from "../schema";
import { loadCuratedFont, useCuratedFont } from "./fonts";
import { EASING_EXPO_OUT } from "./physics";

export { loadCuratedFont, useCuratedFont };

export interface AudioWaveformProps {
  color: string;
  barCount?: number;
  height?: number;
  width?: number;
  barWidth?: number;
  gap?: number;
}

export const AudioWaveform: React.FC<AudioWaveformProps> = ({
  color,
  barCount = 13,
  height = 44,
  width = 160,
  barWidth = 5,
  gap = 6,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / Math.max(1, fps);

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap,
        height,
        width,
      }}
    >
      {Array.from({ length: barCount }).map((_, idx) => {
        const distFromCenter =
          Math.abs(idx - (barCount - 1) / 2) / Math.max(1, (barCount - 1) / 2);
        const envelope = Math.max(0.18, 1 - distFromCenter * 0.82);
        const wave =
          0.32 +
          0.68 *
            Math.abs(
              Math.sin(t * 8.4 + idx * 0.92) * 0.65 +
                Math.cos(t * 5.2 - idx * 1.18) * 0.35
            );
        const scaleY = Math.max(0.12, envelope * wave);
        return (
          <div
            key={idx}
            style={{
              width: barWidth,
              height,
              borderRadius: 999,
              backgroundColor: color,
              opacity: 0.92,
              transform: `scaleY(${scaleY.toFixed(3)})`,
              transformOrigin: "center center",
              willChange: "transform",
            }}
          />
        );
      })}
    </div>
  );
};

export interface KineticTextProps {
  word: TimedWord;
  font?: CuratedFont;
  fontSize?: number;
  fontWeight?: number;
  textColor: string;
  accentColor: string;
  highlightTextColor?: string;
  highlightStyle?: "pill" | "text" | "glow";
  outlineOnly?: boolean;
  chromaticAberration?: boolean;
  align?: "left" | "center" | "right";
  waveformPosition?: "top" | "inline";
  letterSpacing?: string;
  lineHeight?: number;
  style?: React.CSSProperties;
}

export const KineticText: React.FC<KineticTextProps> = ({
  word,
  font = "Plus Jakarta Sans",
  fontSize = 84,
  fontWeight = 800,
  textColor,
  accentColor,
  highlightTextColor = "#FFFFFF",
  highlightStyle = "pill",
  outlineOnly = false,
  chromaticAberration = false,
  align = "center",
  waveformPosition = "top",
  letterSpacing = "-0.03em",
  lineHeight = 1.08,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fontFamily = useCuratedFont(font);

  if (frame < word.atFrame) {
    return null;
  }
  if (word.endFrame !== undefined && frame > word.endFrame) {
    return null;
  }

  const localFrame = frame - word.atFrame;
  const exitFrames = 8;
  const exitOpacity =
    word.endFrame !== undefined && frame > word.endFrame - exitFrames
      ? interpolate(frame, [word.endFrame - exitFrames, word.endFrame], [1, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  // Smooth editorial spring for all kinetic text entrances:
  // spring({ damping: 16, stiffness: 180 }) + simultaneous translateY + opacity (no abrupt pop!)
  const textSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 180 },
  });
  const smoothFadeIn = interpolate(textSpring, [0, 0.72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  let opacity = smoothFadeIn;
  let translateY = 0;
  let scale = 1;
  let rotate = word.tiltDeg;
  let blurPx = 0;
  let displayText = word.text;
  let showCursor = false;
  let highlightSweep = word.highlight ? 1 : 0;

  switch (word.animation) {
    case "spring_pop": {
      scale = interpolate(textSpring, [0, 1], [0.88, 1]);
      translateY = interpolate(textSpring, [0, 1], [34, 0]);
      opacity = smoothFadeIn;
      break;
    }

    case "slide_mask_up": {
      translateY = interpolate(textSpring, [0, 1], [fontSize * 0.95, 0]);
      opacity = smoothFadeIn;
      break;
    }

    case "word_highlight": {
      translateY = interpolate(textSpring, [0, 1], [24, 0]);
      opacity = smoothFadeIn;
      scale = interpolate(textSpring, [0, 1], [0.94, 1]);
      highlightSweep = textSpring;
      break;
    }

    case "typewriter": {
      const charsPerSecond = 28;
      const charsVisible = Math.min(
        word.text.length,
        Math.max(1, Math.floor((localFrame / Math.max(1, fps)) * charsPerSecond))
      );
      displayText = word.text.slice(0, charsVisible);
      showCursor = Math.floor(localFrame / 12) % 2 === 0;
      opacity = 1;
      break;
    }

    case "blur_reveal": {
      opacity = smoothFadeIn;
      translateY = interpolate(textSpring, [0, 1], [22, 0]);
      blurPx = interpolate(textSpring, [0, 1], [14, 0]);
      scale = interpolate(textSpring, [0, 1], [1.08, 1]);
      break;
    }

    case "tilt_slam": {
      scale = interpolate(textSpring, [0, 1], [1.38, 1]);
      translateY = interpolate(textSpring, [0, 1], [26, 0]);
      rotate = interpolate(textSpring, [0, 1], [word.tiltDeg - 8, word.tiltDeg]);
      opacity = smoothFadeIn;
      break;
    }
  }

  const finalOpacity = opacity * exitOpacity;
  const usePill =
    highlightStyle === "pill" &&
    (word.highlight || word.animation === "word_highlight");
  const useColoredText =
    (highlightStyle === "text" || highlightStyle === "glow") &&
    (word.highlight || word.animation === "word_highlight");

  const resolvedColor = outlineOnly
    ? "transparent"
    : usePill
      ? highlightTextColor
      : useColoredText
        ? accentColor
        : textColor;

  const glowShadow =
    highlightStyle === "glow"
      ? `0 0 28px ${word.highlight ? accentColor : textColor}AA, 0 0 64px ${word.highlight ? accentColor : textColor}44`
      : chromaticAberration
        ? `-4px 0 0 rgba(255,40,80,0.85), 4px 0 0 rgba(0,235,255,0.85), 0 0 24px ${textColor}66`
        : undefined;

  const content = (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        padding: usePill ? "6px 24px 10px 24px" : "2px 6px",
        color: resolvedColor,
        WebkitTextStroke: outlineOnly ? `3px ${textColor}` : undefined,
        fontFamily,
        fontSize,
        fontWeight,
        letterSpacing,
        lineHeight,
        textAlign: align,
        textShadow: glowShadow,
        transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${rotate.toFixed(2)}deg)`,
        opacity: finalOpacity,
        filter: blurPx > 0.25 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
        willChange: "transform, opacity",
      }}
    >
      {usePill && (
        <span
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: accentColor,
            borderRadius: 18,
            transformOrigin: "left center",
            transform: `translate3d(0, 0, 0) scaleX(${highlightSweep.toFixed(4)})`,
            zIndex: -1,
            boxShadow: `0 12px 32px ${accentColor}55`,
            willChange: "transform",
          }}
        />
      )}
      {displayText}
      {showCursor && (
        <span
          style={{
            display: "inline-block",
            width: Math.max(4, Math.round(fontSize * 0.08)),
            height: fontSize * 0.85,
            backgroundColor: accentColor,
            marginLeft: 6,
            verticalAlign: "middle",
            borderRadius: 2,
          }}
        />
      )}
    </span>
  );

  return (
    <div
      style={{
        display: "flex",
        flexDirection: waveformPosition === "inline" ? "row" : "column",
        alignItems:
          waveformPosition === "inline"
            ? "center"
            : align === "left"
              ? "flex-start"
              : align === "right"
                ? "flex-end"
                : "center",
        gap: waveformPosition === "inline" ? 26 : 14,
        ...style,
      }}
    >
      {word.showWaveform && waveformPosition === "top" && (
        <div style={{ opacity: finalOpacity }}>
          <AudioWaveform color={accentColor} />
        </div>
      )}
      {word.animation === "slide_mask_up" ? (
        <div style={{ overflow: "hidden", padding: "6px 12px" }}>{content}</div>
      ) : (
        content
      )}
      {word.showWaveform && waveformPosition === "inline" && (
        <div style={{ opacity: finalOpacity }}>
          <AudioWaveform color={accentColor} barCount={15} height={54} width={170} />
        </div>
      )}
    </div>
  );
};

export interface ActiveWordsRendererProps {
  words: TimedWord[];
  font?: CuratedFont;
  fontSize?: number;
  fontWeight?: number;
  textColor: string;
  accentColor: string;
  highlightTextColor?: string;
  highlightStyle?: "pill" | "text" | "glow";
  waveformPosition?: "top" | "inline";
  align?: "left" | "center" | "right";
  gap?: number;
  wrap?: boolean;
}

export const ActiveWordsRenderer: React.FC<ActiveWordsRendererProps> = ({
  words,
  font = "Plus Jakarta Sans",
  fontSize = 84,
  fontWeight = 800,
  textColor,
  accentColor,
  highlightTextColor = "#FFFFFF",
  highlightStyle = "text",
  waveformPosition = "top",
  align = "center",
  gap = 22,
  wrap = true,
}) => {
  const frame = useCurrentFrame();
  const activeWords = words.filter(
    (w) => frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
  );

  if (activeWords.length === 0) {
    return null;
  }

  return (
    <div
      style={{
        display: "flex",
        flexWrap: wrap ? "wrap" : "nowrap",
        alignItems: "center",
        justifyContent:
          align === "left"
            ? "flex-start"
            : align === "right"
              ? "flex-end"
              : "center",
        columnGap: gap,
        rowGap: 12,
      }}
    >
      {activeWords.map((word, idx) => (
        <KineticText
          key={`${word.text}-${word.atFrame}-${idx}`}
          word={word}
          font={font}
          fontSize={fontSize}
          fontWeight={fontWeight}
          textColor={textColor}
          accentColor={accentColor}
          highlightTextColor={highlightTextColor}
          highlightStyle={highlightStyle}
          waveformPosition={waveformPosition}
          align={align}
        />
      ))}
    </div>
  );
};
