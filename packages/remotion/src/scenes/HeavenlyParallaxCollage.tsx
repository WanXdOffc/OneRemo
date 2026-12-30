import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PrismaticRainbowVignette } from "../effects/Batch01Primitives";
import { CloudTextFX, VolumetricSkyBackdrop } from "../effects/CloudTextFX";
import { ActiveWordsRenderer, AutoFitText, computeAutoFitFontSize } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import { WorldCamera, WorldNode, type WorldCameraKeyframe } from "../effects/WorldCamera";
import type { SceneHeavenlyParallaxCollage } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface HeavenlyParallaxCollageProps {
  props: SceneHeavenlyParallaxCollage["props"];
  context: SceneRenderContext;
}

/**
 * `HEAVENLY_PARALLAX_COLLAGE` — 5-Plane 3D Parallax Heavenly Editorial Collage (Batch 01 Video 4).
 * Depth Planes inside `<WorldCamera>`:
 * - Z = -400: Deep cobalt/dreamy sky + drifting cumulus clouds
 * - Z = -180: Fluted Grecian marble columns + cobalt botanical palms
 * - Z =    0: Hero subject cutout/portrait with golden rim aura
 * - Z = +120: Soaring white doves + peach misty veil
 * - Z = +220: Golden monstera foreground framing + Volumetric Cloud/Script caption
 */
