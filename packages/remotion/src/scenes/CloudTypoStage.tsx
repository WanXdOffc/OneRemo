import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CloudTextFX, VolumetricSkyBackdrop } from "../effects/CloudTextFX";
import { AutoFitText } from "../effects/KineticText";
import { PrismaticRainbowVignette } from "../effects/Batch01Primitives";
import type { SceneCloudTypoStage } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface CloudTypoStageProps {
  props: SceneCloudTypoStage["props"];
  context: SceneRenderContext;
}

/**
 * `CLOUD_TYPO_STAGE` — Volumetric 3D Cloud Typography stage (Batch 01 Video 4).
 * Renders multi-layer SVG volumetric cloud letters (`CloudTextFX`) floating across an
 * animated celestial sky with diagonal sunbeams, soaring birds, drifting cumulus banks,
 * and delicate cursive script overlay (`Allura` / `Sacramento`).
 */
export const CloudTypoStage: React.FC<CloudTypoStageProps> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const {
    headlineSlot,
    headlineText = "I hope",
    scriptOverlaySlot,
    scriptOverlayText,
    subtitleSlot,
    subtitleText,
    skyStyle = "cobalt_dream",
    cloudTintColor = "#FFFFFF",
    cloudShadowColor = "#7C93C3",
    scriptColor = "#162354",
    puffiness = 1.15,
    showSunbeams = true,
    showCloudBirds = true,
    words = [],
  } = props;

  const t = frame / Math.max(1, fps);

  const resolvedHeadline =
    (headlineSlot ? context.slots.texts[headlineSlot] : undefined) ?? headlineText;
  const resolvedScript =
    (scriptOverlaySlot ? context.slots.texts[scriptOverlaySlot] : undefined) ??
    scriptOverlayText ??
    "";
  const resolvedSubtitle =
    (subtitleSlot ? context.slots.texts[subtitleSlot] : undefined) ??
    subtitleText ??
    "";

  // If timed `words` exist, pick the currently active word as the volumetric cloud headline
  const activeWord = words.find(
    (w) => frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
  );
  const activeCloudText = activeWord
    ? (activeWord.textSlotId ? context.slots.texts[activeWord.textSlotId] : undefined) ??
      activeWord.text
    : resolvedHeadline;
  const activeStartFrame = activeWord ? activeWord.atFrame : 0;

  const scriptSpring = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  // Gentle dreamy camera float so sky feels alive
  const skyScale = 1.04 + Math.sin(t * 0.45) * 0.02;
  const skyDriftX = Math.sin(t * 0.35) * 18;
  const skyDriftY = Math.cos(t * 0.3) * 12;

  const safeWidth = Math.round(width * 0.86);
  const minSide = Math.min(width, height);

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#143A82" }}>
      {/* Animated Sky Backdrop with drifting cumulus banks, sunbeams & birds */}
      <AbsoluteFill
        style={{
          transform: `translate3d(${skyDriftX.toFixed(2)}px, ${skyDriftY.toFixed(
            2
          )}px, 0px) scale(${skyScale.toFixed(4)})`,
        }}
      >
        <VolumetricSkyBackdrop
          skyStyle={skyStyle}
          showSunbeams={showSunbeams}
          showCloudBirds={showCloudBirds}
        />
      </AbsoluteFill>

      {/* Main Volumetric Cloud Typography Centerpiece */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: `${Math.round(height * 0.08)}px ${Math.round(width * 0.07)}px`,
        }}
      >
        <div
          style={{
            position: "relative",
            width: safeWidth,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
          }}
        >
          {/* Volumetric Cloud Headline */}
          <CloudTextFX
            key={`${activeCloudText}-${activeStartFrame}`}
            text={activeCloudText}
            font="Bagel Fat One"
            maxWidth={safeWidth}
            maxFontSize={Math.round(minSide * 0.18)}
            minFontSize={52}
            cloudTintColor={cloudTintColor}
            cloudShadowColor={cloudShadowColor}
            puffiness={puffiness}
            atFrame={activeStartFrame}
            align="center"
          />

          {/* Fine Cursive Script Overlay interwoven right across lower cloud belly */}
          {resolvedScript.trim().length > 0 && (
            <div
              style={{
                marginTop: -Math.round(minSide * 0.048),
                opacity: interpolate(scriptSpring, [0, 0.7], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                transform: `translate3d(0px, ${interpolate(
                  scriptSpring,
                  [0, 1],
                  [22, 0]
                ).toFixed(2)}px, 0px) rotate(-3deg)`,
                filter: "drop-shadow(0 4px 14px rgba(255,255,255,0.75))",
              }}
            >
              <AutoFitText
                text={resolvedScript}
                maxWidth={Math.round(width * 0.82)}
                maxFontSize={Math.round(minSide * 0.088)}
                minFontSize={32}
                maxLines={2}
                font="Allura"
                textColor={scriptColor}
                accentColor={context.theme.accentColor}
                atFrame={10}
                animation="fade_tracking_expand"
                fontWeight={400}
              />
            </div>
          )}

          {/* Optional Editorial Subtitle Pill */}
          {resolvedSubtitle.trim().length > 0 && (
            <div
              style={{
                marginTop: 14,
                padding: "10px 24px",
                borderRadius: 999,
                backgroundColor: "rgba(255, 255, 255, 0.24)",
                border: "1px solid rgba(255, 255, 255, 0.45)",
                backdropFilter: "blur(8px)",
              }}
            >
              <AutoFitText
                text={resolvedSubtitle}
                maxWidth={Math.round(width * 0.74)}
                maxFontSize={Math.round(minSide * 0.032)}
                minFontSize={18}
                maxLines={1}
                font="Plus Jakarta Sans"
                textColor="#FFFFFF"
                accentColor={context.theme.accentColor}
                atFrame={12}
                animation="spring_pop"
                fontWeight={700}
                letterSpacing="0.08em"
              />
            </div>
          )}
        </div>
      </AbsoluteFill>

      {/* Subtle optical prismatic corner sheen for dreamy heavenly finish */}
      <PrismaticRainbowVignette intensity={0.42} />
    </AbsoluteFill>
  );
};
