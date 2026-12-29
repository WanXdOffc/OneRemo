import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer, useCuratedFont } from "../effects/KineticText";
import { EASING_EXPO_OUT, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneVinylTurntable } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface VinylTurntableProps {
  props: SceneVinylTurntable["props"];
  context: SceneRenderContext;
}

export const VinylTurntable: React.FC<VinylTurntableProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { theme, slots, sceneDurationInFrames, backgroundColor, foregroundColor, isDarkSurface } = context;

  const headingFont = useCuratedFont(theme.fontHeading);

  const sleeveSrc = slots.photos[props.sleevePhotoSlot];
  const centerLabelSrc = slots.photos[props.centerLabelPhotoSlot];
  const songTitle = slots.texts[props.songTitleSlot] ?? props.songTitleSlot;

  const slideOut = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });

  const vinylShiftX = interpolate(slideOut, [0, 1], [0, 235]);
  const spinDeg = ((frame / Math.max(1, fps)) * (props.spinRpm / 60) * 360) % 360;

  // Smooth zoom onto the black vinyl disc in second half, then pull back cleanly
  // to center the black disc at (50%, 50%) right before the Circular Iris Wipe!
  const safeDur = Math.max(30, sceneDurationInFrames);
  const zoomStart = Math.min(148, Math.max(8, Math.floor(safeDur * 0.42)));
  const zoomEnd = Math.min(safeDur - 8, zoomStart + 36);
  const pullBackStart = Math.min(
    Math.max(zoomEnd + 1, safeDur - 36),
    safeDur - 2
  );
  const zoomInVal = interpolate(frame, [zoomStart, Math.max(zoomStart + 1, zoomEnd)], [1, 1.5], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pullBackVal = interpolate(
    frame,
    [pullBackStart, Math.max(pullBackStart + 1, safeDur)],
    [0, 1],
    {
      easing: EASING_EXPO_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
  const vinylZoom = interpolate(pullBackVal, [0, 1], [zoomInVal, 1.15]);
  const vinylPanX = interpolate(
    frame,
    [zoomStart, Math.max(zoomStart + 1, zoomEnd)],
    [0, -225],
    {
      easing: EASING_EXPO_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const tonearmDeg = interpolate(frame, [10, 48], [-22, 12], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const underlineScale = interpolate(frame, [10, 42], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // First word ("Kenangan") sits above the vinyl; later words ("sing wingi.") appear in white over the dark spinning disc
  const firstWordCutoff = 160;
  const topWords = props.words.filter((w) => w.atFrame < firstWordCutoff);
  const discWords = props.words.filter((w) => w.atFrame >= firstWordCutoff);

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Zooming Turntable Stage */}
      <div
        style={{
          position: "relative",
          width: 1080,
          height: 1120,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          transform: `translate3d(${vinylPanX.toFixed(1)}px, 0, 0) scale(${vinylZoom.toFixed(4)})`,
          transformOrigin: "center center",
          willChange: "transform",
        }}
      >
        {/* Top Word ("Kenangan") + Thin Accent Underline with Dot */}
        <div
          style={{
            position: "absolute",
            top: 90,
            left: 90,
            right: 90,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
            zIndex: 10,
          }}
        >
          <ActiveWordsRenderer
            words={topWords}
            font={theme.fontHeading}
            fontSize={106}
            fontWeight={800}
            textColor={foregroundColor}
            accentColor={theme.secondaryAccent}
            highlightStyle="text"
          />
          {props.accentUnderline && frame < firstWordCutoff && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 0,
                transform: "rotate(5deg)",
                transformOrigin: "left center",
                opacity: interpolate(frame, [firstWordCutoff - 20, firstWordCutoff], [1, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              <div
                style={{
                  width: 390 * underlineScale,
                  height: 5,
                  borderRadius: 999,
                  backgroundColor: theme.secondaryAccent,
                }}
              />
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: theme.secondaryAccent,
                }}
              />
            </div>
          )}
        </div>

        {/* Album Sleeve + Spinning Vinyl + Chrome Tonearm */}
        <div
          style={{
            position: "relative",
            width: 980,
            height: 660,
            marginTop: 140,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Spinning Vinyl Disc */}
          <div
            style={{
              position: "absolute",
              width: 590,
              height: 590,
              borderRadius: "50%",
              transform: `translate3d(${vinylShiftX.toFixed(1)}px, 0, 0) rotate(${spinDeg.toFixed(2)}deg)`,
              willChange: "transform",
              background:
                "repeating-radial-gradient(circle at center, #0C0D11 0px, #0C0D11 4px, #1D1F28 5px, #0C0D11 7px)",
              boxShadow: isDarkSurface
                ? "0 30px 80px rgba(0,0,0,0.8)"
                : "0 28px 72px rgba(15,15,20,0.28)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* Realistic anisotropic vinyl sheen */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                background:
                  "conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.2) 24deg, transparent 58deg, transparent 180deg, rgba(255,255,255,0.16) 210deg, transparent 248deg)",
                pointerEvents: "none",
              }}
            />

            {/* Center Photo Label */}
            <div
              style={{
                position: "relative",
                width: 224,
                height: 224,
                borderRadius: "50%",
                overflow: "hidden",
                border: "5px solid rgba(255,255,255,0.16)",
                backgroundColor: theme.secondaryAccent,
              }}
            >
              {centerLabelSrc ? (
                <Img
                  src={centerLabelSrc}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : null}
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  transform: "translate(-50%, -50%)",
                  backgroundColor: backgroundColor,
                  border: "3px solid rgba(0,0,0,0.5)",
                }}
              />
            </div>
          </div>

          {/* Tilted Album Sleeve */}
          <div
            style={{
              position: "absolute",
              left: 44,
              width: 550,
              height: 550,
              borderRadius: 26,
              overflow: "hidden",
              backgroundColor: theme.secondaryAccent,
              transform: "rotate(-4deg)",
              boxShadow: isDarkSurface
                ? "0 34px 90px rgba(0,0,0,0.8)"
                : "0 32px 76px rgba(20,20,25,0.28)",
            }}
          >
            {sleeveSrc ? (
              <Img
                src={sleeveSrc}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : null}
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, transparent 60%, rgba(0,0,0,0.68) 100%)",
              }}
            />
            <div
              style={{
                position: "absolute",
                bottom: 24,
                left: 28,
                fontFamily: headingFont,
                fontSize: 36,
                fontWeight: 800,
                color: "#FFFFFF",
                letterSpacing: "-0.02em",
              }}
            >
              {songTitle}
            </div>
          </div>

          {/* Chrome Tonearm */}
          {props.showTonearm && (
            <div
              style={{
                position: "absolute",
                top: 12,
                right: 26,
                width: 130,
                height: 410,
                transformOrigin: "65px 52px",
                transform: `rotate(${tonearmDeg.toFixed(2)}deg)`,
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 8,
                  left: 22,
                  width: 86,
                  height: 86,
                  borderRadius: "50%",
                  background: "radial-gradient(circle at 35% 35%, #FFFFFF, #9AA0B0 70%, #555966)",
                  boxShadow: "0 10px 26px rgba(0,0,0,0.3)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: 52,
                  left: 58,
                  width: 14,
                  height: 280,
                  borderRadius: 7,
                  background: "linear-gradient(90deg, #F0F2F7, #8B90A0, #E0E3EC)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: 34,
                  left: 42,
                  width: 40,
                  height: 64,
                  borderRadius: 8,
                  backgroundColor: "#14161C",
                  transform: "rotate(18deg)",
                  borderBottom: `6px solid ${theme.secondaryAccent}`,
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Overlay White Words over Zoomed Vinyl Disc ("sing wingi.") */}
      {discWords.length > 0 && (
        <div
          style={{
            position: "absolute",
            top: 860,
            left: 120,
            right: 120,
            zIndex: 20,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <ActiveWordsRenderer
            words={discWords}
            font={theme.fontHeading}
            fontSize={108}
            fontWeight={800}
            textColor="#FFFFFF"
            accentColor={theme.accentColor}
            highlightStyle="text"
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
