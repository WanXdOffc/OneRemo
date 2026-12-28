import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer } from "../effects/KineticText";
import { computeBeatPhysics, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneThreeDCardCarousel } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export const ThreeDCardCarousel: React.FC<{
  props: SceneThreeDCardCarousel["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const photos = props.photoSlots
    .slice(0, 6)
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));
  const safePhotos = photos.length >= 2 ? photos : [photos[0] ?? "", photos[0] ?? ""];
  const count = safePhotos.length;

  // Compute current active card index & elastic transition progress
  let activeIdx = 0;
  let lastSwitchFrame = 0;

  if (props.switchFrames && props.switchFrames.length > 0) {
    const sorted = [...props.switchFrames].sort((a, b) => a - b);
    for (let i = 0; i < sorted.length; i++) {
      if (frame >= sorted[i]) {
        activeIdx = i % count;
        lastSwitchFrame = sorted[i];
      }
    }
  } else {
    const step = Math.max(15, props.switchEveryFrames);
    const rawStep = Math.floor(frame / step);
    activeIdx = rawStep % count;
    lastSwitchFrame = rawStep * step;
  }

  const prevIdx = (activeIdx - 1 + count) % count;
  const switchSpring = spring({
    frame: Math.max(0, frame - lastSwitchFrame),
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });

  // Smooth continuous active index interpolation (handling wrap cleanly)
  const continuousIndex =
    lastSwitchFrame === 0
      ? 0
      : prevIdx === count - 1 && activeIdx === 0
        ? (prevIdx + switchSpring) % count
        : interpolate(switchSpring, [0, 1], [prevIdx, activeIdx]);

  const globalFrame = context.sceneStartFrame + frame;
  const beat = computeBeatPhysics(globalFrame, fps, context.beatFrames);
  const beatPulse = beat.dt <= 18 ? Math.exp(-beat.dt / 4.2) * 0.045 : 0;

  const t = frame / Math.max(1, fps);
  const isLandscape = width > height;
  const minSide = Math.min(width, height);
  const cardW = isLandscape
    ? Math.round(minSide * 0.56)
    : Math.round(minSide * 0.62);
  const cardH = Math.round(cardW * 1.24);

  // Subtle ambient camera orbit
  const stageRotY = Math.sin(t * 0.65) * 4.5;
  const stageRotX = Math.cos(t * 0.55) * 2.2;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#08090E",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Atmospheric Radial Spotlight Behind Carousel */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 72% 58% at 50% 48%, ${context.theme.accentColor}38 0%, #090B12 68%, #040508 100%)`,
          pointerEvents: "none",
        }}
      />

      {/* 3D Perspective Carousel Stage */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          perspective: 1200,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: cardW,
            height: cardH,
            transformStyle: "preserve-3d",
            transform: `rotateX(${stageRotX.toFixed(2)}deg) rotateY(${stageRotY.toFixed(2)}deg)`,
            willChange: "transform",
          }}
        >
          {safePhotos.map((url, idx) => {
            // Shortest circular signed offset from active card
            let rel = idx - continuousIndex;
            if (rel > count / 2) rel -= count;
            if (rel < -count / 2) rel += count;
            const absRel = Math.abs(rel);

            let tx = 0;
            let ty = 0;
            let tz = 0;
            let rotY = 0;
            let rotZ = 0;
            let scale = 1;

            if (props.arrangement === "curved_arc") {
              tx = rel * (cardW * 0.78);
              tz = -absRel * 240;
              rotY = -rel * 34;
              ty = absRel * 22;
              scale = Math.max(0.68, 1 - absRel * 0.14) + (absRel < 0.35 ? beatPulse : 0);
            } else if (props.arrangement === "stacked_deck") {
              tx = rel * (cardW * 0.28);
              ty = absRel * 26;
              tz = -absRel * 180;
              rotZ = rel * 7.5;
              rotY = -rel * 16;
              scale = Math.max(0.72, 1 - absRel * 0.1) + (absRel < 0.35 ? beatPulse : 0);
            } else {
              // tilted_fan
              tx = rel * (cardW * 0.62);
              ty = absRel * absRel * 36;
              tz = -absRel * 140;
              rotZ = rel * 14;
              rotY = -rel * 22;
              scale = Math.max(0.72, 1 - absRel * 0.12) + (absRel < 0.35 ? beatPulse : 0);
            }

            const opacity = interpolate(absRel, [0, 1.8, 2.5], [1, 0.72, 0.15], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const blurPx = absRel > 0.35 ? Math.min(7, (absRel - 0.35) * 4.2) : 0;
            const zIndex = Math.round(50 - absRel * 10);

            return (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 26,
                  overflow: "hidden",
                  border:
                    absRel < 0.35
                      ? `2px solid rgba(255, 255, 255, 0.42)`
                      : "1px solid rgba(255, 255, 255, 0.14)",
                  boxShadow:
                    absRel < 0.35
                      ? "0 38px 90px rgba(0, 0, 0, 0.72), 0 0 40px rgba(255, 255, 255, 0.10)"
                      : "0 20px 50px rgba(0, 0, 0, 0.55)",
                  backgroundColor: "#14161F",
                  transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
                  opacity,
                  filter: blurPx > 0.3 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
                  zIndex,
                  willChange: "transform, opacity",
                }}
              >
                {url ? (
                  <Img
                    src={url}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      background: `linear-gradient(145deg, ${context.theme.accentColor}, #12141E)`,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Optional Synchronized Kinetic Words */}
      {props.words.length > 0 && (
        <div
          style={{
            position: "absolute",
            left: "7%",
            right: "7%",
            bottom: "8%",
            zIndex: 80,
          }}
        >
          <ActiveWordsRenderer
            words={props.words}
            font={context.theme.fontHeading}
            fontSize={Math.round(minSide * 0.062)}
            textColor="#FFFFFF"
            accentColor={context.theme.accentColor}
            highlightStyle="glow"
            textStyle="editorial_shadow"
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
