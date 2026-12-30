import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import {
  CircularOrbitTextRing,
  KawaiiFaceDoodleOverlay,
} from "../effects/Batch01Primitives";
import { JJ3DCameraRig } from "../effects/JJ3DCameraRig";
import { ActiveWordsRenderer, computeAutoFitFontSize } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import type { SceneDoodleFrameStickerJj } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface DoodleFrameStickerJjProps {
  props: SceneDoodleFrameStickerJj["props"];
  context: SceneRenderContext;
}

/**
 * `DOODLE_FRAME_STICKER_JJ` — Batch 01 Video 6 kawaii doodle-framed JJ showcase:
 * - Pastel/mauve 15fps stop-motion B&W doodle wallpaper behind double-bordered card
 * - Jagged dark torn-paper corners framing the outer perimeter
 * - Inner photo stage powered by `JJ3DCameraRig` + `<MotionTile>` beat bounce
 * - Optional rotating `CircularOrbitTextRing` & 15fps `KawaiiFaceDoodleOverlay`
 * - Alternating edge die-cut sticker lyrics
 */
export const DoodleFrameStickerJj: React.FC<DoodleFrameStickerJjProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const {
    photoSlots,
    cutFrames = [0, 45, 90, 135],
    frameBgColor = "#D8B4C4",
    innerBorderColor = "#FFF5F8",
    cornerAccentColor = "#18181B",
    stickerOutlineColor = "#FFFFFF",
    stopMotionFps = 15,
    showFaceDoodles = true,
    showOrbitTextRing = true,
    orbitRingText = "ALWAYS WITH YOU ★ ",
    words = [],
  } = props;

  const sortedCuts = [...cutFrames].sort((a, b) => a - b);
  let cutIdx = 0;
  for (let i = 0; i < sortedCuts.length; i++) {
    if (frame >= sortedCuts[i]) cutIdx = i;
  }

  const slotId = photoSlots[cutIdx % Math.max(1, photoSlots.length)] ?? "";
  const photoUrl = context.slots.photos[slotId];
  const minSide = Math.min(width, height);

  // 15fps quantized doodle wallpaper jitter
  const step = Math.max(1, Math.round(fps / Math.max(6, stopMotionFps)));
  const qFrame = Math.floor(frame / step) * step;
  const doodleShiftX = (qFrame * 3) % 120;
  const doodleShiftY = (qFrame * 2) % 120;
  const cornerSize = Math.round(minSide * 0.21);

  return (
    <AbsoluteFill style={{ backgroundColor: frameBgColor, overflow: "hidden" }}>
      {/* 15fps Stop-Motion Hand-Drawn Doodle Wallpaper Pattern */}
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, opacity: 0.24, pointerEvents: "none" }}
      >
        <defs>
          <pattern
            id="doodle_wall_pat"
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${doodleShiftX}, ${doodleShiftY})`}
          >
            <path
              d="M22 26 L26 14 L30 26 L42 30 L30 34 L26 46 L22 34 L10 30 Z"
              fill="none"
              stroke="#18181B"
              strokeWidth="2.5"
            />
            <path
              d="M84 44 C 74 32 68 44 84 58 C 100 44 94 32 84 44 Z"
              fill="none"
              stroke="#18181B"
              strokeWidth="2.5"
            />
            <circle cx="38" cy="90" r="10" fill="none" stroke="#18181B" strokeWidth="2.5" strokeDasharray="4 4" />
            <path d="M78 96 Q 92 80 106 96" fill="none" stroke="#18181B" strokeWidth="2.8" strokeLinecap="round" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#doodle_wall_pat)" />
      </svg>

      {/* Jagged Dark Torn-Paper Corners */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <polygon
          points={`0,0 ${cornerSize},0 ${cornerSize * 0.72},${cornerSize * 0.26} ${cornerSize * 0.34},${cornerSize * 0.56} 0,${cornerSize}`}
          fill={cornerAccentColor}
        />
        <polygon
          points={`${width},0 ${width - cornerSize},0 ${width - cornerSize * 0.72},${cornerSize * 0.26} ${width - cornerSize * 0.34},${cornerSize * 0.56} ${width},${cornerSize}`}
          fill={cornerAccentColor}
        />
        <polygon
          points={`0,${height} ${cornerSize},${height} ${cornerSize * 0.72},${height - cornerSize * 0.26} ${cornerSize * 0.34},${height - cornerSize * 0.56} 0,${height - cornerSize}`}
          fill={cornerAccentColor}
        />
        <polygon
          points={`${width},${height} ${width - cornerSize},${height} ${width - cornerSize * 0.72},${height - cornerSize * 0.26} ${width - cornerSize * 0.34},${height - cornerSize * 0.56} ${width},${height - cornerSize}`}
          fill={cornerAccentColor}
        />
      </svg>

      {/* Double-Border Framed Center Photo Window with 3D JJ Bounce */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: `${Math.round(height * 0.11)}px ${Math.round(width * 0.09)}px`,
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            padding: 14,
            borderRadius: 34,
            backgroundColor: innerBorderColor,
            border: `5px solid ${cornerAccentColor}`,
            boxShadow: `12px 14px 0px ${cornerAccentColor}`,
          }}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              borderRadius: 22,
              overflow: "hidden",
              border: `3px solid ${cornerAccentColor}`,
            }}
          >
            <JJ3DCameraRig
              beatFrames={sortedCuts}
              choreography="whip_bounce"
              perspectivePx={1150}
              panStrengthPx={65}
              zPunchPx={95}
              rotateYDeg={9}
              rotateZDeg={5}
              blurIntensity={0.48}
              flashIntensity={0.35}
              rgbSplitOnBeat={false}
              useMotionTile
            >
              <TreatedPhoto
                src={photoUrl}
                treatment="high_contrast"
                objectFit="cover"
              />
            </JJ3DCameraRig>

            {/* 15fps Kawaii Face Doodle Stickers */}
            {showFaceDoodles && (
              <KawaiiFaceDoodleOverlay
                accentColor="#FF6B9D"
                secondaryColor="#FFE066"
                stopMotionFps={stopMotionFps}
              />
            )}
          </div>

          {/* Rotating Circular Orbit Text Ring Stamp at Top-Right Corner */}
          {showOrbitTextRing && (
            <div
              style={{
                position: "absolute",
                right: -46,
                top: -46,
                pointerEvents: "none",
              }}
            >
              <CircularOrbitTextRing
                text={orbitRingText}
                radius={94}
                fontSize={18}
                color={cornerAccentColor}
                font="Fredoka"
                speedDegPerSec={38}
              />
            </div>
          )}
        </div>
      </AbsoluteFill>

      {/* Die-Cut Sticker Lyrics Alternating Near Bottom Edge */}
      {words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: Math.round(height * 0.065),
            paddingLeft: Math.round(width * 0.07),
            paddingRight: Math.round(width * 0.07),
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={words.map((w) => ({
              ...w,
              textStyle: w.textStyle === "solid" ? "sticker_outline" : w.textStyle,
              strokeColor: w.strokeColor ?? stickerOutlineColor,
            }))}
            font="Lilita One"
            fontSize={computeAutoFitFontSize(
              words[0]?.text ?? "KAWAII",
              Math.round(width * 0.84),
              Math.round(minSide * 0.095),
              36,
              2
            )}
            textColor="#18181B"
            accentColor="#EC4899"
            highlightStyle="pill"
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
