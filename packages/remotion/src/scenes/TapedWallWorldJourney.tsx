import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { ActiveWordsRenderer, AutoFitText, computeAutoFitFontSize } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import { WorldCamera, WorldNode, type WorldCameraKeyframe } from "../effects/WorldCamera";
import type { SceneTapedWallWorldJourney } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface TapedWallWorldJourneyProps {
  props: SceneTapedWallWorldJourney["props"];
  context: SceneRenderContext;
}

/**
 * `TAPED_WALL_WORLD_JOURNEY` — Batch 01 Video 5 warm plaster gallery wall explored in 3D space:
 * Places taped photo prints, red pushpins, handwritten note card, and open scrapbook spread
 * across a wide `<WorldCamera>` coordinate board with velocity-mapped directional motion blur!
 */
export const TapedWallWorldJourney: React.FC<TapedWallWorldJourneyProps> = ({
  props,
  context,
}) => {
  const { width, height, durationInFrames } = useVideoConfig();
  const {
    photoSlots,
    wallColor = "#E6DDD0",
    tapeColor = "#F4E8C1",
    pinColor = "#DC2626",
    noteTitleSlot,
    noteTitleText = "Memories",
    noteBodySlot,
    noteBodyText = "Every frame tells our story.",
    showOpenScrapbook = true,
    motionBlurIntensity = 1.1,
    words = [],
  } = props;

  const photos = photoSlots.map((slot) => context.slots.photos[slot]);
  const resolvedTitle =
    (noteTitleSlot ? context.slots.texts[noteTitleSlot] : undefined) ?? noteTitleText;
  const resolvedBody =
    (noteBodySlot ? context.slots.texts[noteBodySlot] : undefined) ?? noteBodyText;

  const minSide = Math.min(width, height);
  const dur = Math.max(90, durationInFrames);

  // World-space coordinates for up to 4 stations on the taped plaster wall
  const stops = [
    { x: -340, y: -220, z: 0, rot: -4 },
    { x: 320, y: -160, z: 40, rot: 3.5 },
    { x: -240, y: 260, z: 20, rot: 2.8 },
    { x: 280, y: 240, z: 70, rot: -3.2 },
  ];

  // Camera flies dynamically from print to print with velocity directional blur
  const cameraKeyframes: WorldCameraKeyframe[] = [
    {
      frame: 0,
      x: stops[0].x,
      y: stops[0].y,
      z: 60,
      zoom: 1.12,
      rotateX: 2,
      rotateY: -4,
      rotateZ: -2,
      easing: [0.16, 1, 0.3, 1],
    },
    {
      frame: Math.round(dur * 0.34),
      x: stops[1].x,
      y: stops[1].y,
      z: 90,
      zoom: 1.15,
      rotateX: -1.5,
      rotateY: 4.5,
      rotateZ: 2.2,
      easing: [0.85, 0, 0.15, 1],
    },
    {
      frame: Math.round(dur * 0.68),
      x: stops[2].x,
      y: stops[2].y,
      z: 80,
      zoom: 1.14,
      rotateX: 1.5,
      rotateY: -3.5,
      rotateZ: -1.8,
      easing: [0.85, 0, 0.15, 1],
    },
    {
      frame: dur - 1,
      x: 0,
      y: 20,
      z: -140,
      zoom: 0.94,
      rotateX: 0,
      rotateY: 0,
      rotateZ: 0,
      easing: [0.16, 1, 0.3, 1],
    },
  ];

  const cardW = Math.round(minSide * 0.48);
  const cardH = Math.round(minSide * 0.58);

  return (
    <AbsoluteFill style={{ backgroundColor: wallColor, overflow: "hidden" }}>
      <WorldCamera
        cameraKeyframes={cameraKeyframes}
        perspectivePx={1300}
        motionBlurIntensity={motionBlurIntensity}
        driftIntensity={0.85}
      >
        {/* Plaster Wall Texture Backdrop Plane (Z = -180) */}
        <WorldNode x={0} y={0} z={-180} scale={2.4}>
          <div
            style={{
              width,
              height,
              backgroundColor: wallColor,
              backgroundImage:
                "radial-gradient(rgba(82,66,48,0.14) 1.5px, transparent 1.5px), linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(120,96,72,0.14) 100%)",
              backgroundSize: "24px 24px, 100% 100%",
            }}
          />
        </WorldNode>

        {/* Taped Photo Prints with Masking Tape & Red Pushpins */}
        {stops.map((stop, idx) => {
          const url = photos[idx % Math.max(1, photos.length)] ?? "";
          return (
            <WorldNode
              key={idx}
              x={stop.x}
              y={stop.y}
              z={stop.z}
              rotateZ={stop.rot}
            >
              <div
                style={{
                  position: "relative",
                  width: cardW,
                  height: cardH,
                  backgroundColor: "#FAF8F3",
                  padding: "18px 18px 56px",
                  boxShadow: "0 24px 48px rgba(42, 32, 22, 0.28)",
                  borderRadius: 4,
                }}
              >
                {/* Translucent Masking Tape Strip on Top Corner */}
                <div
                  style={{
                    position: "absolute",
                    top: -18,
                    left: "50%",
                    width: 130,
                    height: 36,
                    transform: `translateX(-50%) rotate(${idx % 2 === 0 ? -4 : 5}deg)`,
                    backgroundColor: tapeColor,
                    opacity: 0.86,
                    boxShadow: "0 3px 8px rgba(0,0,0,0.12)",
                  }}
                />

                {/* Glossy Red Pushpin */}
                <div
                  style={{
                    position: "absolute",
                    top: -10,
                    left: "50%",
                    width: 24,
                    height: 24,
                    borderRadius: "50%",
                    transform: "translateX(-50%)",
                    background: `radial-gradient(circle at 35% 30%, #FCA5A5 0%, ${pinColor} 58%, #7F1D1D 100%)`,
                    boxShadow: "0 6px 10px rgba(0,0,0,0.34)",
                  }}
                />

                <div style={{ width: "100%", height: "100%", overflow: "hidden", backgroundColor: "#D6CFC4" }}>
                  {url && (
                    <TreatedPhoto
                      src={url}
                      treatment="warm_film"
                      objectFit="cover"
                    />
                  )}
                </div>

                <div
                  style={{
                    position: "absolute",
                    bottom: 14,
                    left: 20,
                    right: 20,
                    display: "flex",
                    justifyContent: "space-between",
                    fontFamily: '"Caveat", cursive',
                    fontSize: 26,
                    color: "#3F352C",
                  }}
                >
                  <span>frame #{idx + 1}</span>
                  <span>2026</span>
                </div>
              </div>
            </WorldNode>
          );
        })}

        {/* Open Scrapbook / Handwritten Note Card in Center (Z = 95) */}
        {showOpenScrapbook && (
          <WorldNode x={0} y={24} z={95} rotateZ={-2}>
            <div
              style={{
                width: Math.round(minSide * 0.56),
                padding: "30px 32px",
                backgroundColor: "#FFFDF7",
                backgroundImage:
                  "repeating-linear-gradient(transparent 0px, transparent 34px, rgba(59,130,246,0.16) 35px)",
                borderRadius: 8,
                border: "2px solid rgba(92,76,58,0.22)",
                boxShadow: "0 24px 56px rgba(32,24,16,0.26)",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <AutoFitText
                text={resolvedTitle}
                maxWidth={Math.round(minSide * 0.48)}
                maxFontSize={46}
                minFontSize={26}
                maxLines={1}
                font="Caveat"
                textColor="#292118"
                accentColor={pinColor}
                align="left"
                fontWeight={700}
                animation="spring_pop"
              />
              <AutoFitText
                text={resolvedBody}
                maxWidth={Math.round(minSide * 0.48)}
                maxFontSize={32}
                minFontSize={20}
                maxLines={3}
                font="Caveat"
                textColor="#4B3E31"
                accentColor={pinColor}
                align="left"
                fontWeight={600}
                animation="spring_pop"
              />
            </div>
          </WorldNode>
        )}
      </WorldCamera>

      {/* Foreground Timed Lyrics */}
      {words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: Math.round(height * 0.09),
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={words}
            font={context.theme.fontHeading}
            fontSize={computeAutoFitFontSize(
              words[0]?.text ?? "MEMORIES",
              Math.round(width * 0.86),
              Math.round(minSide * 0.082),
              32,
              2
            )}
            textColor="#1F1914"
            accentColor={pinColor}
            highlightStyle="pill"
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
