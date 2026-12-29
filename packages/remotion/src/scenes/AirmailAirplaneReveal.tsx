import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  PencilScribbleAction,
  PopFlowersCluster,
  SwirlingPaperScraps,
} from "../effects/DoodleProps";
import { KineticText, useCuratedFont } from "../effects/KineticText";
import { EASING_EXPO_OUT } from "../effects/physics";
import { ProceduralBackground } from "../effects/ProceduralBackground";
import { StickerCutout } from "../effects/StickerCutout";
import type { SceneAirmailAirplaneReveal } from "../schema";
import { RubberStampText } from "../typography/CollageTextStyles";
import { resolvePhotoOrCutout, type SceneRenderContext } from "../utils/slots";

export interface AirmailAirplaneRevealProps {
  props: SceneAirmailAirplaneReveal["props"];
  context: SceneRenderContext;
}

/** Deterministic zig-zag cubic flight curve from bottom-left -> upper-right -> mid-left -> center */
function sampleZigZagPath(
  u: number,
  width: number,
  height: number
): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, u));
  // Smooth 3-segment piecewise Hermite/Bezier zig-zag ending squarely at (0.5, 0.54)
  if (clamped < 0.36) {
    const s = clamped / 0.36;
    const x = interpolate(s, [0, 1], [-width * 0.14, width * 0.78]);
    const y =
      interpolate(s, [0, 1], [height * 0.84, height * 0.28]) -
      Math.sin(s * Math.PI) * height * 0.08;
    return { x, y };
  }
  if (clamped < 0.7) {
    const s = (clamped - 0.36) / 0.34;
    const x = interpolate(s, [0, 1], [width * 0.78, width * 0.2]);
    const y =
      interpolate(s, [0, 1], [height * 0.28, height * 0.44]) -
      Math.sin(s * Math.PI) * height * 0.07;
    return { x, y };
  }
  const s = (clamped - 0.7) / 0.3;
  const eased = EASING_EXPO_OUT(s);
  const x = interpolate(eased, [0, 1], [width * 0.2, width * 0.5]);
  const y =
    interpolate(eased, [0, 1], [height * 0.44, height * 0.56]) -
    Math.sin(s * Math.PI) * height * 0.05;
  return { x, y };
}

const AirmailPaperPlaneSvg: React.FC<{ size: number }> = ({ size }) => {
  const h = Math.round(size * 0.62);
  return (
    <svg
      width={size}
      height={h}
      viewBox="0 0 220 136"
      style={{
        overflow: "visible",
        filter: "drop-shadow(0 14px 20px rgba(8, 20, 44, 0.38))",
      }}
    >
      {/* White outer die-cut border */}
      <polygon
        points="214,68 12,12 52,68 12,124"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth={14}
        strokeLinejoin="round"
      />
      {/* Upper wing */}
      <polygon
        points="214,68 12,12 52,68"
        fill="#FAF6EC"
        stroke="#151821"
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
      {/* Lower wing */}
      <polygon
        points="214,68 52,68 12,124"
        fill="#EDE4D2"
        stroke="#151821"
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
      {/* Inner crease fold shadow */}
      <polygon
        points="214,68 52,68 38,94"
        fill="#D2C6B0"
        stroke="#151821"
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      {/* Red & blue airmail stripes along top & bottom edges */}
      <line
        x1={42}
        y1={24}
        x2={182}
        y2={61}
        stroke="#D9383A"
        strokeWidth={7}
        strokeDasharray="16 14"
      />
      <line
        x1={56}
        y1={28}
        x2={192}
        y2={64}
        stroke="#255AA8"
        strokeWidth={7}
        strokeDasharray="16 14"
      />
      <line
        x1={42}
        y1={112}
        x2={182}
        y2={75}
        stroke="#D9383A"
        strokeWidth={6}
        strokeDasharray="14 14"
      />
    </svg>
  );
};

