import React, { useId } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useCuratedFont } from "../effects/KineticText";
import type { ScenePolaroidTableShowcase } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

const EASING_CALM = Easing.bezier(0.22, 1, 0.36, 1);

interface SurfaceStyleConfig {
  baseBg: string;
  grainGradient: string;
  vignette: string;
  frameBorder: string;
  frameBg: string;
  frameText: string;
  frameSubtext: string;
}

const SURFACE_STYLES: Record<
  ScenePolaroidTableShowcase["props"]["surfaceStyle"],
  SurfaceStyleConfig
> = {
  wood_warm: {
    baseBg: "#C9A882",
    grainGradient:
      "repeating-linear-gradient(96deg, rgba(112,74,38,0.11) 0px, rgba(112,74,38,0.03) 14px, rgba(255,236,208,0.06) 28px, rgba(96,60,28,0.09) 46px)",
    vignette: "rgba(54, 34, 16, 0.34)",
    frameBorder: "#8B6847",
    frameBg: "#FAF5EB",
    frameText: "#2C221A",
    frameSubtext: "#7B6B5B",
  },
  linen_light: {
    baseBg: "#EAE3D6",
    grainGradient:
      "repeating-linear-gradient(0deg, rgba(84,72,56,0.04) 0px, transparent 3px), repeating-linear-gradient(90deg, rgba(84,72,56,0.04) 0px, transparent 3px)",
    vignette: "rgba(68, 56, 42, 0.24)",
    frameBorder: "#BFA98C",
    frameBg: "#FFFDF9",
    frameText: "#26201A",
    frameSubtext: "#766A5E",
  },
  dark_desk: {
    baseBg: "#211C18",
    grainGradient:
      "repeating-linear-gradient(92deg, rgba(255,236,210,0.03) 0px, rgba(0,0,0,0.16) 22px, rgba(255,230,200,0.02) 44px)",
    vignette: "rgba(0, 0, 0, 0.56)",
    frameBorder: "#5A4A3A",
    frameBg: "#F7F1E6",
    frameText: "#231C16",
    frameSubtext: "#6E5F50",
  },
};

interface PolaroidPlacement {
  xPct: number;
  yPct: number;
  rotDeg: number;
  fromX: number;
  fromY: number;
  delayFrames: number;
}

function getPlacements(count: number, hasCenter: boolean): PolaroidPlacement[] {
  if (!hasCenter) {
    // Balanced editorial table spread without center frame
    const spread: PolaroidPlacement[] = [
      { xPct: 28, yPct: 30, rotDeg: -8.5, fromX: -180, fromY: -120, delayFrames: 4 },
      { xPct: 72, yPct: 32, rotDeg: 7.2, fromX: 180, fromY: -100, delayFrames: 14 },
      { xPct: 30, yPct: 70, rotDeg: 5.5, fromX: -160, fromY: 140, delayFrames: 24 },
      { xPct: 71, yPct: 68, rotDeg: -6.8, fromX: 160, fromY: 140, delayFrames: 34 },
      { xPct: 50, yPct: 50, rotDeg: -2.2, fromX: 0, fromY: 160, delayFrames: 44 },
      { xPct: 50, yPct: 22, rotDeg: 3.4, fromX: 0, fromY: -160, delayFrames: 52 },
    ];
    return spread.slice(0, count);
  }

  // Framing corners / edges around the classic center card (2–6 polaroids)
  const aroundCenter: PolaroidPlacement[] = [
    { xPct: 18, yPct: 21, rotDeg: -11, fromX: -170, fromY: -140, delayFrames: 8 },
    { xPct: 82, yPct: 22, rotDeg: 9.5, fromX: 170, fromY: -130, delayFrames: 18 },
    { xPct: 17, yPct: 79, rotDeg: 8.5, fromX: -170, fromY: 140, delayFrames: 28 },
    { xPct: 83, yPct: 78, rotDeg: -9.5, fromX: 170, fromY: 140, delayFrames: 38 },
    { xPct: 50, yPct: 14, rotDeg: -3.2, fromX: 0, fromY: -160, delayFrames: 46 },
    { xPct: 50, yPct: 86, rotDeg: 3.6, fromX: 0, fromY: 160, delayFrames: 54 },
  ];
  return aroundCenter.slice(0, count);
}

