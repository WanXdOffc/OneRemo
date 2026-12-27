import React, { useId } from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useCuratedFont } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { ScenePhotoVelocityCut } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface PhotoVelocityCutProps {
  props: ScenePhotoVelocityCut["props"];
  context: SceneRenderContext;
}

const CROSS_TRANSITION_FRAMES = 14;

export const PhotoVelocityCut: React.FC<PhotoVelocityCutProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const {
    theme,
    slots,
    backgroundColor,
    sceneStartFrame,
    sceneDurationInFrames,
    beatFrames,
  } = context;

  const rawId = useId();
  const blurFilterId = `jj-vel-blur-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const headingFont = useCuratedFont(theme.fontHeading);
  const bodyFont = useCuratedFont(theme.fontBody);

  const globalFrame = sceneStartFrame + frame;
  const jjStyle = props.jjStyle ?? "capcut_sway";
  const dropStart = props.dropStartFrame ?? 0;
  const outroStart = props.outroStartFrame ?? sceneDurationInFrames + 9999;
  const outroBgColor = props.outroBgColor ?? "#050714";

  const isBuildUp = frame < dropStart;
  const isOutro = frame >= outroStart;
  const isBeatDrop = !isBuildUp && !isOutro;

  // ---------------------------------------------------------------------------
  // 1. Active Photo & Smooth Cross-Dissolve Transition (no hard vertical seam!)
  // ---------------------------------------------------------------------------
  const sortedCuts = [...props.cutFrames].sort((a, b) => a - b);
  let cutIndex = 0;
  for (let i = 0; i < sortedCuts.length; i++) {
    if (frame >= sortedCuts[i]) {
      cutIndex = i;
    }
  }

  const currentCutFrame = sortedCuts[cutIndex] ?? 0;
  const framesSincePhotoCut = Math.max(0, frame - currentCutFrame);
  const isCrossTransitioning =
    cutIndex > 0 && framesSincePhotoCut < CROSS_TRANSITION_FRAMES;

  const currentSlotKey = props.photoSlots[cutIndex % props.photoSlots.length];
  const prevSlotKey =
    cutIndex > 0
      ? props.photoSlots[(cutIndex - 1) % props.photoSlots.length]
      : undefined;

  const currentPhotoSrc = slots.photos[currentSlotKey];
  const prevPhotoSrc = prevSlotKey ? slots.photos[prevSlotKey] : undefined;

  const crossProgress = isCrossTransitioning
    ? framesSincePhotoCut / CROSS_TRANSITION_FRAMES
    : 1;
  const crossEased = EASING_EXPO_OUT(crossProgress);
  const crossBlur = isCrossTransitioning
    ? Math.sin(crossProgress * Math.PI) * 14
    : 0;

  // ---------------------------------------------------------------------------
  // 2. Authentic Smooth CapCut JJ Graph Curves (zero chaotic jitter!)
  // ---------------------------------------------------------------------------
  let scale = 1.0;
  let panX = 0;
  let panY = 0;
  let rotateDeg = 0;
  let flipX = 1;
  let brightness = 1.0;
  let beatBlurY = 0;
  let echoGhostOpacity = 0;
  let echoGhostScale = 1.0;
  let dropFlashOpacity = 0;

  if (isBuildUp) {
    if (jjStyle === "capcut_sway") {
      // 00:00–00:09.5 calm steady photo -> 00:09.5–00:11.0 smooth pre-drop zoom-in
      const preDropStart = Math.max(0, dropStart - 90);
      if (frame < preDropStart) {
        scale = interpolate(frame, [0, Math.max(1, preDropStart)], [1.0, 1.04], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      } else {
        scale = interpolate(frame, [preDropStart, dropStart], [1.04, 1.15], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      }
    } else {
      // Timur build-up: smooth gentle zoom-in accelerating slightly on "one two three!"
      const countInStart = Math.max(0, dropStart - 72);
      if (frame < countInStart) {
        scale = interpolate(frame, [0, Math.max(1, countInStart)], [1.0, 1.04], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      } else {
        scale = interpolate(frame, [countInStart, dropStart], [1.04, 1.14], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      }
    }
  } else if (isBeatDrop) {
    const activeBeats =
      beatFrames && beatFrames.length > 0
        ? beatFrames.filter((bf) => bf >= sceneStartFrame + dropStart)
        : sortedCuts.map((c) => sceneStartFrame + c);

    let lastBeat = sceneStartFrame + dropStart;
    let nextBeat = lastBeat + 48;
    let beatIdx = 0;
    for (let i = 0; i < activeBeats.length; i++) {
      if (globalFrame >= activeBeats[i]) {
        lastBeat = activeBeats[i];
        nextBeat = activeBeats[i + 1] ?? lastBeat + 48;
        beatIdx = i;
      } else {
        break;
      }
    }

    const dt = Math.max(0, globalFrame - lastBeat);
    const beatLen = Math.max(16, nextBeat - lastBeat);
    const p = Math.min(1, dt / beatLen); // 0..1 smooth phase across THIS single beat
    const dir = beatIdx % 2 === 0 ? 1 : -1;

    if (jjStyle === "capcut_sway") {
      // Smooth CapCut "JJ Ayun / JJ Tipis" Pendulum Groove:
      // Single clean half-sine arch per beat (glides out smoothly and glides right back to center!)
      const pendulum = Math.sin(p * Math.PI);
      const smoothImpact = Math.exp(-dt / 6.8);

      scale = 1.04 + 0.12 * smoothImpact;
      panX = pendulum * 30 * dir;
      panY = pendulum * 20;
      rotateDeg = pendulum * 2.4 * dir;
      brightness = props.flashOnCut ? 1 + 0.14 * Math.exp(-dt / 4.2) : 1;
      beatBlurY =
        props.directionalBlur && dt < 5 ? 7 * (1 - dt / 5) : 0;

      // Iconic CapCut "Echo Zoom" translucent ghost wave on even beats (matches 00:13 & 00:17)
      if (beatIdx % 2 === 0 && p < 0.72) {
        const ghostP = EASING_EXPO_OUT(p / 0.72);
        echoGhostScale = 1.02 + ghostP * 0.28;
        echoGhostOpacity = (1 - ghostP) * 0.34;
      }
    } else if (jjStyle === "timur_flip") {
      // Authentic `jj_timur su panas.mp4` CapCut JJ:
      // Smooth alternating ±6.5° pendulum tilt + elastic zoom bounce + rhythmic horizontal Mirror Flip!
      const pendulum = Math.sin(p * Math.PI);
      const bounceImpact = Math.exp(-dt / 5.4);

      scale = 1.03 + 0.14 * bounceImpact;
      panX = pendulum * 24 * dir;
      panY = Math.sin(p * Math.PI) * 16;
      rotateDeg = pendulum * 6.5 * dir;
      brightness = props.flashOnCut ? 1 + 0.16 * Math.exp(-dt / 3.8) : 1;
      beatBlurY =
        props.directionalBlur && dt < 4 ? 8 * (1 - dt / 4) : 0;

      if (props.flipBeatStep > 0) {
        const flipCycle = Math.floor(beatIdx / props.flipBeatStep);
        flipX = flipCycle % 2 === 1 ? -1 : 1;
      }

      // Crisp soft white flash right on beat drop start (00:05.6) & photo switch (00:09.0)
      if (framesSincePhotoCut < 8) {
        dropFlashOpacity = (1 - framesSincePhotoCut / 8) * 0.65;
      } else if (frame - dropStart < 8) {
        dropFlashOpacity = (1 - (frame - dropStart) / 8) * 0.72;
      }
    } else {
      // Classic JJ fallback
      const impact = Math.exp(-dt / 4.5);
      scale = 1.02 + 0.16 * impact;
      panX = Math.sin(dt * 0.45) * 34 * impact * dir;
      panY = Math.sin(dt * 0.45) * 24 * impact;
      rotateDeg = Math.cos(dt * 0.45) * 3.0 * impact * dir;
      brightness = props.flashOnCut ? 1 + 0.25 * Math.exp(-dt / 3.0) : 1;
      beatBlurY = props.directionalBlur && dt < 4 ? 10 * (1 - dt / 4) : 0;
    }
  } else {
    scale = 1.03;
  }

  // ---------------------------------------------------------------------------
  // 3. Intro Soft White Flash (optional, for `jj_timur su panas.mp4` 00:00–00:00.4)
  // ---------------------------------------------------------------------------
  const introFlashOpacity =
    props.introFlash && frame < 22
      ? interpolate(frame, [0, 22], [0.92, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // ---------------------------------------------------------------------------
  // 4. Outro Transition (White-Out `#FFFFFF` OR White Flash -> `#050714`)
  // ---------------------------------------------------------------------------
  let outroFlashOpacity = 0;
  let mediaVisible = true;
  let outroTintOpacity = 0;
  const isWhiteOutro = outroBgColor.toUpperCase() === "#FFFFFF";

  if (isOutro) {
    const dtOutro = frame - outroStart;
    if (isWhiteOutro) {
      // Smooth bright white-out ending (`jj_timur su panas.mp4` 00:13.2–00:14.4)
      outroFlashOpacity = interpolate(dtOutro, [0, 14], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
    } else {
      // Smooth cool-blue darken -> white bloom -> silky fade to `#050714` (`jedag jedug.mp4`)
      if (dtOutro < 12) {
        outroTintOpacity = interpolate(dtOutro, [0, 12], [0, 0.55], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      } else if (dtOutro < 20) {
        outroTintOpacity = 0.55;
        outroFlashOpacity = interpolate(dtOutro, [12, 20], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      } else {
        mediaVisible = false;
        const fadeDur = Math.max(24, sceneDurationInFrames - outroStart - 24);
        outroFlashOpacity = interpolate(dtOutro, [20, 20 + fadeDur], [1, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Watermark & Captions (Bars OR Multi-Color TikTok Pills)
  // ---------------------------------------------------------------------------
  const watermarkKey = props.watermarkSlot ?? props.centerStickerAssetSlot;
  const watermarkSrc = watermarkKey ? slots.assets[watermarkKey] : undefined;

  const primaryCaption = props.overlayCaptionSlot
    ? (slots.texts[props.overlayCaptionSlot] ?? props.overlayCaptionSlot)
    : undefined;
  const secondaryCaption = props.secondaryCaptionSlot
    ? (slots.texts[props.secondaryCaptionSlot] ?? props.secondaryCaptionSlot)
    : undefined;

  const captionFadeStart =
    props.captionHideAtFrame ?? (dropStart > 0 ? dropStart : undefined);
  const captionOpacity =
    captionFadeStart !== undefined
      ? interpolate(frame, [captionFadeStart, captionFadeStart + 10], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const watermarkScale = isBeatDrop
    ? 1 + Math.max(0, scale - 1.04) * 0.5
    : 1 + Math.sin((frame / Math.max(1, fps)) * 2.0) * 0.015;

  // Combine directional SVG blur + subtle brightness
  const totalBlurX = crossBlur;
  const totalBlurY = beatBlurY + crossBlur * 0.35;
  const hasSvgBlur = totalBlurX > 0.35 || totalBlurY > 0.35;

  const filterParts: string[] = [];
  if (hasSvgBlur) {
    filterParts.push(`url(#${blurFilterId})`);
  }
  if (brightness > 1.005) {
    filterParts.push(`brightness(${brightness.toFixed(3)})`);
  }
  const combinedFilter = filterParts.length > 0 ? filterParts.join(" ") : undefined;

  const jjTransform = `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scaleX(${(scale * flipX).toFixed(4)}) scaleY(${scale.toFixed(4)}) rotate(${rotateDeg.toFixed(3)}deg)`;

  const renderPhotoFill = (src?: string) =>
    src ? (
      <Img
        src={src}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    ) : (
      <AbsoluteFill
        style={{
          background: `linear-gradient(150deg, ${theme.darkBackground}, ${theme.secondaryAccent})`,
        }}
      />
    );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: mediaVisible ? backgroundColor : outroBgColor,
        overflow: "hidden",
      }}
    >
      {hasSvgBlur && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            <filter id={blurFilterId} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${totalBlurX.toFixed(2)} ${totalBlurY.toFixed(2)}`}
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* Main Media wrapped in 3x3 Mirrored <MotionTile> */}
      {mediaVisible && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          {isCrossTransitioning && prevPhotoSrc ? (
            <>
              {/* Smooth Cross-Dissolve + Zoom-Blur (zero hard vertical seam!) */}
              <AbsoluteFill
                style={{
                  opacity: 1 - crossEased,
                  transform: `translate3d(${(-48 * crossEased).toFixed(1)}px, 0, 0) scale(${(1 + 0.14 * crossEased).toFixed(4)})`,
                  willChange: "transform, opacity",
                }}
              >
                <MotionTile transform={jjTransform} filter={combinedFilter}>
                  {renderPhotoFill(prevPhotoSrc)}
                </MotionTile>
              </AbsoluteFill>
              <AbsoluteFill
                style={{
                  opacity: crossEased,
                  transform: `translate3d(${(48 * (1 - crossEased)).toFixed(1)}px, 0, 0) scale(${(1.12 - 0.12 * crossEased).toFixed(4)})`,
                  willChange: "transform, opacity",
                }}
              >
                <MotionTile transform={jjTransform} filter={combinedFilter}>
                  {renderPhotoFill(currentPhotoSrc)}
                </MotionTile>
              </AbsoluteFill>
            </>
          ) : (
            <MotionTile transform={jjTransform} filter={combinedFilter}>
              {renderPhotoFill(currentPhotoSrc)}
            </MotionTile>
          )}

          {/* CapCut "Echo Zoom" Translucent Ghost Layer */}
          {echoGhostOpacity > 0.01 && (
            <AbsoluteFill
              style={{
                opacity: echoGhostOpacity,
                transform: `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${echoGhostScale.toFixed(4)})`,
                pointerEvents: "none",
                willChange: "transform, opacity",
              }}
            >
              {renderPhotoFill(currentPhotoSrc)}
            </AbsoluteFill>
          )}
        </AbsoluteFill>
      )}

      {/* Cool-Blue Outro Pre-Darken Tint */}
      {mediaVisible && outroTintOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0A102B",
            opacity: outroTintOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Subtle Vignette */}
      {mediaVisible && jjStyle !== "timur_flip" && (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at center, transparent 48%, rgba(0,0,0,0.4) 100%)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Centered Metallic Chrome Watermark */}
      {mediaVisible && watermarkSrc && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            zIndex: 8,
          }}
        >
          <Img
            src={watermarkSrc}
            style={{
              width: 440,
              height: 140,
              objectFit: "contain",
              transform: `translate3d(0, 0, 0) scale(${watermarkScale.toFixed(4)})`,
              filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.75))",
              willChange: "transform",
            }}
          />
        </div>
      )}

      {/* Style 1: Full-Width TikTok Caption Strips (`jedag jedug.mp4`) */}
      {mediaVisible &&
        primaryCaption &&
        captionOpacity > 0.01 &&
        props.captionStyle === "tiktok_bars" && (
          <div
            style={{
              position: "absolute",
              top: 1210,
              left: 0,
              right: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 22,
              opacity: captionOpacity,
              zIndex: 15,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                width: "100%",
                padding: "16px 40px",
                backgroundColor: "rgba(0, 0, 0, 0.78)",
                textAlign: "center",
                fontFamily: bodyFont,
                fontSize: 42,
                fontWeight: 700,
                color: "#FFFFFF",
                letterSpacing: "-0.01em",
              }}
            >
              {primaryCaption}
            </div>
            {secondaryCaption && (
              <div
                style={{
                  width: "100%",
                  padding: "16px 40px",
                  backgroundColor: "rgba(0, 0, 0, 0.78)",
                  textAlign: "center",
                  fontFamily: bodyFont,
                  fontSize: 42,
                  fontWeight: 700,
                  color: "#FFFFFF",
                  letterSpacing: "-0.01em",
                }}
              >
                {secondaryCaption}
              </div>
            )}
          </div>
        )}

      {/* Style 2: Multi-Color Indonesian TikTok Stacked Pill Stickers (`jj_timur su panas.mp4`) */}
      {mediaVisible &&
        props.captionStyle === "tiktok_pills" &&
        props.stickerLines &&
        captionOpacity > 0.01 && (
          <div
            style={{
              position: "absolute",
              bottom: 210,
              left: 36,
              right: 36,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
              opacity: captionOpacity,
              zIndex: 15,
              pointerEvents: "none",
            }}
          >
            {props.stickerLines.map((line, lineIdx) => (
              <div
                key={lineIdx}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                {line.map((seg, segIdx) => {
                  const bg =
                    seg.variant === "yellow"
                      ? "#FFE600"
                      : seg.variant === "black"
                        ? "#0C0D10"
                        : "#FFFFFF";
                  const color =
                    seg.variant === "black" ? "#FFFFFF" : "#0C0D10";
                  return (
                    <span
                      key={segIdx}
                      style={{
                        backgroundColor: bg,
                        color,
                        fontFamily: headingFont,
                        fontSize: lineIdx >= 3 ? 42 : 48,
                        fontWeight: 900,
                        padding: "6px 18px",
                        borderRadius: 14,
                        letterSpacing: "-0.02em",
                        boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
                        lineHeight: 1.15,
                      }}
                    >
                      {seg.text}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        )}

      {/* Style 3: Standard Badge */}
      {mediaVisible &&
        primaryCaption &&
        captionOpacity > 0.01 &&
        props.captionStyle === "badge" && (
          <div
            style={{
              position: "absolute",
              bottom: 220,
              left: 64,
              right: 64,
              display: "flex",
              justifyContent: "center",
              opacity: captionOpacity,
              zIndex: 15,
            }}
          >
            <div
              style={{
                padding: "18px 40px",
                borderRadius: 24,
                backgroundColor: "rgba(10,10,14,0.78)",
                border: `2px solid ${theme.accentColor}`,
                color: "#FFFFFF",
                fontFamily: headingFont,
                fontSize: 54,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                textTransform: "uppercase",
              }}
            >
              {primaryCaption}
            </div>
          </div>
        )}

      {/* Intro Flash / Drop Flash / Outro Flash */}
      {(introFlashOpacity > 0.005 ||
        dropFlashOpacity > 0.005 ||
        outroFlashOpacity > 0.005) && (
        <AbsoluteFill
          style={{
            backgroundColor: "#FFFFFF",
            opacity: Math.min(
              1,
              Math.max(introFlashOpacity, dropFlashOpacity, outroFlashOpacity)
            ),
            pointerEvents: "none",
            zIndex: 25,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
