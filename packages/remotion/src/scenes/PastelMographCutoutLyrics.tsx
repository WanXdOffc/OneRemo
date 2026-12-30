import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { EyeCensorBar, PerCharWordMorph } from "../effects/Batch01Primitives";
import { ActiveWordsRenderer, computeAutoFitFontSize } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { ScenePastelMographCutoutLyrics } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface PastelMographCutoutLyricsProps {
  props: ScenePastelMographCutoutLyrics["props"];
  context: SceneRenderContext;
}

/**
 * `PASTEL_MOGRAPH_CUTOUT_LYRICS` — Batch 01 Video 1 signature pastel motion-graphics stage:
 * 1. `cutout_morph`: Pastel-pink graph grid + curved SVG arrows + B&W subject cutout with offset
 *    pink silhouette echo + EyeCensorBar + `PerCharWordMorph` ("berbeda" -> "bersama").
 * 2. `strip_slice`: 3 alternating horizontal photo strips sliding in opposite directions.
 * 3. `micro_grid_outro`: Rapidly popping 3x3 monochrome editorial photo mosaic.
 * 4. `combined`: Flows through all 3 phases across the scene duration!
 */
export const PastelMographCutoutLyrics: React.FC<PastelMographCutoutLyricsProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const {
    photoSlots,
    stageMode = "combined",
    gridBgColor = "#EFAAC4",
    gridLineColor = "#F8D6E4",
    silhouetteColor = "#F48FB1",
    morphFromWord = "berbeda",
    morphToWord = "bersama",
    morphAtFrame = 48,
    morphWordSlot,
    showEyeCensorBar = true,
    censorBarText = "EYES ONLY",
    showCurvedArrows = true,
    words = [],
  } = props;

  const t = frame / Math.max(1, fps);
  const minSide = Math.min(width, height);
  const photos = photoSlots.map((slot) => context.slots.photos[slot]);
  const primaryPhoto = photos[0];
  const resolvedToWord =
    (morphWordSlot ? context.slots.texts[morphWordSlot] : undefined) ?? morphToWord;

  // Determine active sub-phase when stageMode === "combined"
  const stripStart = Math.round(durationInFrames * 0.52);
  const gridStart = Math.round(durationInFrames * 0.76);
  const activePhase =
    stageMode !== "combined"
      ? stageMode
      : frame < stripStart
        ? "cutout_morph"
        : frame < gridStart
          ? "strip_slice"
          : "micro_grid_outro";

  const cutoutEnter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 160 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: gridBgColor,
        backgroundImage: `linear-gradient(${gridLineColor} 2px, transparent 2px), linear-gradient(90deg, ${gridLineColor} 2px, transparent 2px)`,
        backgroundSize: "54px 54px",
        backgroundPosition: `${(t * 22).toFixed(1)}px ${(t * 14).toFixed(1)}px`,
        overflow: "hidden",
      }}
    >
      {/* PHASE 1: Cutout + Pink Silhouette Echo + Curved Arrows + PerCharWordMorph */}
      {activePhase === "cutout_morph" && (
        <AbsoluteFill>
          {/* Decorative Curved Editorial Arrows */}
          {showCurvedArrows && (
            <svg
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            >
              <path
                d={`M ${width * 0.12} ${height * 0.24} Q ${width * 0.08} ${
                  height * 0.44
                } ${width * 0.24} ${height * 0.48}`}
                fill="none"
                stroke="#18151A"
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray="12 10"
              />
              <polygon
                points={`${width * 0.24},${height * 0.48} ${width * 0.21},${
                  height * 0.46
                } ${width * 0.215},${height * 0.5}`}
                fill="#18151A"
              />
              <path
                d={`M ${width * 0.88} ${height * 0.22} Q ${width * 0.92} ${
                  height * 0.4
                } ${width * 0.78} ${height * 0.46}`}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={6}
                strokeLinecap="round"
              />
            </svg>
          )}

          {/* Monochrome Subject Card with Offset Pastel-Pink Silhouette Echo */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "43%",
              width: Math.round(minSide * 0.62),
              height: Math.round(minSide * 0.78),
              transform: `translate(-50%, -50%) translate3d(0px, ${interpolate(
                cutoutEnter,
                [0, 1],
                [56, 0]
              ).toFixed(2)}px, 0px) rotate(${(Math.sin(t * 2.2) * 2.2 - 2).toFixed(
                2
              )}deg)`,
            }}
          >
            {/* Offset Silhouette Shadow */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 24,
                backgroundColor: silhouetteColor,
                transform: "translate3d(24px, 22px, 0px)",
                boxShadow: "0 18px 42px rgba(155, 38, 92, 0.26)",
              }}
            />
            {/* Main B&W Editorial Photo */}
            <div
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                borderRadius: 24,
                overflow: "hidden",
                border: "8px solid #FFFFFF",
                boxShadow: "0 20px 48px rgba(0,0,0,0.22)",
              }}
            >
              <TreatedPhoto
                src={primaryPhoto}
                treatment="editorial_bw"
                objectFit="cover"
              />
              {showEyeCensorBar && (
                <EyeCensorBar
                  text={censorBarText}
                  barColor="#18151A"
                  textColor={gridLineColor}
                  tiltDeg={-3}
                  widthPct={74}
                  topPct={36}
                />
              )}
            </div>
          </div>

          {/* PerCharWordMorph ("berbeda" -> "bersama") Headline Pill */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              bottom: Math.round(height * 0.14),
              transform: "translateX(-50%)",
              padding: "16px 38px",
              borderRadius: 24,
              backgroundColor: "rgba(255, 255, 255, 0.94)",
              border: "4px solid #18151A",
              boxShadow: "10px 10px 0px #18151A",
            }}
          >
            <PerCharWordMorph
              fromWord={morphFromWord}
              toWord={resolvedToWord}
              morphAtFrame={morphAtFrame}
              font={context.theme.fontHeading}
              fontSize={Math.round(minSide * 0.082)}
              textColor="#18151A"
              accentColor="#DB2777"
            />
          </div>
        </AbsoluteFill>
      )}

      {/* PHASE 2: 3 Alternating Horizontal Photo Strips */}
      {activePhase === "strip_slice" && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            gap: 24,
            padding: `${Math.round(height * 0.09)}px 0px`,
          }}
        >
          {[0, 1, 2].map((stripIdx) => {
            const localF = Math.max(0, frame - (stageMode === "combined" ? stripStart : 0) - stripIdx * 4);
            const slideP = interpolate(localF, [0, 18], [0, 1], {
              easing: EASING_EXPO_OUT,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const dir = stripIdx % 2 === 0 ? 1 : -1;
            const offsetX = (1 - slideP) * width * 0.9 * dir + Math.sin(t * 2.5 + stripIdx) * 14 * dir;
            const stripUrl = photos[stripIdx % Math.max(1, photos.length)] ?? primaryPhoto;

            return (
              <div
                key={stripIdx}
                style={{
                  width: Math.round(width * 0.92),
                  height: Math.round(height * 0.23),
                  borderRadius: 20,
                  overflow: "hidden",
                  border: "6px solid #FFFFFF",
                  boxShadow: "0 16px 36px rgba(24,21,26,0.22)",
                  transform: `translate3d(${offsetX.toFixed(2)}px, 0px, 0px)`,
                }}
              >
                <TreatedPhoto
                  src={stripUrl}
                  treatment={stripIdx === 1 ? "high_contrast" : "editorial_bw"}
                  objectFit="cover"
                />
              </div>
            );
          })}
        </AbsoluteFill>
      )}

      {/* PHASE 3: 3x3 Monochrome Micro-Grid Outro */}
      {activePhase === "micro_grid_outro" && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            padding: Math.round(width * 0.06),
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 16,
              width: Math.round(minSide * 0.86),
              height: Math.round(minSide * 0.86),
            }}
          >
            {Array.from({ length: 9 }).map((_, idx) => {
              const baseF = stageMode === "combined" ? gridStart : 0;
              const tilePop = spring({
                frame: Math.max(0, frame - baseF - idx * 2),
                fps,
                config: { damping: 13, stiffness: 220 },
              });
              const tileUrl = photos[idx % Math.max(1, photos.length)] ?? primaryPhoto;
              return (
                <div
                  key={idx}
                  style={{
                    borderRadius: 16,
                    overflow: "hidden",
                    border: idx === 4 ? "5px solid #DB2777" : "4px solid #FFFFFF",
                    boxShadow: "0 10px 24px rgba(0,0,0,0.18)",
                    transform: `scale(${interpolate(tilePop, [0, 1], [0.35, 1]).toFixed(4)})`,
                    opacity: interpolate(tilePop, [0, 0.5], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    }),
                  }}
                >
                  <TreatedPhoto
                    src={tileUrl}
                    treatment={idx === 4 ? "high_contrast" : "editorial_bw"}
                    objectFit="cover"
                  />
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      )}

      {/* Optional Timed Lyrics Overlay */}
      {words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-start",
            alignItems: "center",
            paddingTop: Math.round(height * 0.07),
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={words}
            font={context.theme.fontHeading}
            fontSize={computeAutoFitFontSize(
              words[0]?.text ?? "MOGRAPH",
              Math.round(width * 0.86),
              Math.round(minSide * 0.076),
              32,
              2
            )}
            textColor="#18151A"
            accentColor="#DB2777"
            highlightStyle="pill"
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
