import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ActiveWordsRenderer, AutoFitText, computeAutoFitFontSize } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { SceneOrbitalSpaceLaserStage } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface OrbitalSpaceLaserStageProps {
  props: SceneOrbitalSpaceLaserStage["props"];
  context: SceneRenderContext;
}

/**
 * `ORBITAL_SPACE_LASER_STAGE` — Batch 01 Video 5 cosmic orbital stage:
 * Curved Earth horizon in deep starfield space + electric atmospheric limb glow +
 * animated SVG blue laser strike at `laserStrikeAtFrame` triggering shockwave rings,
 * glowing night-city dive overlay, and 3D perspective tilted kinetic lyrics!
 */
export const OrbitalSpaceLaserStage: React.FC<OrbitalSpaceLaserStageProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const {
    photoSlot,
    headlineSlot,
    headlineText = "ACROSS THE UNIVERSE",
    subtitleSlot,
    subtitleText,
    laserColor = "#38BDF8",
    atmosphereColor = "#2563EB",
    laserStrikeAtFrame = 42,
    showNightCityOverlay = true,
    words = [],
  } = props;

  const t = frame / Math.max(1, fps);
  const minSide = Math.min(width, height);
  const photoUrl = photoSlot ? context.slots.photos[photoSlot] : undefined;

  const resolvedHeadline =
    (headlineSlot ? context.slots.texts[headlineSlot] : undefined) ?? headlineText;
  const resolvedSubtitle =
    (subtitleSlot ? context.slots.texts[subtitleSlot] : undefined) ?? subtitleText ?? "";

  // Laser beam descent & impact physics
  const beamProgress = interpolate(
    frame,
    [Math.max(0, laserStrikeAtFrame - 14), laserStrikeAtFrame],
    [0, 1],
    { easing: EASING_EXPO_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const postImpactFrames = Math.max(0, frame - laserStrikeAtFrame);
  const hasImpacted = frame >= laserStrikeAtFrame;
  const shockSpring = hasImpacted
    ? spring({
        frame: postImpactFrames,
        fps,
        config: { damping: 14, stiffness: 120 },
      })
    : 0;
  const impactFlash = hasImpacted
    ? Math.exp(-postImpactFrames * 0.22) * 0.78
    : 0;

  // Orbital zoom dive camera
  const camScale = 1.0 + t * 0.035 + shockSpring * 0.08;
  const camShakeX = hasImpacted && postImpactFrames < 14 ? Math.sin(postImpactFrames * 3.1) * (14 - postImpactFrames) * 1.1 : 0;
  const camShakeY = hasImpacted && postImpactFrames < 14 ? Math.cos(postImpactFrames * 2.7) * (14 - postImpactFrames) * 0.9 : 0;

  const planetRadius = Math.round(minSide * 0.95);
  const planetCenterY = Math.round(height * 0.86 + planetRadius * 0.74);
  const impactY = Math.round(height * 0.66);

  return (
    <AbsoluteFill style={{ backgroundColor: "#03050C", overflow: "hidden" }}>
      {/* Deep Space Starfield + Planet Horizon Camera Layer */}
      <AbsoluteFill
        style={{
          transform: `translate3d(${camShakeX.toFixed(1)}px, ${camShakeY.toFixed(
            1
          )}px, 0px) scale(${camScale.toFixed(4)})`,
        }}
      >
        {/* Optional Night-City / Cosmic Photo Backdrop Blended into Horizon */}
        {showNightCityOverlay && photoUrl && (
          <TreatedPhoto
            src={photoUrl}
            treatment="high_contrast"
            objectFit="cover"
            style={{
              position: "absolute",
              inset: 0,
              opacity: 0.28 + shockSpring * 0.16,
              mixBlendMode: "screen",
            }}
          />
        )}

        {/* Deterministic Starfield SVG */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0 }}
        >
          {Array.from({ length: 65 }).map((_, i) => {
            const sx = ((i * 197.3) % width);
            const sy = ((i * 113.7) % (height * 0.72));
            const r = 1 + (i % 3) * 0.9;
            const twinkle = 0.35 + (Math.sin(t * 3.2 + i * 1.9) * 0.5 + 0.5) * 0.65;
            return (
              <circle
                key={i}
                cx={sx.toFixed(1)}
                cy={sy.toFixed(1)}
                r={r}
                fill="#E0F2FE"
                opacity={twinkle}
              />
            );
          })}
        </svg>

        {/* Curved Earth Horizon & Electric Atmospheric Limb Glow */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: planetCenterY - planetRadius,
            width: planetRadius * 2,
            height: planetRadius * 2,
            borderRadius: "50%",
            transform: "translateX(-50%)",
            background: `radial-gradient(circle at 50% 18%, #0E1B3A 0%, #050914 48%, #020409 100%)`,
            boxShadow: `0 -18px 80px ${atmosphereColor}DD, 0 -4px 28px ${laserColor}CC, inset 0 18px 54px ${atmosphereColor}AA`,
            borderTop: `3px solid ${laserColor}`,
          }}
        />

        {/* Animated Orbital Laser Beam & Expanding Impact Shockwave */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <defs>
            <linearGradient id="orbital_laser_grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={laserColor} stopOpacity="0" />
              <stop offset="45%" stopColor={laserColor} stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
            </linearGradient>
          </defs>

          {beamProgress > 0.01 && (
            <>
              {/* Outer plasma beam glow */}
              <line
                x1={width / 2}
                y1={0}
                x2={width / 2}
                y2={impactY * beamProgress}
                stroke={laserColor}
                strokeWidth={28 + impactFlash * 22}
                strokeLinecap="round"
                opacity={0.36}
                style={{ filter: "blur(10px)" }}
              />
              {/* Crisp white-hot core laser beam */}
              <line
                x1={width / 2}
                y1={0}
                x2={width / 2}
                y2={impactY * beamProgress}
                stroke="url(#orbital_laser_grad)"
                strokeWidth={7 + impactFlash * 8}
                strokeLinecap="round"
              />
            </>
          )}

          {/* Impact Shockwave Ellipses across Planet Limb */}
          {hasImpacted && (
            <>
              <ellipse
                cx={width / 2}
                cy={impactY}
                rx={40 + shockSpring * minSide * 0.44}
                ry={14 + shockSpring * minSide * 0.14}
                fill="none"
                stroke={laserColor}
                strokeWidth={5}
                opacity={Math.max(0, 1 - shockSpring * 0.85)}
              />
              <ellipse
                cx={width / 2}
                cy={impactY}
                rx={24 + shockSpring * minSide * 0.28}
                ry={8 + shockSpring * minSide * 0.09}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={3}
                opacity={Math.max(0, 1 - shockSpring * 0.72)}
              />
            </>
          )}
        </svg>
      </AbsoluteFill>

      {/* Impact Atmospheric Flash */}
      {impactFlash > 0.02 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 66%, #FFFFFF 0%, ${laserColor}88 38%, transparent 74%)`,
            opacity: impactFlash,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}

      {/* 3D Perspective Tilted Kinetic Headline & Lyrics */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: `${Math.round(height * 0.12)}px ${Math.round(width * 0.08)}px`,
          perspective: "1100px",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18,
            transform: `rotateX(10deg) rotateZ(-2.5deg) translate3d(0px, ${interpolate(
              shockSpring,
              [0, 1],
              [14, -10]
            ).toFixed(1)}px, 0px)`,
            textShadow: `0 0 28px ${laserColor}AA, 0 8px 32px rgba(0,0,0,0.85)`,
          }}
        >
          <AutoFitText
            text={resolvedHeadline}
            maxWidth={Math.round(width * 0.84)}
            maxFontSize={Math.round(minSide * 0.11)}
            minFontSize={38}
            maxLines={2}
            font="Orbitron"
            textColor="#F0F9FF"
            accentColor={laserColor}
            atFrame={Math.max(0, laserStrikeAtFrame - 8)}
            animation="fade_tracking_expand"
            fontWeight={800}
          />

          {resolvedSubtitle.trim().length > 0 && (
            <AutoFitText
              text={resolvedSubtitle}
              maxWidth={Math.round(width * 0.78)}
              maxFontSize={Math.round(minSide * 0.042)}
              minFontSize={20}
              maxLines={2}
              font="Kanit"
              textColor="#BAE6FD"
              accentColor={laserColor}
              atFrame={laserStrikeAtFrame}
              animation="spring_pop"
              fontWeight={600}
            />
          )}

          {words.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <ActiveWordsRenderer
                words={words}
                font="Kanit"
                fontSize={computeAutoFitFontSize(
                  words[0]?.text ?? "UNIVERSE",
                  Math.round(width * 0.84),
                  Math.round(minSide * 0.088),
                  34,
                  2
                )}
                textColor="#FFFFFF"
                accentColor={laserColor}
                highlightStyle="glow"
              />
            </div>
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