export const HeavenlyParallaxCollage: React.FC<HeavenlyParallaxCollageProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const {
    subjectPhotoSlot,
    bgPhotoSlot,
    headlineSlot,
    headlineText,
    scriptCaptionSlot,
    scriptCaptionText,
    skyColorTop = "#082567",
    skyColorBottom = "#4DA1F7",
    mistColor = "#F4B8A8",
    goldAccentColor = "#F2C97D",
    showPillars = true,
    showDoves = true,
    showMonsteraGold = true,
    showPrismaticVignette = true,
    words = [],
  } = props;

  const subjectUrl = context.slots.photos[subjectPhotoSlot];
  const bgUrl = bgPhotoSlot ? context.slots.photos[bgPhotoSlot] : undefined;
  const resolvedHeadline =
    (headlineSlot ? context.slots.texts[headlineSlot] : undefined) ?? headlineText ?? "";
  const resolvedScript =
    (scriptCaptionSlot ? context.slots.texts[scriptCaptionSlot] : undefined) ??
    scriptCaptionText ??
    "";

  const t = frame / Math.max(1, fps);
  const dur = Math.max(90, durationInFrames);

  // Smooth orbital push-in camera revealing genuine 5-plane 3D parallax
  const cameraKeyframes: WorldCameraKeyframe[] = [
    {
      frame: 0,
      x: -45,
      y: 24,
      z: -110,
      zoom: 1.02,
      rotateX: 2.5,
      rotateY: -5.5,
      rotateZ: -1.2,
      easing: [0.16, 1, 0.3, 1],
    },
    {
      frame: Math.round(dur * 0.5),
      x: 28,
      y: -14,
      z: 35,
      zoom: 1.08,
      rotateX: -1.2,
      rotateY: 4.5,
      rotateZ: 1.0,
      easing: [0.45, 0, 0.55, 1],
    },
    {
      frame: dur - 1,
      x: -18,
      y: -26,
      z: 110,
      zoom: 1.13,
      rotateX: -2.0,
      rotateY: -3.2,
      rotateZ: -0.6,
      easing: [0.16, 1, 0.3, 1],
    },
  ];

  const subjectSpring = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  const minSide = Math.min(width, height);
  const pillarW = Math.round(width * 0.16);

  return (
    <AbsoluteFill style={{ backgroundColor: skyColorTop, overflow: "hidden" }}>
      <WorldCamera
        cameraKeyframes={cameraKeyframes}
        perspectivePx={1350}
        motionBlurIntensity={0.65}
        driftIntensity={0.9}
      >
        {/* PLANE 1 (Z = -400): Deep Cobalt Sky & Optional Background Photo */}
        <WorldNode x={0} y={0} z={-400} scale={1.48}>
          <div style={{ position: "relative", width, height, overflow: "hidden" }}>
            <VolumetricSkyBackdrop
              skyStyle="cobalt_dream"
              topColorOverride={skyColorTop}
              bottomColorOverride={skyColorBottom}
              showSunbeams
              showCloudBirds={false}
            />
            {bgUrl && (
              <TreatedPhoto
                src={bgUrl}
                treatment="warm_film"
                objectFit="cover"
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: 0.24,
                  mixBlendMode: "soft-light",
                }}
              />
            )}
          </div>
        </WorldNode>

        {/* PLANE 2 (Z = -180): Fluted Grecian Marble Pillars & Cobalt Botanicals */}
        {showPillars && (
          <WorldNode x={0} y={0} z={-180} scale={1.18}>
            <div style={{ position: "relative", width, height, pointerEvents: "none" }}>
              {/* Left Grecian Marble Column */}
              <div
                style={{
                  position: "absolute",
                  left: Math.round(width * 0.02),
                  top: Math.round(height * 0.14),
                  width: pillarW,
                  height: Math.round(height * 0.86),
                  background:
                    "repeating-linear-gradient(90deg, #F6F2EA 0px, #E2DCD2 14px, #FFFFFF 22px, #CFC8BE 32px)",
                  borderRadius: "10px 10px 0 0",
                  boxShadow: "16px 0 38px rgba(8, 22, 68, 0.36)",
                  borderTop: "18px solid #FFFDF9",
                }}
              />
              {/* Right Grecian Marble Column */}
              <div
                style={{
                  position: "absolute",
                  right: Math.round(width * 0.02),
                  top: Math.round(height * 0.16),
                  width: pillarW,
                  height: Math.round(height * 0.84),
                  background:
                    "repeating-linear-gradient(90deg, #F6F2EA 0px, #E2DCD2 14px, #FFFFFF 22px, #CFC8BE 32px)",
                  borderRadius: "10px 10px 0 0",
                  boxShadow: "-16px 0 38px rgba(8, 22, 68, 0.36)",
                  borderTop: "18px solid #FFFDF9",
                }}
              />
              {/* Golden celestial halo arch behind subject */}
              <svg
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                style={{ position: "absolute", inset: 0 }}
              >
                <circle
                  cx={width / 2}
                  cy={height * 0.44}
                  r={minSide * 0.38}
                  fill="none"
                  stroke={goldAccentColor}
                  strokeWidth={4}
                  strokeDasharray="10 10"
                  opacity={0.82}
                />
                <circle
                  cx={width / 2}
                  cy={height * 0.44}
                  r={minSide * 0.42}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  opacity={0.55}
                />
              </svg>
            </div>
          </WorldNode>
        )}

        {/* PLANE 3 (Z = 0): Hero Subject Cutout / Arch Frame */}
        <WorldNode x={0} y={Math.round(height * 0.02)} z={0}>
          <div
            style={{
              width: Math.round(minSide * 0.64),
              height: Math.round(height * 0.56),
              borderRadius: `${Math.round(minSide * 0.32)}px ${Math.round(
                minSide * 0.32
              )}px 24px 24px`,
              overflow: "hidden",
              border: `7px solid ${goldAccentColor}`,
              boxShadow:
                "0 30px 80px rgba(6, 18, 56, 0.55), 0 0 54px rgba(242, 201, 125, 0.42)",
              transform: `translate3d(0px, ${interpolate(
                subjectSpring,
                [0, 1],
                [48, 0]
              ).toFixed(2)}px, 0px) scale(${interpolate(
                subjectSpring,
                [0, 1],
                [0.9, 1]
              ).toFixed(4)})`,
            }}
          >
            <TreatedPhoto
              src={subjectUrl}
              treatment="warm_film"
              objectFit="cover"
            />
          </div>
        </WorldNode>

        {/* PLANE 4 (Z = +120): Peach Heavenly Mist Veil & Gliding White Doves */}
        <WorldNode x={0} y={0} z={120} scale={0.92}>
          <div style={{ position: "relative", width, height, pointerEvents: "none" }}>
            {/* Lower soft peach mist cloud */}
            <div
              style={{
                position: "absolute",
                left: "-12%",
                right: "-12%",
                bottom: "-8%",
                height: "36%",
                background: `radial-gradient(ellipse at 50% 80%, ${mistColor}E8 0%, ${mistColor}88 45%, transparent 78%)`,
                filter: "blur(24px)",
              }}
            />

            {/* Soaring White Doves SVG */}
            {showDoves && (
              <svg
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                style={{ position: "absolute", inset: 0 }}
              >
                {[
                  { x0: 0.16, y0: 0.24, s: 1.15, dir: 1 },
                  { x0: 0.82, y0: 0.2, s: 0.95, dir: -1 },
                  { x0: 0.78, y0: 0.56, s: 0.85, dir: -1 },
                ].map((d, i) => {
                  const dx = width * d.x0 + Math.sin(t * 1.1 + i * 2) * 34 * d.dir;
                  const dy = height * d.y0 + Math.cos(t * 1.4 + i) * 18;
                  const wing = Math.sin(t * 6.4 + i * 1.5) * 14;
                  return (
                    <g
                      key={i}
                      transform={`translate(${dx.toFixed(1)}, ${dy.toFixed(
                        1
                      )}) scale(${(d.s * d.dir).toFixed(2)}, ${d.s.toFixed(2)})`}
                    >
                      <path
                        d={`M -48 ${(-16 + wing).toFixed(1)} Q -18 -32 0 -4 Q 20 -34 52 ${(-12 - wing * 0.8).toFixed(
                          1
                        )} Q 22 6 0 12 Q -22 6 -48 ${(-16 + wing).toFixed(1)} Z`}
                        fill="#FFFFFF"
                        opacity={0.94}
                        filter="drop-shadow(0 6px 12px rgba(8,28,82,0.3))"
                      />
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </WorldNode>

        {/* PLANE 5 (Z = +200): Golden Monstera Corner Accents */}
        {showMonsteraGold && (
          <WorldNode x={0} y={0} z={200} scale={0.86}>
            <div style={{ position: "relative", width, height, pointerEvents: "none" }}>
              <svg
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
              >
                {/* Bottom-left gilded botanical leaf */}
                <g
                  transform={`translate(${width * 0.08}, ${height * 0.86}) rotate(${(
                    -18 + Math.sin(t * 1.2) * 3
                  ).toFixed(1)})`}
                  opacity={0.9}
                >
                  <path
                    d="M0 0 C -40 -90, 20 -210, 120 -220 C 175 -160, 155 -40, 0 0 Z"
                    fill={goldAccentColor}
                    opacity={0.85}
                  />
                  <path
                    d="M0 0 Q 52 -105 114 -208"
                    stroke="#FFF7D6"
                    strokeWidth="4"
                    fill="none"
                  />
                </g>
                {/* Bottom-right gilded botanical leaf */}
                <g
                  transform={`translate(${width * 0.92}, ${height * 0.88}) rotate(${(
                    20 + Math.cos(t * 1.1) * 3
                  ).toFixed(1)}) scale(-1, 1)`}
                  opacity={0.9}
                >
                  <path
                    d="M0 0 C -40 -90, 20 -210, 120 -220 C 175 -160, 155 -40, 0 0 Z"
                    fill={goldAccentColor}
                    opacity={0.82}
                  />
                  <path
                    d="M0 0 Q 52 -105 114 -208"
                    stroke="#FFF7D6"
                    strokeWidth="4"
                    fill="none"
                  />
                </g>
              </svg>
            </div>
          </WorldNode>
        )}
      </WorldCamera>

      {/* Top/Bottom Crisp Editorial Typography Layer */}
      <AbsoluteFill
        style={{
          justifyContent: "space-between",
          alignItems: "center",
          padding: `${Math.round(height * 0.075)}px ${Math.round(width * 0.07)}px`,
          pointerEvents: "none",
        }}
      >
        {resolvedHeadline.trim().length > 0 ? (
          <CloudTextFX
            text={resolvedHeadline}
            font="Bagel Fat One"
            maxWidth={Math.round(width * 0.84)}
            maxFontSize={Math.round(minSide * 0.11)}
            minFontSize={42}
            cloudTintColor="#FFFFFF"
            cloudShadowColor="#6A85BC"
            puffiness={1.0}
          />
        ) : (
          <div />
        )}

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          {resolvedScript.trim().length > 0 && (
            <div style={{ filter: "drop-shadow(0 4px 16px rgba(10,20,50,0.45))" }}>
              <AutoFitText
                text={resolvedScript}
                maxWidth={Math.round(width * 0.82)}
                maxFontSize={Math.round(minSide * 0.078)}
                minFontSize={30}
                maxLines={2}
                font="Allura"
                textColor="#FFFFFF"
                accentColor={goldAccentColor}
                atFrame={12}
                animation="fade_tracking_expand"
                fontWeight={400}
              />
            </div>
          )}

          {words.length > 0 && (
            <ActiveWordsRenderer
              words={words}
              font={context.theme.fontHeading}
              fontSize={computeAutoFitFontSize(
                words[0]?.text ?? "DREAM",
                Math.round(width * 0.84),
                Math.round(minSide * 0.08),
                34,
                2
              )}
              textColor="#FFFFFF"
              accentColor={goldAccentColor}
              highlightStyle="glow"
            />
          )}
        </div>
      </AbsoluteFill>

      {showPrismaticVignette && <PrismaticRainbowVignette intensity={0.68} />}
    </AbsoluteFill>
  );
};
