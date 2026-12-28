import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer } from "../effects/KineticText";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { SceneFilmStripRoll } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

export const FilmStripRoll: React.FC<{
  props: SceneFilmStripRoll["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const monoFont = useCuratedFont("JetBrains Mono");
  const isHorizontal = props.orientation === "horizontal";
  const minSide = Math.min(width, height);

  const photos = props.photoSlots
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));
  const safePhotos = photos.length > 0 ? photos : [""];

  const stopDur = Math.max(15, props.stopDurationFrames);
  const travelDur = 22;
  const stepCycle = stopDur + travelDur;

  // Compute smooth stopped-then-gliding film strip index progress
  const totalSteps = Math.max(1, safePhotos.length);
  const currentCycle = Math.min(
    totalSteps - 1,
    Math.floor(frame / stepCycle)
  );
  const inCycleFrame = frame - currentCycle * stepCycle;
  const glideU =
    currentCycle < totalSteps - 1
      ? interpolate(inCycleFrame, [stopDur, stepCycle], [0, 1], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;
  const stripIndexFloat = currentCycle + glideU;

  // Subtle slow zoom-in while stopped on each frame
  const stopZoom = interpolate(inCycleFrame, [0, stopDur], [1.0, 1.055], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Responsive film strip cell geometry
  const frameW = isHorizontal
    ? Math.round(minSide * 0.72)
    : Math.round(minSide * 0.74);
  const frameH = isHorizontal
    ? Math.round(minSide * 0.56)
    : Math.round(minSide * 0.58);
  const gap = 36;
  const cellPitch = (isHorizontal ? frameW : frameH) + gap;
  const railThickness = 56;
  const stripCrossSize = (isHorizontal ? frameH : frameW) + railThickness * 2;

  const translatePrimary = -stripIndexFloat * cellPitch;
  const sheenPos = ((frame * 2.4) % 160) - 30;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0B0A09",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Warm Darkroom Ambient Light Wash */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 42%, rgba(255, 198, 128, 0.14) 0%, rgba(12, 10, 9, 0.94) 72%)",
        }}
      />

      {/* Film Strip Container */}
      <div
        style={{
          position: "relative",
          width: isHorizontal ? width : stripCrossSize,
          height: isHorizontal ? stripCrossSize : height,
          backgroundColor: "#141210",
          boxShadow:
            "0 36px 90px rgba(0,0,0,0.85), inset 0 0 0 2px rgba(255,214,148,0.12)",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `rotate(${isHorizontal ? -1.4 : 1.2}deg)`,
        }}
      >
        {/* Moving 35mm Film Ribbon */}
        <div
          style={{
            position: "absolute",
            display: "flex",
            flexDirection: isHorizontal ? "row" : "column",
            alignItems: "center",
            gap,
            left: isHorizontal ? width / 2 - frameW / 2 : railThickness,
            top: isHorizontal ? railThickness : height / 2 - frameH / 2,
            transform: isHorizontal
              ? `translate3d(${translatePrimary.toFixed(1)}px, 0, 0)`
              : `translate3d(0, ${translatePrimary.toFixed(1)}px, 0)`,
            willChange: "transform",
          }}
        >
          {safePhotos.map((url, idx) => {
            const isFocused = Math.abs(idx - stripIndexFloat) < 0.45;
            const frameCode = `${String(idx + 1).padStart(2, "0")}A`;
            const sprocketsCount = isHorizontal ? 8 : 6;

            return (
              <div
                key={idx}
                style={{
                  position: "relative",
                  width: frameW,
                  height: frameH,
                  flexShrink: 0,
                  backgroundColor: "#080808",
                  borderRadius: 6,
                  overflow: "visible",
                }}
              >
                {/* Sprocket Holes & Amber Negative Edge Markings */}
                {[-1, 1].map((side) => (
                  <div
                    key={side}
                    style={{
                      position: "absolute",
                      display: "flex",
                      flexDirection: isHorizontal ? "row" : "column",
                      justifyContent: "space-between",
                      alignItems: "center",
                      ...(isHorizontal
                        ? {
                            left: 12,
                            right: 12,
                            height: railThickness - 14,
                            top: side === -1 ? -(railThickness - 7) : frameH + 7,
                          }
                        : {
                            top: 12,
                            bottom: 12,
                            width: railThickness - 14,
                            left: side === -1 ? -(railThickness - 7) : frameW + 7,
                          }),
                    }}
                  >
                    {Array.from({ length: sprocketsCount }).map((_, sIdx) => (
                      <div
                        key={sIdx}
                        style={{
                          width: isHorizontal ? 26 : 18,
                          height: isHorizontal ? 18 : 26,
                          borderRadius: 4,
                          backgroundColor: "#060605",
                          boxShadow:
                            "inset 0 1px 3px rgba(0,0,0,0.9), 0 0 0 1px rgba(255,255,255,0.08)",
                        }}
                      />
                    ))}
                  </div>
                ))}

                {/* Monospace Film Stock & Frame Number Edge Print */}
                <div
                  style={{
                    position: "absolute",
                    ...(isHorizontal
                      ? { bottom: -railThickness + 2, left: 16, right: 16 }
                      : { top: -24, left: 6, right: 6 }),
                    display: "flex",
                    justifyContent: "space-between",
                    fontFamily: monoFont,
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: "0.14em",
                    color: "#E8A24A",
                    opacity: 0.85,
                    pointerEvents: "none",
                  }}
                >
                  <span>{props.filmStockLabel}</span>
                  <span>
                    {frameCode} · 35MM
                  </span>
                </div>

                {/* Inner Photo Aperture with Gentle Stop Zoom */}
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: 6,
                    overflow: "hidden",
                    border: "2px solid rgba(255, 224, 178, 0.14)",
                    boxShadow: "inset 0 0 24px rgba(0,0,0,0.45)",
                  }}
                >
                  {url ? (
                    <Img
                      src={url}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        transform: `scale(${(isFocused ? stopZoom : 1.0).toFixed(4)})`,
                        filter: isFocused
                          ? "contrast(1.06) saturate(1.08)"
                          : "brightness(0.68) contrast(0.95)",
                        willChange: "transform",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        background: "linear-gradient(135deg, #2B2621, #171412)",
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Diagonal Analog Celluloid Sheen */}
        <AbsoluteFill
          style={{
            background: `linear-gradient(115deg, transparent ${sheenPos}%, rgba(255,232,190,0.11) ${sheenPos + 12}%, transparent ${sheenPos + 24}%)`,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      </div>

      {/* Synchronized Kinetic Words Caption Overlay */}
      {props.words.length > 0 && (
        <div
          style={{
            position: "absolute",
            left: "8%",
            right: "8%",
            bottom: isHorizontal ? "7%" : "9%",
            zIndex: 20,
          }}
        >
          <ActiveWordsRenderer
            words={props.words}
            font={context.theme.fontHeading}
            fontSize={Math.round(minSide * 0.056)}
            textColor="#FBF6EC"
            accentColor={context.theme.accentColor}
            highlightStyle="glow"
            textStyle="editorial_shadow"
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
