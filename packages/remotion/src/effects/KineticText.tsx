import React from "react";
import {
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type {
  ComicBubbleTail,
  CuratedFont,
  TextAnimationPreset,
  TextStylePreset,
  TimedWord,
} from "../schema";
import {
  CollageTextRenderer,
  isCollageTextStyle,
} from "../typography/CollageTextStyles";
import { loadCuratedFont, useCuratedFont } from "../typography/fonts";
import { CloudTextFX } from "./CloudTextFX";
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
  /** Visual surface styling preset (defaults to `word.textStyle` or `"solid"`) */
  textStyle?: TextStylePreset;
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
  fontSize: rawFontSize = 84,
  fontWeight = 800,
  textColor,
  accentColor,
  highlightTextColor = "#FFFFFF",
  highlightStyle = "pill",
  textStyle,
  outlineOnly = false,
  chromaticAberration = false,
  align = "center",
  waveformPosition = "top",
  letterSpacing = "-0.03em",
  lineHeight = 1.08,
  style,
}) => {
  const fontSize =
    Number.isFinite(rawFontSize) && rawFontSize > 0 ? rawFontSize : 64;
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
  const t = localFrame / Math.max(1, fps);
  const wordDuration =
    word.endFrame !== undefined
      ? Math.max(16, word.endFrame - word.atFrame)
      : 48;

  const exitFrames = 8;
  const exitOpacity =
    word.endFrame !== undefined && frame > word.endFrame - exitFrames
      ? interpolate(frame, [word.endFrame - exitFrames, word.endFrame], [1, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  // Smooth editorial spring for kinetic text entrances (zero Math.random())
  const textSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 180 },
  });
  const elasticPop = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 160, mass: 0.6 },
  });
  const smoothFadeIn = interpolate(textSpring, [0, 0.72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  let opacity = smoothFadeIn;
  let translateX = 0;
  let translateY = 0;
  let scaleX = 1;
  let scaleY = 1;
  let rotate = word.tiltDeg;
  let blurPx = 0;
  let dynamicLetterSpacing = letterSpacing;
  let displayText = word.text;
  let showCursor = false;
  let highlightSweep = word.highlight ? 1 : 0;
  let highlighterSweepProgress = 0;
  let rgbGlitchOffset = 0;
  let karaokeProgress = 0;

  switch (word.animation) {
    case "spring_pop": {
      const s = interpolate(elasticPop, [0, 1], [0.86, 1]);
      scaleX = s;
      scaleY = s;
      translateY = interpolate(elasticPop, [0, 1], [34, 0]);
      opacity = smoothFadeIn;
      break;
    }

    case "slide_mask_up": {
      translateY = interpolate(textSpring, [0, 1], [fontSize * 0.98, 0]);
      opacity = smoothFadeIn;
      break;
    }

    case "slide_mask_down": {
      translateY = interpolate(textSpring, [0, 1], [-fontSize * 0.98, 0]);
      opacity = smoothFadeIn;
      break;
    }

    case "word_highlight": {
      translateY = interpolate(textSpring, [0, 1], [24, 0]);
      opacity = smoothFadeIn;
      const s = interpolate(textSpring, [0, 1], [0.94, 1]);
      scaleX = s;
      scaleY = s;
      highlightSweep = textSpring;
      break;
    }

    case "typewriter": {
      const charsPerSecond = 28;
      const charsVisible = Math.min(
        word.text.length,
        Math.max(1, Math.floor(t * charsPerSecond))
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
      const s = interpolate(textSpring, [0, 1], [1.08, 1]);
      scaleX = s;
      scaleY = s;
      break;
    }

    case "tilt_slam": {
      const s = interpolate(textSpring, [0, 1], [1.38, 1]);
      scaleX = s;
      scaleY = s;
      translateY = interpolate(textSpring, [0, 1], [26, 0]);
      rotate = interpolate(textSpring, [0, 1], [word.tiltDeg - 8, word.tiltDeg]);
      opacity = smoothFadeIn;
      break;
    }

    case "char_stagger_3d": {
      opacity = 1;
      break;
    }

    case "kinetic_stretch": {
      const stretchPhase = interpolate(localFrame, [0, 16], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      scaleX = interpolate(stretchPhase, [0, 0.45, 1], [1.42, 0.93, 1.0]);
      scaleY = interpolate(stretchPhase, [0, 0.45, 1], [0.68, 1.08, 1.0]);
      translateY = interpolate(elasticPop, [0, 1], [28, 0]);
      opacity = smoothFadeIn;
      break;
    }

    case "rgb_glitch_in": {
      const decay = localFrame < 24 ? Math.exp(-localFrame / 5.2) : 0;
      rgbGlitchOffset = decay * 10 * Math.sin(localFrame * 1.45 + 0.5);
      translateX = decay * 14 * Math.cos(localFrame * 1.15);
      const s = interpolate(textSpring, [0, 1], [1.14, 1]);
      scaleX = s;
      scaleY = s;
      opacity = interpolate(localFrame, [0, 4], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;
    }

    case "highlighter_sweep": {
      translateY = interpolate(textSpring, [0, 1], [18, 0]);
      opacity = smoothFadeIn;
      highlighterSweepProgress = interpolate(localFrame, [4, 22], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;
    }

    case "wave_bounce": {
      opacity = 1;
      break;
    }

    case "fade_tracking_expand": {
      const p = interpolate(localFrame, [0, 28], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      opacity = p;
      const trackEm = interpolate(p, [0, 1], [0.22, 0.01]);
      dynamicLetterSpacing = `${trackEm.toFixed(3)}em`;
      const s = interpolate(p, [0, 1], [0.92, 1.0]);
      scaleX = s;
      scaleY = s;
      break;
    }

    case "karaoke_fill": {
      opacity = smoothFadeIn;
      translateY = interpolate(textSpring, [0, 1], [14, 0]);
      karaokeProgress = interpolate(
        localFrame,
        [2, Math.max(12, Math.round(wordDuration * 0.78))],
        [0, 100],
        {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }
      );
      break;
    }

    case "char_spring_bounce": {
      opacity = 1;
      break;
    }

    case "letter_swap_morph": {
      opacity = 1;
      break;
    }
  }

  const effectiveStyle: TextStylePreset = outlineOnly
    ? "stroke_outline"
    : textStyle ?? word.textStyle ?? "solid";

  const finalOpacity = opacity * exitOpacity;

  if (effectiveStyle === "fluffy_cloud") {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems:
            align === "left"
              ? "flex-start"
              : align === "right"
                ? "flex-end"
                : "center",
          opacity: exitOpacity,
          ...style,
        }}
      >
        <CloudTextFX
          text={displayText}
          font={font}
          maxWidth={Math.max(420, fontSize * Math.max(4.5, displayText.length * 0.72))}
          maxFontSize={fontSize}
          minFontSize={Math.max(28, Math.round(fontSize * 0.52))}
          cloudTintColor={word.fillColor ?? "#FFFFFF"}
          cloudShadowColor={word.strokeColor ?? "#7C93C3"}
          atFrame={word.atFrame}
          align={align}
        />
      </div>
    );
  }

  if (isCollageTextStyle(effectiveStyle)) {
    const inferredTail: ComicBubbleTail =
      word.bubbleTail ??
      (align === "left" ? "left" : align === "right" ? "right" : "bottom");
    const collageContent = (
      <CollageTextRenderer
        stylePreset={effectiveStyle}
        text={displayText}
        localFrame={localFrame}
        fps={fps}
        fontFamily={fontFamily}
        fontSize={fontSize}
        fontWeight={fontWeight}
        textColor={textColor}
        accentColor={accentColor}
        fillColor={word.fillColor}
        strokeColor={word.strokeColor}
        bubbleTail={inferredTail}
        tiltDeg={word.tiltDeg}
        letterSpacing={dynamicLetterSpacing}
        opacity={exitOpacity}
      />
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
        {collageContent}
        {word.showWaveform && waveformPosition === "inline" && (
          <div style={{ opacity: finalOpacity }}>
            <AudioWaveform
              color={accentColor}
              barCount={15}
              height={54}
              width={170}
            />
          </div>
        )}
      </div>
    );
  }

  const useAccentPill =
    effectiveStyle === "solid" &&
    highlightStyle === "pill" &&
    (word.highlight || word.animation === "word_highlight");
  const usePaperPill = effectiveStyle === "paper_pill";
  const useGlassBadge = effectiveStyle === "glass_badge";
  const useStrokeOutline = effectiveStyle === "stroke_outline";
  const useNeonBloom =
    effectiveStyle === "neon_bloom" || highlightStyle === "glow";
  const useEditorialShadow = effectiveStyle === "editorial_shadow";

  const useColoredText =
    !useStrokeOutline &&
    !usePaperPill &&
    !useGlassBadge &&
    (highlightStyle === "text" || highlightStyle === "glow") &&
    (word.highlight || word.animation === "word_highlight");

  const resolvedColor = useStrokeOutline
    ? "transparent"
    : usePaperPill
      ? "#2B241E"
      : useAccentPill
        ? highlightTextColor
        : useColoredText
          ? accentColor
          : textColor;

  let computedShadow: string | undefined;
  if (Math.abs(rgbGlitchOffset) > 0.35) {
    const off = rgbGlitchOffset.toFixed(1);
    const negOff = (-rgbGlitchOffset).toFixed(1);
    computedShadow = `${off}px 0 0 rgba(255, 36, 78, 0.92), ${negOff}px 0 0 rgba(0, 232, 255, 0.92)`;
  } else if (useNeonBloom) {
    const glowColor = word.highlight ? accentColor : textColor;
    computedShadow = `0 0 12px ${glowColor}DD, 0 0 32px ${glowColor}88, 0 0 68px ${glowColor}44`;
  } else if (chromaticAberration) {
    computedShadow = `-4px 0 0 rgba(255,40,80,0.85), 4px 0 0 rgba(0,235,255,0.85), 0 0 24px ${textColor}66`;
  } else if (useEditorialShadow) {
    computedShadow =
      "0 6px 24px rgba(0, 0, 0, 0.36), 0 2px 4px rgba(0, 0, 0, 0.24)";
  }

  const renderGlyphs = () => {
    if (word.animation === "char_stagger_3d") {
      return (
        <span
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            justifyContent:
              align === "left"
                ? "flex-start"
                : align === "right"
                  ? "flex-end"
                  : "center",
            perspective: 720,
          }}
        >
          {Array.from(displayText).map((ch, idx) => {
            const delay = idx * 2;
            const charSpring = spring({
              frame: Math.max(0, localFrame - delay),
              fps,
              config: { damping: 14, stiffness: 175, mass: 0.58 },
            });
            const rotX = interpolate(charSpring, [0, 1], [-82, 0]);
            const charY = interpolate(charSpring, [0, 1], [28, 0]);
            const charOpacity = interpolate(charSpring, [0, 0.6], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <span
                key={idx}
                style={{
                  display: "inline-block",
                  whiteSpace: "pre",
                  transformOrigin: "center bottom",
                  transform: `translate3d(0, ${charY.toFixed(1)}px, 0) rotateX(${rotX.toFixed(1)}deg)`,
                  opacity: charOpacity,
                  willChange: "transform, opacity",
                }}
              >
                {ch}
              </span>
            );
          })}
        </span>
      );
    }

    if (word.animation === "wave_bounce") {
      return (
        <span
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            justifyContent:
              align === "left"
                ? "flex-start"
                : align === "right"
                  ? "flex-end"
                  : "center",
          }}
        >
          {Array.from(displayText).map((ch, idx) => {
            const delay = idx * 2;
            const cSpring = spring({
              frame: Math.max(0, localFrame - delay),
              fps,
              config: { damping: 13, stiffness: 170, mass: 0.55 },
            });
            const enterY = interpolate(cSpring, [0, 1], [34, 0]);
            const waveY = Math.sin(t * 4.8 - idx * 0.55) * 6.5 * cSpring;
            const cOpacity = interpolate(cSpring, [0, 0.6], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <span
                key={idx}
                style={{
                  display: "inline-block",
                  whiteSpace: "pre",
                  transform: `translate3d(0, ${(enterY + waveY).toFixed(1)}px, 0)`,
                  opacity: cOpacity,
                  willChange: "transform, opacity",
                }}
              >
                {ch}
              </span>
            );
          })}
        </span>
      );
    }

    if (word.animation === "char_spring_bounce" || word.animation === "letter_swap_morph") {
      // Per-Character Spring Pop / Suffix Swap Morph: words stay intact on wrap, each glyph pops with elastic overshoot
      const isMorph = word.animation === "letter_swap_morph";
      const tokens = displayText.split(/(\s+)/);
      let globalCharIdx = 0;
      return (
        <span
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            justifyContent:
              align === "left"
                ? "flex-start"
                : align === "right"
                  ? "flex-end"
                  : "center",
          }}
        >
          {tokens.map((token, tokIdx) => {
            if (/^\s+$/.test(token)) {
              globalCharIdx += token.length;
              return (
                <span key={`sp-${tokIdx}`} style={{ whiteSpace: "pre" }}>
                  {token}
                </span>
              );
            }
            const chars = Array.from(token);
            return (
              <span
                key={`w-${tokIdx}`}
                style={{ display: "inline-flex", whiteSpace: "nowrap" }}
              >
                {chars.map((ch, cIdx) => {
                  const charIdx = globalCharIdx++;
                  const delay = isMorph ? Math.max(0, charIdx - 2) * 2 : charIdx * 2;
                  const cSpring = spring({
                    frame: Math.max(0, localFrame - delay),
                    fps,
                    config: isMorph
                      ? { damping: 12, stiffness: 230, mass: 0.6 }
                      : { damping: 11, stiffness: 210, mass: 0.55 },
                  });
                  const cScale = interpolate(cSpring, [0, 1], [isMorph ? 0.52 : 0.35, 1]);
                  const cY = interpolate(
                    cSpring,
                    [0, 1],
                    [isMorph ? (charIdx >= 3 ? 46 : 0) : 40, 0]
                  );
                  const startTilt = charIdx % 2 === 0 ? -9 : 9;
                  const cRot = interpolate(cSpring, [0, 1], [startTilt, 0]);
                  const cOpacity = interpolate(cSpring, [0, 0.45], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
                  return (
                    <span
                      key={`c-${tokIdx}-${cIdx}`}
                      style={{
                        display: "inline-block",
                        transformOrigin: "center 78%",
                        transform: `translate3d(0, ${cY.toFixed(1)}px, 0) scale(${cScale.toFixed(4)}) rotate(${cRot.toFixed(2)}deg)`,
                        opacity: cOpacity,
                        color: isMorph && charIdx >= 3 ? accentColor : undefined,
                        willChange: "transform, opacity",
                      }}
                    >
                      {ch}
                    </span>
                  );
                })}
              </span>
            );
          })}
        </span>
      );
    }

    if (word.animation === "karaoke_fill") {
      return (
        <span style={{ position: "relative", display: "inline-block" }}>
          <span style={{ opacity: 0.34 }}>{displayText}</span>
          <span
            style={{
              position: "absolute",
              inset: 0,
              color: accentColor,
              clipPath: `inset(0 ${(100 - karaokeProgress).toFixed(2)}% 0 0)`,
              WebkitClipPath: `inset(0 ${(100 - karaokeProgress).toFixed(2)}% 0 0)`,
              willChange: "clip-path",
            }}
          >
            {displayText}
          </span>
        </span>
      );
    }

    return displayText;
  };

  const containerPadding = usePaperPill
    ? "14px 32px"
    : useGlassBadge
      ? "12px 28px"
      : useAccentPill
        ? "6px 24px 10px 24px"
        : "2px 6px";

  const surfaceExtras: React.CSSProperties = usePaperPill
    ? {
        backgroundColor: "#FBF8F1",
        borderRadius: 999,
        border: "1px solid rgba(58, 46, 34, 0.14)",
        boxShadow:
          "0 14px 30px rgba(30, 20, 10, 0.18), 0 2px 6px rgba(30, 20, 10, 0.08)",
      }
    : useGlassBadge
      ? {
          backgroundColor: "rgba(255, 255, 255, 0.14)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          borderRadius: 20,
          border: "1px solid rgba(255, 255, 255, 0.28)",
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.24)",
        }
      : {};

  const content = (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        padding: containerPadding,
        color: resolvedColor,
        WebkitTextStroke: useStrokeOutline
          ? `${Math.max(2, Math.round(fontSize * 0.032))}px ${word.highlight ? accentColor : textColor}`
          : undefined,
        fontFamily,
        fontSize,
        fontWeight,
        letterSpacing: dynamicLetterSpacing,
        lineHeight,
        textAlign: align,
        textShadow: computedShadow,
        transform: `translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(1)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}) rotate(${rotate.toFixed(2)}deg)`,
        opacity: finalOpacity,
        filter: blurPx > 0.25 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
        willChange: "transform, opacity",
        ...surfaceExtras,
      }}
    >
      {useAccentPill && (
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

      {word.animation === "highlighter_sweep" && (
        <span
          style={{
            position: "absolute",
            left: -8,
            right: -8,
            bottom: "8%",
            height: "46%",
            backgroundColor: accentColor,
            opacity: 0.72,
            borderRadius: 6,
            transformOrigin: "left center",
            transform: `skewX(-8deg) scaleX(${highlighterSweepProgress.toFixed(4)})`,
            zIndex: -1,
            willChange: "transform",
          }}
        />
      )}

      {renderGlyphs()}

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

  const isMasked =
    word.animation === "slide_mask_up" || word.animation === "slide_mask_down";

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
      {isMasked ? (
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

export interface AutoFitTextProps {
  text: string;
  maxWidth?: number;
  /** Optional alias supported for AI-generated TSX modules */
  maxWidthPx?: number;
  maxHeight?: number;
  maxFontSize?: number;
  /** Optional alias supported for AI-generated TSX modules */
  baseFontSize?: number;
  minFontSize?: number;
  maxLines?: number;
  font?: CuratedFont;
  /** Optional alias supported for AI-generated TSX modules */
  fontFamily?: string;
  fontWeight?: number;
  textColor?: string;
  /** Optional alias supported for AI-generated TSX modules */
  color?: string;
  accentColor?: string;
  highlight?: boolean;
  highlightTextColor?: string;
  highlightStyle?: "pill" | "text" | "glow";
  animation?: TextAnimationPreset;
  textStyle?: TextStylePreset;
  atFrame?: number;
  /** Optional alias supported for AI-generated TSX modules */
  startFrame?: number;
  endFrame?: number;
  tiltDeg?: number;
  align?: "left" | "center" | "right";
  letterSpacing?: string;
  lineHeight?: number;
  style?: React.CSSProperties;
}

function safePositiveNumber(val: unknown, fallback: number): number {
  const num = typeof val === "number" ? val : Number(val);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

/**
 * Deterministic Remotion-safe auto-fitting typography component (zero DOM measure jitter).
 * Computes the largest font size within `[minFontSize, maxFontSize]` that fits `maxWidth`,
 * `maxHeight`, and `maxLines`, with strict finite-number guards so `fontSize` is NEVER NaN.
 */
export function computeAutoFitFontSize(
  text: string,
  maxWidth: number,
  maxFontSize: number = 112,
  minFontSize: number = 24,
  maxLines: number = 3,
  maxHeight?: number,
  lineHeight: number = 1.1
): number {
  const safeMin = safePositiveNumber(minFontSize, 24);
  const safeMax = Math.max(safeMin, safePositiveNumber(maxFontSize, 112));
  const safeWidth = safePositiveNumber(maxWidth, 880);
  const safeMaxLines = Math.max(1, Math.round(safePositiveNumber(maxLines, 3)));
  const safeLineHeight = safePositiveNumber(lineHeight, 1.1);

  const cleaned = String(text ?? "").trim();
  if (!cleaned) return Math.round(safeMin);

  const words = cleaned.split(/\s+/).filter(Boolean);
  const longestWordLen = Math.max(1, ...words.map((w) => w.length));
  const avgCharFactor = 0.56;

  // Constraint 1: longest single word must never overflow maxWidth
  const byLongestWord = safeWidth / (longestWordLen * avgCharFactor * 1.06);

  // Constraint 2: total characters across maxLines
  const effectiveCharsPerLine = Math.max(
    longestWordLen,
    Math.ceil(cleaned.length / safeMaxLines)
  );
  const byTotalLines =
    (safeWidth * 0.96) / (effectiveCharsPerLine * avgCharFactor);

  // Constraint 3: vertical height budget (if provided)
  const safeMaxHeight =
    maxHeight !== undefined ? safePositiveNumber(maxHeight, 0) : 0;
  const byHeight =
    safeMaxHeight > 0 ? safeMaxHeight / (safeMaxLines * safeLineHeight) : safeMax;

  const raw = Math.min(safeMax, byLongestWord, byTotalLines, byHeight);
  if (!Number.isFinite(raw) || raw <= 0) {
    return Math.round(safeMin);
  }
  const clamped = Math.round(Math.max(safeMin, Math.min(safeMax, raw)));
  return Number.isFinite(clamped) && clamped > 0 ? clamped : Math.round(safeMin);
}

export const AutoFitText: React.FC<AutoFitTextProps> = ({
  text,
  maxWidth,
  maxWidthPx,
  maxHeight,
  maxFontSize,
  baseFontSize,
  minFontSize = 24,
  maxLines = 3,
  font,
  fontFamily,
  fontWeight = 800,
  textColor,
  color,
  accentColor = "#E6FF2A",
  highlight = false,
  highlightTextColor = "#FFFFFF",
  highlightStyle = "text",
  animation = "char_spring_bounce",
  textStyle = "solid",
  atFrame,
  startFrame,
  endFrame,
  tiltDeg = 0,
  align = "center",
  letterSpacing = "-0.025em",
  lineHeight = 1.08,
  style,
}) => {
  const { width: compWidth } = useVideoConfig();
  const resolvedMaxWidth = safePositiveNumber(
    maxWidth ?? maxWidthPx,
    Math.round(safePositiveNumber(compWidth, 1080) * 0.84)
  );
  const resolvedMaxFont = safePositiveNumber(maxFontSize ?? baseFontSize, 112);
  const resolvedMinFont = safePositiveNumber(minFontSize, 24);
  const resolvedAtFrame =
    typeof atFrame === "number" && Number.isFinite(atFrame)
      ? Math.max(0, Math.round(atFrame))
      : typeof startFrame === "number" && Number.isFinite(startFrame)
        ? Math.max(0, Math.round(startFrame))
        : 0;
  const resolvedFont = (font ?? fontFamily ?? "Plus Jakarta Sans") as CuratedFont;
  const resolvedTextColor = textColor ?? color ?? "#F4F5F7";

  const fittedSize = computeAutoFitFontSize(
    text,
    resolvedMaxWidth,
    resolvedMaxFont,
    resolvedMinFont,
    maxLines,
    maxHeight,
    lineHeight
  );
  const safeFittedSize =
    Number.isFinite(fittedSize) && fittedSize > 0 ? fittedSize : 56;

  const syntheticWord: TimedWord = {
    text: String(text ?? ""),
    atFrame: resolvedAtFrame,
    endFrame,
    highlight,
    tiltDeg: Number.isFinite(tiltDeg) ? tiltDeg : 0,
    animation,
    textStyle,
    showWaveform: false,
  };

  return (
    <div
      style={{
        width: resolvedMaxWidth,
        maxWidth: resolvedMaxWidth,
        display: "flex",
        justifyContent:
          align === "left"
            ? "flex-start"
            : align === "right"
              ? "flex-end"
              : "center",
        ...style,
      }}
    >
      <KineticText
        word={syntheticWord}
        font={resolvedFont}
        fontSize={safeFittedSize}
        fontWeight={fontWeight}
        textColor={resolvedTextColor}
        accentColor={accentColor}
        highlightTextColor={highlightTextColor}
        highlightStyle={highlightStyle}
        textStyle={textStyle}
        align={align}
        letterSpacing={letterSpacing}
        lineHeight={lineHeight}
      />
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
  textStyle?: TextStylePreset;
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
  textStyle,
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
          textStyle={textStyle}
          waveformPosition={waveformPosition}
          align={align}
        />
      ))}
    </div>
  );
};
