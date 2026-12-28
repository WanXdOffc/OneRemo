import React, { useId } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useCuratedFont } from "../effects/KineticText";
import type { SceneSunlitMinimalTypo } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

const EASING_SERENE = Easing.bezier(0.22, 1, 0.36, 1);

interface WallPalette {
  bg: string;
  text: string;
  shadowColor: string;
  vignette: string;
}

const WALL_PALETTES: Record<
  SceneSunlitMinimalTypo["props"]["surfaceStyle"],
  WallPalette
> = {
  warm_wall: {
    bg: "#EDE6DA",
    text: "#2A241E",
    shadowColor: "rgba(62, 48, 34, 0.20)",
    vignette: "rgba(66, 52, 38, 0.24)",
  },
  cream_paper: {
    bg: "#F6F1E7",
    text: "#24201C",
    shadowColor: "rgba(58, 48, 38, 0.17)",
    vignette: "rgba(60, 48, 36, 0.20)",
  },
  soft_charcoal: {
    bg: "#191817",
    text: "#F3EDE2",
    shadowColor: "rgba(0, 0, 0, 0.52)",
    vignette: "rgba(0, 0, 0, 0.55)",
  },
};

export const SunlitMinimalTypo: React.FC<{
  props: SceneSunlitMinimalTypo["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const rawId = useId();
  const grainId = `wall-grain-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  // Preload Playfair Display / Instrument Serif for poetic minimal serif look
  const playfairFont = useCuratedFont("Playfair Display");
  const instrumentFont = useCuratedFont("Instrument Serif");

  const palette = WALL_PALETTES[props.surfaceStyle] ?? WALL_PALETTES.warm_wall;
  const serifFont =
    context.theme.fontHeading === "Instrument Serif"
      ? instrumentFont
      : playfairFont;
  const sceneDur = Math.max(30, context.sceneDurationInFrames);
  const minSide = Math.min(width, height);

  // Determine active text phrase from words[] (with optional wordSlotIds live overrides) or textSlot
  const resolvedWords = (props.words ?? []).map((w, idx) => {
    const slotKey = props.wordSlotIds?.[idx];
    const overridden = slotKey ? context.slots.texts[slotKey] : undefined;
    return {
      ...w,
      displayText: overridden ?? w.text,
    };
  });

  const fallbackSlotText = props.textSlot
    ? context.slots.texts[props.textSlot]
    : undefined;

  let activeText = fallbackSlotText || "";
  let phraseLocalFrame = frame;
  let phraseDuration = sceneDur;

  if (resolvedWords.length > 0) {
    let activeIdx = 0;
    for (let i = 0; i < resolvedWords.length; i++) {
      if (frame >= resolvedWords[i].atFrame) {
        activeIdx = i;
      }
    }
    const active = resolvedWords[activeIdx];
    const nextStart =
      activeIdx < resolvedWords.length - 1
        ? resolvedWords[activeIdx + 1].atFrame
        : active.endFrame ?? sceneDur;
    activeText = active.displayText;
    phraseLocalFrame = Math.max(0, frame - active.atFrame);
    phraseDuration = Math.max(24, nextStart - active.atFrame);
  }

  // Soft defocus-to-sharp entrance: blur(10px) -> blur(0px)
  const focusProgress = interpolate(phraseLocalFrame, [0, 26], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASING_SERENE,
  });
  const blurPx = interpolate(focusProgress, [0, 1], [10, 0]);
  const fadeOut = interpolate(
    phraseLocalFrame,
    [Math.max(18, phraseDuration - 16), phraseDuration],
    [1, resolvedWords.length > 1 ? 0.15 : 0.92],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const textOpacity = focusProgress * fadeOut;

  // Serene continuous slow zoom-out over the entire scene
  const slowZoomOut = interpolate(frame, [0, sceneDur], [1.06, 0.95], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASING_SERENE,
  });

  // Gently drifting diagonal window blinds shadow (gobo)
  const blindsShift = interpolate(frame, [0, sceneDur], [-55, 65], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const warmthPulse = 0.24 + Math.sin(frame / 48) * 0.08;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: palette.bg,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Subtle Wall / Archival Paper Grain */}
      <svg
        width={0}
        height={0}
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <filter id={grainId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.68"
              numOctaves={3}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Warm Ambient Sun Wash */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 70% at ${(44 + blindsShift * 0.18).toFixed(1)}% 34%, ${props.sunlightTint} 0%, rgba(255, 228, 184, 0) 74%)`,
          opacity: warmthPulse + 0.35,
          pointerEvents: "none",
        }}
      />

      {/* Centered Poetic Serif Typography (Defocus -> Sharp + Continuous Slow Zoom-Out) */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          maxWidth: "82%",
          textAlign: "center",
          transform: `scale(${slowZoomOut.toFixed(4)}) translate3d(0, ${interpolate(focusProgress, [0, 1], [14, 0]).toFixed(1)}px, 0)`,
          filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
          opacity: textOpacity,
          willChange: "transform, opacity, filter",
        }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: serifFont,
            fontSize: Math.round(minSide * 0.064),
            fontWeight: 500,
            fontStyle: "italic",
            lineHeight: 1.28,
            letterSpacing: "-0.015em",
            color: palette.text,
            textShadow:
              props.surfaceStyle === "soft_charcoal"
                ? "0 4px 28px rgba(0,0,0,0.45)"
                : "0 2px 18px rgba(255,248,236,0.45)",
          }}
        >
          {activeText}
        </p>
      </div>

      {/* Diagonal Window Blinds Shadow Overlay (Gobo) with blur(14px) */}
      <AbsoluteFill
        style={{
          zIndex: 20,
          pointerEvents: "none",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: "-45%",
            transform: `translate3d(${blindsShift.toFixed(1)}px, ${(blindsShift * 0.4).toFixed(1)}px, 0) rotate(${props.blindsAngleDeg}deg)`,
            backgroundImage: `repeating-linear-gradient(to bottom, ${palette.shadowColor} 0px, ${palette.shadowColor} 78px, transparent 78px, transparent 178px)`,
            filter: "blur(14px)",
            opacity: 0.9,
            willChange: "transform",
          }}
        />
      </AbsoluteFill>

      {/* Wall Grain + Edge Vignette */}
      <AbsoluteFill
        style={{
          zIndex: 25,
          filter: `url(#${grainId})`,
          opacity: 0.16,
          mixBlendMode:
            props.surfaceStyle === "soft_charcoal" ? "overlay" : "multiply",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          zIndex: 30,
          background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 50%, ${palette.vignette} 100%)`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
