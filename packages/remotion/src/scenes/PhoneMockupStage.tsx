import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { AudioWaveform, useCuratedFont } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { ScenePhoneMockupStage } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface PhoneMockupStageProps {
  props: ScenePhoneMockupStage["props"];
  context: SceneRenderContext;
}

export const PhoneMockupStage: React.FC<PhoneMockupStageProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const {
    theme,
    slots,
    sceneDurationInFrames,
    backgroundColor,
    foregroundColor,
    isDarkSurface,
  } = context;

  const headingFont = useCuratedFont(theme.fontHeading);
  const photoSrc = slots.photos[props.photoSlot];
  const lyricsBg = theme.lyricsBackground ?? "#421E34";

  // Phase 1 (0..48f): Full-screen portrait photo zooms smoothly OUT into tilted metallic iPhone Pro
  const pullOut = interpolate(frame, [0, 40], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Phase 2 (48..148f): Phone glides smoothly down-right out of frame while "Isih ||| tak" pans horizontally
  const slideStart = props.slideDownAtFrame ?? 48;
  const slideOutSpring =
    frame >= slideStart
      ? spring({
          frame: frame - slideStart,
          fps,
          config: { damping: 16, stiffness: 150 },
        })
      : 0;

  // Phase 3 (150..215f): Phone rises smoothly back up underneath "tunggoni."
  const reRiseStart = slideStart + 102;
  const reRiseSpring =
    frame >= reRiseStart
      ? spring({
          frame: frame - reRiseStart,
          fps,
          config: { damping: 16, stiffness: 140 },
        })
      : 0;

  // Phase 4 (212..254f): Phone tilts to -7deg & zooms smoothly into Scene 3 deep plum #421E34
  const exitStart = Math.max(120, sceneDurationInFrames - 28);
  const exitDive = interpolate(
    frame,
    [exitStart, sceneDurationInFrames + 12],
    [0, 1],
    {
      easing: EASING_EXPO_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const phoneBaseScale = interpolate(pullOut, [0, 1], [1.74, 0.96]);
  const phoneScale = interpolate(exitDive, [0, 1], [phoneBaseScale, 1.5]);

  const phoneYBase =
    interpolate(pullOut, [0, 1], [-180, 290]) +
    interpolate(slideOutSpring, [0, 1], [0, 920]) -
    interpolate(reRiseSpring, [0, 1], [0, 560]);
  const phoneY = interpolate(exitDive, [0, 1], [phoneYBase, -30]);

  const phoneXBase =
    interpolate(slideOutSpring, [0, 1], [0, 160]) -
    interpolate(reRiseSpring, [0, 1], [0, 160]);
  const phoneX = interpolate(exitDive, [0, 1], [phoneXBase, 0]);

  const settledTilt = interpolate(pullOut, [0, 1], [0, props.initialTiltDeg]);
  const tiltDeg = interpolate(exitDive, [0, 1], [settledTilt, -7]);

  const plumOverlayOpacity = interpolate(exitDive, [0.15, 0.92], [0, 0.95], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // -------------------------------------------------------------------------
  // Editorial Horizontal Panning Typography ("Isih   |||   tak" -> "tunggoni.")
  // -------------------------------------------------------------------------
  const w0 = props.words[0]; // "Isih"
  const w1 = props.words[1]; // "tak"
  const w2 = props.words[2]; // "tunggoni."

  const w0Spring = w0 && frame >= w0.atFrame
    ? spring({ frame: frame - w0.atFrame, fps, config: { damping: 16, stiffness: 180 } })
    : 0;
  const w1Spring = w1 && frame >= w1.atFrame
    ? spring({ frame: frame - w1.atFrame, fps, config: { damping: 16, stiffness: 180 } })
    : 0;
  const w2Spring = w2 && frame >= w2.atFrame
    ? spring({ frame: frame - w2.atFrame, fps, config: { damping: 16, stiffness: 180 } })
    : 0;

  // Horizontal pan: centered on "Isih" -> pans left to reveal waveform & magenta "tak"!
  const rowPanX = interpolate(w1Spring, [0, 1], [210, -140]);
  // When "tunggoni." enters, "Isih ||| tak" floats up smoothly and becomes a subtle 12% ghost!
  const rowFloatUpY = interpolate(w2Spring, [0, 1], [0, -180]);
  const rowOpacity =
    (w0 && frame >= w0.atFrame
      ? interpolate(w0Spring, [0, 0.7], [0, 1], { extrapolateRight: "clamp" })
      : 0) *
    interpolate(w2Spring, [0, 1], [1, 0.14]) *
    (1 - plumOverlayOpacity);

  const w2Opacity =
    (w2 && frame >= w2.atFrame
      ? interpolate(w2Spring, [0, 0.75], [0, 1], { extrapolateRight: "clamp" })
      : 0) *
    interpolate(exitDive, [0, 0.5], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "flex-start",
      }}
    >
      {/* Background color smoothly melts into #421E34 before Scene 3 */}
      {plumOverlayOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: lyricsBg,
            opacity: plumOverlayOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Horizontal Editorial Ribbon: "Isih   ||||||   tak" */}
      {rowOpacity > 0.01 && w0 && (
        <div
          style={{
            position: "absolute",
            top: 840,
            left: 0,
            right: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 44,
            opacity: rowOpacity,
            transform: `translate3d(${rowPanX.toFixed(1)}px, ${rowFloatUpY.toFixed(1)}px, 0) rotate(-3deg)`,
            willChange: "transform, opacity",
            zIndex: 8,
          }}
        >
          <span
            style={{
              fontFamily: headingFont,
              fontSize: 132,
              fontWeight: 800,
              letterSpacing: "-0.04em",
              color: foregroundColor,
              transform: `translate3d(0, ${interpolate(w0Spring, [0, 1], [40, 0]).toFixed(1)}px, 0)`,
            }}
          >
            {w0.text}
          </span>

          <div
            style={{
              opacity: interpolate(w0Spring, [0.4, 1], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              transform: `scaleX(${interpolate(w0Spring, [0.3, 1], [0.4, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }).toFixed(3)})`,
            }}
          >
            <AudioWaveform
              color={theme.accentColor}
              barCount={17}
              height={74}
              width={210}
              barWidth={5.5}
              gap={6}
            />
          </div>

          {w1 && (
            <span
              style={{
                fontFamily: headingFont,
                fontSize: 132,
                fontWeight: 800,
                letterSpacing: "-0.04em",
                color: theme.secondaryAccent,
                opacity: interpolate(w1Spring, [0, 0.7], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                transform: `translate3d(0, ${interpolate(w1Spring, [0, 1], [42, 0]).toFixed(1)}px, 0)`,
              }}
            >
              {w1.text}
            </span>
          )}
        </div>
      )}

      {/* Closing Word: "tunggoni." above the rising metallic iPhone */}
      {w2 && w2Opacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 660,
            left: 64,
            right: 64,
            display: "flex",
            justifyContent: "center",
            opacity: w2Opacity,
            transform: `translate3d(0, ${interpolate(w2Spring, [0, 1], [54, 0]).toFixed(1)}px, 0) rotate(-2.5deg)`,
            willChange: "transform, opacity",
            zIndex: 9,
          }}
        >
          <span
            style={{
              fontFamily: headingFont,
              fontSize: 126,
              fontWeight: 800,
              letterSpacing: "-0.04em",
              color: foregroundColor,
            }}
          >
            {w2.text}
          </span>
        </div>
      )}

      {/* Metallic Silver Titanium iPhone Pro Mockup */}
      <div
        style={{
          position: "absolute",
          top: 300,
          perspective: 1400,
          zIndex: 12,
          transform: `translate3d(${phoneX.toFixed(1)}px, ${phoneY.toFixed(1)}px, 0) scale(${phoneScale.toFixed(4)})`,
          willChange: "transform",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 680,
            height: 1380,
            borderRadius: 96,
            padding: 18,
            background:
              "linear-gradient(135deg, #F2F3F7 0%, #B4B8C4 28%, #636774 52%, #D7DAE3 78%, #8F94A2 100%)",
            boxShadow: isDarkSurface
              ? "0 48px 110px rgba(0,0,0,0.75)"
              : "0 42px 96px rgba(18,18,26,0.22)",
            transform: `translate3d(0, 0, 0) rotate(${tiltDeg.toFixed(2)}deg)`,
            willChange: "transform",
          }}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              borderRadius: 80,
              padding: 10,
              backgroundColor: "#0B0B0E",
            }}
          >
            <div
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                borderRadius: 72,
                overflow: "hidden",
                backgroundColor: "#14151A",
              }}
            >
              {photoSrc ? (
                <MotionTile>
                  <Img
                    src={photoSrc}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                </MotionTile>
              ) : (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    background: `linear-gradient(160deg, ${theme.accentColor}, ${theme.secondaryAccent})`,
                  }}
                />
              )}

              {plumOverlayOpacity > 0.01 && (
                <AbsoluteFill
                  style={{
                    backgroundColor: lyricsBg,
                    opacity: plumOverlayOpacity,
                  }}
                />
              )}

              {props.showDynamicIsland && (
                <div
                  style={{
                    position: "absolute",
                    top: 28,
                    left: "50%",
                    transform: "translate3d(-50%, 0, 0)",
                    width: 248,
                    height: 54,
                    borderRadius: 999,
                    backgroundColor: "#060608",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0 14px",
                  }}
                >
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 9,
                      overflow: "hidden",
                      backgroundColor: theme.accentColor,
                    }}
                  >
                    {photoSrc ? (
                      <Img
                        src={photoSrc}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : null}
                  </div>
                  <AudioWaveform
                    color={theme.accentColor}
                    barCount={5}
                    height={24}
                    width={46}
                    barWidth={3.5}
                    gap={4}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