export const PolaroidTableShowcase: React.FC<{
  props: ScenePolaroidTableShowcase["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const grainId = `desk-grain-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const surface = SURFACE_STYLES[props.surfaceStyle] ?? SURFACE_STYLES.wood_warm;
  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const sceneDur = Math.max(30, context.sceneDurationInFrames);

  const photos = (props.photoSlots ?? [])
    .slice(0, 6)
    .map((slotId) => context.slots.photos[slotId])
    .filter((u): u is string => Boolean(u));

  const centerPhoto = props.centerPhotoSlot
    ? context.slots.photos[props.centerPhotoSlot]
    : undefined;
  const centerTitle = props.centerTitleSlot
    ? context.slots.texts[props.centerTitleSlot]
    : undefined;
  const centerSubtitle = props.centerSubtitleSlot
    ? context.slots.texts[props.centerSubtitleSlot]
    : undefined;
  const hasCenter = Boolean(centerPhoto || centerTitle);

  const placements = getPlacements(Math.max(1, photos.length), hasCenter);

  // Calm continuous slow zoom-out + gentle editorial tilt (ZERO harsh JJ shake)
  const slowZoom = interpolate(frame, [0, sceneDur], [1.07, 0.985], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASING_CALM,
  });
  const subtleTilt = Math.sin(frame / 68) * 0.85;

  const minSide = Math.min(width, height);
  const polaroidW = Math.round(minSide * (hasCenter ? 0.30 : 0.36));
  const polaroidPhotoH = Math.round(polaroidW * 0.94);

  const centerFramePop = spring({
    frame: Math.max(0, frame - 2),
    fps,
    config: { damping: 16, stiffness: 140, mass: 0.75 },
  });

  // Warm window sunlight sweep across desk
  const sunSweepPct = interpolate(frame, [0, sceneDur], [18, 82], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sunBreath = 0.85 + Math.sin(frame / 36) * 0.15;
  const sunOpacity = Math.max(0, Math.min(1, props.sunlightIntensity)) * sunBreath;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: surface.baseBg,
        backgroundImage: surface.grainGradient,
        overflow: "hidden",
      }}
    >
      {/* Subtle Surface Texture */}
      <svg
        width={0}
        height={0}
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <filter id={grainId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.65"
              numOctaves={2}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Camera Stage: Slow Calm Zoom-Out & Subtle Tilt */}
      <AbsoluteFill
        style={{
          transform: `scale(${slowZoom.toFixed(4)}) rotate(${subtleTilt.toFixed(2)}deg)`,
          transformOrigin: "center center",
          willChange: "transform",
        }}
      >
        {/* Polaroid Cards Spread Around the Desk */}
        {photos.map((url, idx) => {
          const p = placements[idx % placements.length];
          const enter = spring({
            frame: Math.max(0, frame - p.delayFrames),
            fps,
            config: { damping: 15, stiffness: 135, mass: 0.72 },
          });

          const tx = interpolate(enter, [0, 1], [p.fromX, 0]);
          const ty = interpolate(enter, [0, 1], [p.fromY, 0]);
          const scale = interpolate(enter, [0, 1], [0.82, 1]);

          // Gentle independent float/drift
          const floatY = Math.sin(frame / 38 + idx * 1.4) * 5.5;
          const floatRot = Math.cos(frame / 46 + idx * 1.1) * 0.9;
          const caption = props.polaroidCaptions?.[idx] ?? "";

          return (
            <div
              key={`polaroid-${idx}`}
              style={{
                position: "absolute",
                left: `${p.xPct}%`,
                top: `${p.yPct}%`,
                width: polaroidW,
                padding: `${Math.round(polaroidW * 0.055)}px ${Math.round(polaroidW * 0.055)}px ${Math.round(polaroidW * 0.19)}px`,
                backgroundColor: "#FAF7F1",
                borderRadius: 4,
                boxShadow:
                  "0 24px 48px rgba(28, 18, 10, 0.30), 0 4px 12px rgba(28, 18, 10, 0.14)",
                transform: `translate3d(-50%, -50%, 0) translate3d(${tx.toFixed(1)}px, ${(ty + floatY).toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${(p.rotDeg + floatRot).toFixed(2)}deg)`,
                opacity: enter,
                willChange: "transform, opacity",
              }}
            >
              {/* Soft masking tape accent at top */}
              <div
                style={{
                  position: "absolute",
                  top: -11,
                  left: "50%",
                  width: Math.round(polaroidW * 0.28),
                  height: 22,
                  marginLeft: -Math.round(polaroidW * 0.14),
                  backgroundColor: "rgba(235, 221, 193, 0.72)",
                  transform: `rotate(${idx % 2 === 0 ? -3 : 3}deg)`,
                  boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
                }}
              />
              <div
                style={{
                  width: "100%",
                  height: polaroidPhotoH,
                  overflow: "hidden",
                  backgroundColor: "#D8CFC0",
                }}
              >
                <Img
                  src={url}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              </div>
              {caption && (
                <p
                  style={{
                    margin: "12px 4px 0",
                    textAlign: "center",
                    fontFamily: bodyFont,
                    fontSize: Math.max(15, Math.round(polaroidW * 0.062)),
                    fontWeight: 500,
                    color: "#43382E",
                    letterSpacing: "0.01em",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {caption}
                </p>
              )}
            </div>
          );
        })}

        {/* Optional Classic Center Frame */}
        {hasCenter && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: Math.round(minSide * 0.44),
              minHeight: Math.round(minSide * 0.48),
              padding: 18,
              backgroundColor: surface.frameBorder,
              borderRadius: 6,
              boxShadow:
                "0 30px 64px rgba(24, 14, 6, 0.36), inset 0 1px 1px rgba(255,255,255,0.28)",
              transform: `translate3d(-50%, -50%, 0) scale(${(0.9 + centerFramePop * 0.1).toFixed(4)}) translate3d(0, ${(Math.sin(frame / 44) * 3.5).toFixed(1)}px, 0)`,
              opacity: centerFramePop,
              willChange: "transform, opacity",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                minHeight: Math.round(minSide * 0.44),
                backgroundColor: surface.frameBg,
                padding: centerPhoto ? 14 : 32,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "inset 0 2px 10px rgba(30,20,10,0.12)",
              }}
            >
              {centerPhoto ? (
                <div
                  style={{
                    width: "100%",
                    height: Math.round(minSide * 0.38),
                    overflow: "hidden",
                  }}
                >
                  <Img
                    src={centerPhoto}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                </div>
              ) : null}

              {centerTitle && (
                <div
                  style={{
                    marginTop: centerPhoto ? 14 : 0,
                    textAlign: "center",
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontFamily: headingFont,
                      fontSize: centerPhoto
                        ? Math.round(minSide * 0.032)
                        : Math.round(minSide * 0.048),
                      fontWeight: 600,
                      lineHeight: 1.24,
                      color: surface.frameText,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {centerTitle}
                  </p>
                  {centerSubtitle && (
                    <p
                      style={{
                        margin: "12px 0 0",
                        fontFamily: bodyFont,
                        fontSize: Math.round(minSide * 0.022),
                        color: surface.frameSubtext,
                        letterSpacing: "0.04em",
                      }}
                    >
                      {centerSubtitle}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </AbsoluteFill>

      {/* Surface Micro-Grain */}
      <AbsoluteFill
        style={{
          filter: `url(#${grainId})`,
          opacity: 0.16,
          mixBlendMode: "multiply",
          pointerEvents: "none",
        }}
      />

      {/* Sweeping Warm Window Sunlight Glare & Soft Haze */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 65% 55% at ${sunSweepPct.toFixed(1)}% 26%, rgba(255, 240, 206, ${(0.52 * sunOpacity).toFixed(3)}) 0%, rgba(255, 214, 152, ${(0.22 * sunOpacity).toFixed(3)}) 45%, rgba(255, 240, 206, 0) 78%)`,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {/* Soft Table Edge Vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 48%, ${surface.vignette} 100%)`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
