import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer, AudioWaveform } from "../effects/KineticText";
import { SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneGlassAlbumShowcase } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

export const GlassAlbumShowcase: React.FC<{
  props: SceneGlassAlbumShowcase["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const monoFont = useCuratedFont("JetBrains Mono");

  const photoUrl = context.slots.photos[props.photoSlot];
  const titleText = context.slots.texts[props.titleSlot] || "Midnight Echo";
  const artistTag =
    context.slots.texts[props.artistOrTagSlot] || "NOW PLAYING";
  const stickerUrl = props.stickerAssetSlot
    ? context.slots.assets[props.stickerAssetSlot]
    : undefined;

  const isLandscape = width > height;
  const minSide = Math.min(width, height);
  const t = frame / Math.max(1, fps);

  const cardPop = spring({ frame, fps, config: SPRING_ELASTIC_CONFIG });
  const rotY = Math.sin(t * 0.95) * 6.5 - 4;
  const rotX = Math.cos(t * 0.78) * 3.8 + 3;
  const floatY = Math.sin(t * 1.25) * 8;
  const stickerSpin = (t * 28) % 360;

  const cardW = isLandscape ? Math.round(width * 0.64) : Math.round(minSide * 0.76);
  const artSize = isLandscape
    ? Math.round(minSide * 0.44)
    : Math.round(cardW * 0.76);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0B0C12",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Adaptive Photo Color Extraction Backdrop (Ultra-Soft Saturated Blur) */}
      {photoUrl ? (
        <AbsoluteFill
          style={{
            transform: `scale(${(1.24 + Math.sin(t * 0.45) * 0.04).toFixed(4)})`,
            filter: "blur(68px) saturate(1.75) brightness(0.68)",
            willChange: "transform",
          }}
        >
          <Img
            src={photoUrl}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse at 35% 30%, ${context.theme.accentColor}88, #0B0C12 72%)`,
          }}
        />
      )}

      {/* Subtle Ambient Depth Vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(10,12,18,0.12) 0%, rgba(6,7,11,0.72) 100%)",
        }}
      />

      {/* 3D Tilted Frosted Glass Stage */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          perspective: 1250,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: Math.round(minSide * 0.042),
        }}
      >
        <div
          style={{
            position: "relative",
            width: cardW,
            padding: Math.round(minSide * 0.042),
            borderRadius: 34,
            background:
              "linear-gradient(155deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.08) 52%, rgba(12,14,22,0.45) 100%)",
            backdropFilter: "blur(32px)",
            WebkitBackdropFilter: "blur(32px)",
            border: "1.5px solid rgba(255, 255, 255, 0.30)",
            boxShadow:
              "0 44px 100px rgba(0,0,0,0.56), inset 0 1.5px 0 rgba(255,255,255,0.42)",
            display: "flex",
            flexDirection: isLandscape ? "row" : "column",
            alignItems: "center",
            gap: Math.round(minSide * 0.036),
            opacity: cardPop,
            transform: `translate3d(0, ${(floatY + interpolate(cardPop, [0, 1], [44, 0])).toFixed(1)}px, 0) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${interpolate(cardPop, [0, 1], [0.88, 1]).toFixed(4)})`,
            willChange: "transform, opacity",
          }}
        >
          {/* Album Art Container */}
          <div
            style={{
              position: "relative",
              width: artSize,
              height: artSize,
              flexShrink: 0,
              borderRadius: 24,
              overflow: "hidden",
              boxShadow: "0 24px 52px rgba(0, 0, 0, 0.48)",
              border: "1px solid rgba(255,255,255,0.22)",
            }}
          >
            {photoUrl ? (
              <Img
                src={photoUrl}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  background: `linear-gradient(135deg, ${context.theme.accentColor}, ${context.theme.secondaryAccent})`,
                }}
              />
            )}
          </div>

          {/* Title, Artist Tag & Animated Micro-Waveform */}
          <div
            style={{
              flex: 1,
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: isLandscape ? "flex-start" : "center",
              textAlign: isLandscape ? "left" : "center",
              gap: 10,
            }}
          >
            <span
              style={{
                fontFamily: monoFont,
                fontSize: Math.round(minSide * 0.017),
                fontWeight: 700,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "rgba(255, 255, 255, 0.72)",
              }}
            >
              {artistTag}
            </span>

            <h2
              style={{
                margin: 0,
                fontFamily: headingFont,
                fontSize: Math.round(minSide * (isLandscape ? 0.048 : 0.054)),
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: "-0.025em",
                color: "#FFFFFF",
                textShadow: "0 4px 18px rgba(0,0,0,0.32)",
              }}
            >
              {titleText}
            </h2>

            {props.showWaveform && (
              <div style={{ marginTop: 10 }}>
                <AudioWaveform
                  color="rgba(255, 255, 255, 0.92)"
                  barCount={17}
                  height={38}
                  width={Math.min(240, Math.round(cardW * 0.55))}
                  barWidth={4}
                  gap={6}
                />
              </div>
            )}
          </div>

          {/* Slowly Rotating Corner Sticker or Glass Stamp Badge */}
          <div
            style={{
              position: "absolute",
              top: -26,
              right: -24,
              width: Math.round(minSide * 0.12),
              height: Math.round(minSide * 0.12),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `rotate(${stickerSpin.toFixed(1)}deg)`,
              willChange: "transform",
            }}
          >
            {stickerUrl ? (
              <Img
                src={stickerUrl}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  filter: "drop-shadow(0 10px 22px rgba(0,0,0,0.4))",
                }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  backgroundColor: "rgba(255,255,255,0.16)",
                  backdropFilter: "blur(14px)",
                  border: "1.5px dashed rgba(255,255,255,0.5)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: bodyFont,
                  fontSize: Math.round(minSide * 0.015),
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  color: "#FFFFFF",
                  boxShadow: "0 12px 28px rgba(0,0,0,0.34)",
                }}
              >
                HI-FI
              </div>
            )}
          </div>
        </div>

        {/* Synchronized Lyrics / Quote Overlay */}
        {props.words.length > 0 && (
          <div style={{ maxWidth: cardW }}>
            <ActiveWordsRenderer
              words={props.words}
              font={context.theme.fontHeading}
              fontSize={Math.round(minSide * 0.05)}
              textColor="#FFFFFF"
              accentColor={context.theme.accentColor}
              highlightStyle="glow"
              textStyle="editorial_shadow"
            />
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
