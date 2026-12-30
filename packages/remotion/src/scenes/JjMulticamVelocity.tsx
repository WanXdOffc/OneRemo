import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { JJ3DCameraRig } from "../effects/JJ3DCameraRig";
import { ActiveWordsRenderer, computeAutoFitFontSize } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import type { SceneJjMulticamVelocity } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface JjMulticamVelocityProps {
  props: SceneJjMulticamVelocity["props"];
  context: SceneRenderContext;
}

/**
 * `JJ_MULTICAM_VELOCITY` — Upgraded with true 3D Jedag-Jedug Camera Rig (`JJ3DCameraRig`):
 * - Perspective 3D space (`perspective: 1000..1400px`, `preserve-3d`)
 * - Beat-synced translateX / translateZ / rotateY / rotateZ elastic rebound
 * - Mandatory `<MotionTile>` 3x3 mirrored wrap (zero black borders on extreme pans)
 * - Velocity-mapped directional SVG blur + peak-window (0..5f) flash & RGB chromatic split
 */
export const JjMulticamVelocity: React.FC<JjMulticamVelocityProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const {
    photoSlots,
    cutFrames,
    choreography = "alight_4step",
    flashIntensity = 0.55,
    rgbSplitOnBeat = true,
    blurIntensity = 0.7,
    enable3DCamera = true,
    perspectivePx = 1150,
    panStrengthPx = 110,
    zPunchPx = 140,
    rotateYDeg = 14,
    rotateZDeg = 8,
    useMotionTile = true,
    words,
  } = props;

  const sortedCuts = [...cutFrames].sort((a, b) => a - b);
  let activeCutIdx = 0;
  for (let i = 0; i < sortedCuts.length; i++) {
    if (frame >= sortedCuts[i]) {
      activeCutIdx = i;
    } else {
      break;
    }
  }

  const slotId = photoSlots[activeCutIdx % Math.max(1, photoSlots.length)] ?? "";
  const photoUrl = context.slots.photos[slotId];

  // Merge scene cutFrames with global beatFrames (converted to local scene frame)
  const localGlobalBeats = (context.beatFrames ?? [])
    .map((bf) => bf - context.sceneStartFrame)
    .filter((bf) => bf >= 0 && bf < context.sceneDurationInFrames);
  const combinedBeats =
    sortedCuts.length >= 2
      ? Array.from(new Set([...sortedCuts, ...localGlobalBeats])).sort((a, b) => a - b)
      : localGlobalBeats.length > 0
        ? localGlobalBeats
        : sortedCuts;

  const photoLayer = (
    <AbsoluteFill style={{ backgroundColor: context.theme.darkBackground }}>
      <TreatedPhoto
        src={photoUrl}
        treatment="high_contrast"
        objectFit="cover"
      />
      {/* Subtle bottom scrim so foreground lyrics maintain 100% WCAG readability */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(6,8,14,0.16) 0%, rgba(6,8,14,0.04) 45%, rgba(6,8,14,0.58) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );

  const longestWord = words.reduce((acc, w) => (w.text.length > acc.length ? w.text : acc), "");
  const wordFontSize = computeAutoFitFontSize(
    longestWord || "BEAT",
    Math.round(width * 0.84),
    Math.round(Math.min(width, height) * 0.095),
    40,
    2
  );

  return (
    <AbsoluteFill style={{ backgroundColor: context.theme.darkBackground, overflow: "hidden" }}>
      <JJ3DCameraRig
        beatFrames={combinedBeats}
        choreography={choreography}
        perspectivePx={enable3DCamera ? perspectivePx : 2600}
        panStrengthPx={panStrengthPx}
        zPunchPx={enable3DCamera ? zPunchPx : 0}
        rotateYDeg={enable3DCamera ? rotateYDeg : 0}
        rotateZDeg={rotateZDeg}
        blurIntensity={blurIntensity}
        flashIntensity={flashIntensity}
        rgbSplitOnBeat={rgbSplitOnBeat}
        useMotionTile={useMotionTile}
      >
        {photoLayer}
      </JJ3DCameraRig>

      {/* Sharp foreground kinetic typography overlaid cleanly outside the motion-blur plane */}
      {words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: Math.round(height * 0.14),
            paddingLeft: Math.round(width * 0.08),
            paddingRight: Math.round(width * 0.08),
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={words}
            font={context.theme.fontHeading}
            fontSize={wordFontSize}
            textColor="#FFFFFF"
            accentColor={context.theme.accentColor}
            highlightStyle="glow"
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