export const AirmailAirplaneReveal: React.FC<AirmailAirplaneRevealProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);

  const minDim = Math.min(width, height);
  const isLandscape = width > height;
  const t = frame / Math.max(1, fps);

  const { src: photoUrl, isCutout } = resolvePhotoOrCutout(
    context.slots,
    props.photoSlot
  );
  const pencilUrl = props.pencilAssetSlot
    ? context.slots.assets[props.pencilAssetSlot]
    : undefined;
  const resolvedCrossOutText =
    (props.crossOutStampSlot && context.slots.texts[props.crossOutStampSlot]) ||
    props.crossOutStampText;

  // Phase 1: Airplane zig-zag flight (0 -> unfoldAtFrame)
  const flightU = interpolate(frame, [0, Math.max(12, props.unfoldAtFrame)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const posNow = sampleZigZagPath(flightU, width, height);
  const posPrev = sampleZigZagPath(Math.max(0, flightU - 0.012), width, height);
  const headingDeg =
    (Math.atan2(posNow.y - posPrev.y, posNow.x - posPrev.x) * 180) / Math.PI;

  // Phase 2: Unfold into airmail pocket & rise subject cutout + PopFlowersCluster
  const isUnfolded = frame >= props.unfoldAtFrame;
  const unfoldSpring = spring({
    frame: Math.max(0, frame - props.unfoldAtFrame),
    fps,
    config: { damping: 12, stiffness: 175, mass: 0.62 },
  });
  const subjectRiseSpring = spring({
    frame: Math.max(0, frame - (props.unfoldAtFrame + 8)),
    fps,
    config: { damping: 12, stiffness: 165, mass: 0.64 },
  });

  const planeFadeOut = interpolate(
    frame,
    [props.unfoldAtFrame - 2, props.unfoldAtFrame + 8],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const planeScale = interpolate(
    frame,
    [0, props.unfoldAtFrame, props.unfoldAtFrame + 8],
    [0.72, 1.12, 1.5],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Build dashed flight contrail points behind airplane
  const trailDots = Array.from({ length: 18 }).map((_, i) => {
    const u = Math.max(0, flightU - (i + 1) * 0.025);
    return sampleZigZagPath(u, width, height);
  });

  const pocketW = Math.round(minDim * (isLandscape ? 0.44 : 0.64));
  const pocketH = Math.round(pocketW * 0.54);
  const photoW = Math.round(pocketW * 0.72);
  const photoH = Math.round(photoW * 1.18);
  const flowerClusterSize = Math.round(minDim * (isLandscape ? 0.66 : 0.78));
  const wordFontSize = Math.round(minDim * (isLandscape ? 0.06 : 0.072));
  const floatY = Math.sin(t * 2.1) * 7;

  const activeWords = props.words.filter(
    (w) => frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
  );

  return (
    <AbsoluteFill>
      {/* Rotating Blue Comic Sunburst + 3D Swirling Torn Paper Scraps */}
      <ProceduralBackground
        bgStyle="comic_sunburst"
        primaryColor={props.sunburstPrimaryColor}
        secondaryColor={props.sunburstSecondaryColor}
        accentColor="rgba(7, 22, 48, 0.28)"
        rayCount={16}
        spinDegPerSec={8}
      />

      <SwirlingPaperScraps
        items={props.scrapTexts}
        count={8}
        paperColor="#FAF4E4"
        inkColor="#1A2233"
        accentColor="#D9383A"
        fontFamily={bodyFont}
        depthBlur
      />

      {/* Dashed Contrail + Airmail Paper Airplane (Phase 1) */}
      {planeFadeOut > 0.01 && (
        <AbsoluteFill style={{ opacity: planeFadeOut, pointerEvents: "none", zIndex: 7 }}>
          <svg
            width={width}
            height={height}
            style={{ position: "absolute", inset: 0 }}
          >
            <polyline
              points={trailDots
                .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(" ")}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={6}
              strokeDasharray="14 14"
              strokeLinecap="round"
              opacity={0.75}
            />
          </svg>

          <div
            style={{
              position: "absolute",
              left: posNow.x,
              top: posNow.y,
              transform: `translate3d(-50%, -50%, 0) rotate(${headingDeg.toFixed(1)}deg) scale(${planeScale.toFixed(3)})`,
              willChange: "transform",
            }}
          >
            <AirmailPaperPlaneSvg size={Math.round(minDim * 0.26)} />
          </div>
        </AbsoluteFill>
      )}

      {/* Phase 2: Unfolded Airmail Pocket + PopFlowersCluster + Emerging Subject StickerCutout */}
      {isUnfolded && (
        <AbsoluteFill
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 6,
          }}
        >
          {/* Blooming Pop-Art Flowers behind the pocket & subject */}
          {props.showFlowers && (
            <div
              style={{
                position: "absolute",
                transform: `translate3d(0, ${(-pocketH * 0.25 + floatY * 0.6).toFixed(1)}px, 0)`,
                zIndex: 2,
              }}
            >
              <PopFlowersCluster
                count={6}
                variant="mixed"
                size={flowerClusterSize}
                startFrame={props.unfoldAtFrame + 4}
                staggerFrames={4}
              />
            </div>
          )}

          {/* Pocket + Rising Subject Assembly */}
          <div
            style={{
              position: "relative",
              width: pocketW,
              height: pocketH + Math.round(photoH * 0.55),
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              transform: `translate3d(0, ${floatY.toFixed(1)}px, 0) scale(${interpolate(unfoldSpring, [0, 1], [0.45, 1]).toFixed(4)})`,
              willChange: "transform",
              zIndex: 4,
            }}
          >
            {/* Back Envelope Flap Interior */}
            <div
              style={{
                position: "absolute",
                bottom: pocketH * 0.78,
                width: pocketW,
                height: pocketH * 0.56,
                backgroundColor: "#E8DCC6",
                clipPath: "polygon(0% 100%, 50% 0%, 100% 100%)",
                border: "3px solid #151821",
                zIndex: 1,
              }}
            />

            {/* Subject StickerCutout rising upward out of the airmail pocket */}
            {photoUrl && (
              <div
                style={{
                  position: "absolute",
                  bottom: Math.round(pocketH * 0.36),
                  transform: `translate3d(0, ${interpolate(subjectRiseSpring, [0, 1], [190, 0]).toFixed(1)}px, 0) scale(${interpolate(subjectRiseSpring, [0, 1], [0.76, 1]).toFixed(4)})`,
                  opacity: interpolate(subjectRiseSpring, [0, 0.3], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                  zIndex: 3,
                  willChange: "transform, opacity",
                }}
              >
                <StickerCutout
                  borderWidth={12}
                  borderColor="#FFFFFF"
                  dropShadow
                  paperCrumpleOverlay={0.2}
                >
                  {isCutout ? (
                    <Img
                      src={photoUrl}
                      style={{
                        width: photoW,
                        height: photoH,
                        objectFit: "contain",
                        display: "block",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: photoW,
                        height: photoH,
                        borderRadius: "46% 46% 32% 32%",
                        overflow: "hidden",
                        border: "4px solid #151821",
                        backgroundColor: "#FAF6EC",
                      }}
                    >
                      <Img
                        src={photoUrl}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          display: "block",
                        }}
                      />
                    </div>
                  )}
                </StickerCutout>
              </div>
            )}

            {/* Front Airmail Folded Pocket with Red-White-Blue Diagonal Trim */}
            <div
              style={{
                position: "relative",
                width: pocketW,
                height: pocketH,
                backgroundColor: "#FAF6EC",
                borderRadius: 16,
                border: "4px solid #151821",
                boxShadow: "0 20px 36px rgba(8, 20, 44, 0.42)",
                overflow: "hidden",
                zIndex: 5,
              }}
            >
              {/* Top & bottom airmail striped bands */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 18,
                  backgroundImage:
                    "repeating-linear-gradient(-45deg, #D9383A 0px, #D9383A 18px, #FAF6EC 18px, #FAF6EC 30px, #255AA8 30px, #255AA8 48px, #FAF6EC 48px, #FAF6EC 60px)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 18,
                  backgroundImage:
                    "repeating-linear-gradient(-45deg, #D9383A 0px, #D9383A 18px, #FAF6EC 18px, #FAF6EC 30px, #255AA8 30px, #255AA8 48px, #FAF6EC 48px, #FAF6EC 60px)",
                }}
              />

              {/* Diagonal pocket fold crease SVG */}
              <svg
                width="100%"
                height="100%"
                viewBox="0 0 400 220"
                preserveAspectRatio="none"
                style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
              >
                <path
                  d="M 0 18 L 200 132 L 400 18"
                  fill="none"
                  stroke="#C9BFA9"
                  strokeWidth={3}
                />
                <path
                  d="M 0 202 L 150 105 M 400 202 L 250 105"
                  fill="none"
                  stroke="#D9CEB8"
                  strokeWidth={2.5}
                />
              </svg>

              {/* Center airmail badge label */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  paddingTop: 26,
                  fontFamily: bodyFont,
                  fontSize: Math.round(minDim * 0.026),
                  fontWeight: 800,
                  letterSpacing: "0.22em",
                  color: "#255AA8",
                }}
              >
                PAR AVION · AIR MAIL
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Optional Crossed-Out Stamp (e.g. TOLAK) + PencilScribbleAction */}
      {resolvedCrossOutText && frame >= Math.max(0, props.crossOutAtFrame - 24) && (
        <div
          style={{
            position: "absolute",
            right: isLandscape ? "6%" : "8%",
            top: isLandscape ? "12%" : "11%",
            zIndex: 11,
          }}
        >
          <div style={{ position: "relative", display: "inline-block" }}>
            <RubberStampText
              text={resolvedCrossOutText}
              localFrame={Math.max(0, frame - Math.max(0, props.crossOutAtFrame - 24))}
              fps={fps}
              fontFamily={headingFont}
              fontSize={Math.round(minDim * 0.058)}
              stampColor="#D9383A"
              tiltDeg={7}
            />
            <PencilScribbleAction
              startFrame={props.crossOutAtFrame}
              durationFrames={22}
              mode="cross_out"
              width={Math.round(minDim * 0.34)}
              height={Math.round(minDim * 0.14)}
              strokeColor="#151821"
              strokeWidth={11}
              pencilAssetUrl={pencilUrl}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                zIndex: 14,
              }}
            />
          </div>
        </div>
      )}

      {/* Kinetic Collage Words */}
      {activeWords.length > 0 && (
        <div
          style={{
            position: "absolute",
            left: "6%",
            right: "6%",
            bottom: isLandscape ? "5%" : "8%",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            zIndex: 10,
          }}
        >
          {activeWords.map((w, idx) => (
            <KineticText
              key={`air-${idx}-${w.text}`}
              word={{
                ...w,
                textStyle:
                  w.textStyle === "solid"
                    ? idx % 2 === 0
                      ? "sticker_outline"
                      : "ransom_tape"
                    : w.textStyle,
              }}
              font={context.theme.fontHeading}
              fontSize={wordFontSize}
              textColor="#FFFFFF"
              accentColor={context.theme.accentColor}
            />
          ))}
        </div>
      )}
    </AbsoluteFill>
  );
};
