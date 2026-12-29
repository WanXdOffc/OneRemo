import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { KineticText, useCuratedFont } from "../effects/KineticText";
import { ProceduralBackground } from "../effects/ProceduralBackground";
import { StickerCutout } from "../effects/StickerCutout";
import type { SceneDuotoneVinylCutout } from "../schema";
import { RansomTapeText } from "../typography/CollageTextStyles";
import { resolvePhotoOrCutout, type SceneRenderContext } from "../utils/slots";

export interface DuotoneVinylCutoutProps {
  props: SceneDuotoneVinylCutout["props"];
  context: SceneRenderContext;
}

const SpinningVinylSvg: React.FC<{
  size: number;
  labelColor: string;
  rotationDeg: number;
}> = ({ size, labelColor, rotationDeg }) => {
  const half = size / 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        transform: `rotate(${rotationDeg.toFixed(2)}deg)`,
        filter: "drop-shadow(0 18px 28px rgba(20, 14, 18, 0.32))",
        willChange: "transform",
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Crisp white outer sticker ring around vinyl */}
        <circle cx={half} cy={half} r={half - 3} fill="#FFFFFF" />
        {/* Main dark vinyl body */}
        <circle
          cx={half}
          cy={half}
          r={half - 11}
          fill="#15161B"
          stroke="#0A0B0E"
          strokeWidth={3}
        />
        {/* Fine concentric LP grooves */}
        {[0.82, 0.74, 0.66, 0.58, 0.5].map((ratio) => (
          <circle
            key={ratio}
            cx={half}
            cy={half}
            r={(half - 12) * ratio}
            fill="none"
            stroke="rgba(255, 255, 255, 0.14)"
            strokeWidth={1.6}
          />
        ))}
        {/* Specular highlight wedges */}
        <path
          d={`M ${half} ${half} L ${half + half * 0.42} ${12} A ${half - 12} ${half - 12} 0 0 1 ${size - 14} ${half - half * 0.35} Z`}
          fill="rgba(255, 255, 255, 0.12)"
        />
        <path
          d={`M ${half} ${half} L ${half - half * 0.42} ${size - 12} A ${half - 12} ${half - 12} 0 0 1 ${14} ${half + half * 0.35} Z`}
          fill="rgba(255, 255, 255, 0.1)"
        />
        {/* Vibrant center vinyl label */}
        <circle
          cx={half}
          cy={half}
          r={half * 0.32}
          fill={labelColor}
          stroke="#FFFFFF"
          strokeWidth={4}
        />
        <circle
          cx={half}
          cy={half}
          r={half * 0.24}
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth={2}
          strokeDasharray="5 4"
        />
        {/* Center spindle hole */}
        <circle
          cx={half}
          cy={half}
          r={Math.max(8, half * 0.065)}
          fill="#FFFDF8"
          stroke="#15161B"
          strokeWidth={2.5}
        />
      </svg>
    </div>
  );
};

export const DuotoneVinylCutout: React.FC<DuotoneVinylCutoutProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const headingFont = useCuratedFont(context.theme.fontHeading);

  const minDim = Math.min(width, height);
  const isLandscape = width > height;
  const t = frame / Math.max(1, fps);

  const { src: photoUrl, isCutout } = resolvePhotoOrCutout(
    context.slots,
    props.photoSlot
  );
  const resolvedClosingTape =
    (props.closingTapeSlot && context.slots.texts[props.closingTapeSlot]) ||
    props.closingTapeText;

  // Vinyl spin angle (deg/s = rpm * 6)
  const spinDeg = t * props.spinRpm * 6;

  // Smooth springs for vinyl & cutout entrance
  const vinylEnter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 165, mass: 0.65 },
  });
  const subjectEnter = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 12, stiffness: 180, mass: 0.58 },
  });

  // Slow continuous parallax drift for the duotone silhouette echo behind the cutout!
  const echoOffsetX = -22 + Math.sin(t * 1.9) * 12;
  const echoOffsetY = 16 + Math.cos(t * 1.5) * 9;
  const subjectBobY = Math.sin(t * 2.2) * 8;
  const subjectTilt = Math.sin(t * 1.4) * 2.4;

  const bigVinylSize = Math.round(minDim * (isLandscape ? 0.68 : 0.78));
  const miniVinylSize = Math.round(minDim * (isLandscape ? 0.28 : 0.3));
  const photoW = Math.round(minDim * (isLandscape ? 0.36 : 0.52));
  const photoH = Math.round(photoW * 1.24);
  const wordFontSize = Math.round(minDim * (isLandscape ? 0.064 : 0.076));

  // Split active words: first half top, second half bottom
  const activeWords = props.words
    .map((w, idx) => ({ w, idx }))
    .filter(
      ({ w }) =>
        frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
    );
  const topWords = activeWords.filter(({ idx }) => idx % 2 === 0);
  const bottomWords = activeWords.filter(({ idx }) => idx % 2 === 1);

  return (
    <AbsoluteFill>
      <ProceduralBackground
        bgStyle="halftone_radial"
        primaryColor={props.bgPrimaryColor}
        secondaryColor={props.halftoneDotColor}
        accentColor="#FFFFFF"
      />

      {/* Main Layout */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: `${Math.round(height * 0.07)}px ${Math.round(width * 0.06)}px`,
        }}
      >
        {/* Top Sticker Outline Words */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            minHeight: Math.round(height * 0.13),
            zIndex: 8,
          }}
        >
          {topWords.map(({ w, idx }) => (
            <KineticText
              key={`vtop-${idx}-${w.text}`}
              word={{
                ...w,
                textStyle:
                  w.textStyle === "solid" ? "sticker_outline" : w.textStyle,
              }}
              font={context.theme.fontHeading}
              fontSize={wordFontSize}
              textColor="#141210"
              accentColor={props.vinylAccentColor}
            />
          ))}
        </div>

        {/* Center Stage: Big Vinyl + Mini Vinyls + Duotone-Echo StickerCutout */}
        <div
          style={{
            position: "relative",
            width: bigVinylSize,
            height: bigVinylSize,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 5,
          }}
        >
          {/* Mini Vinyl #1 (top-left) */}
          {props.miniVinylCount >= 1 && (
            <div
              style={{
                position: "absolute",
                left: isLandscape ? -miniVinylSize * 0.65 : -miniVinylSize * 0.28,
                top: isLandscape ? "8%" : "-6%",
                transform: `translate3d(0, ${(Math.sin(t * 2.0) * 10).toFixed(1)}px, 0) scale(${interpolate(vinylEnter, [0, 1], [0.2, 1]).toFixed(3)})`,
                zIndex: 2,
              }}
            >
              <SpinningVinylSvg
                size={miniVinylSize}
                labelColor={props.duotoneEchoColor}
                rotationDeg={-spinDeg * 1.25}
              />
            </div>
          )}

          {/* Mini Vinyl #2 (bottom-right) */}
          {props.miniVinylCount >= 2 && (
            <div
              style={{
                position: "absolute",
                right: isLandscape ? -miniVinylSize * 0.65 : -miniVinylSize * 0.25,
                bottom: isLandscape ? "8%" : "-4%",
                transform: `translate3d(0, ${(Math.cos(t * 1.8) * 10).toFixed(1)}px, 0) scale(${interpolate(vinylEnter, [0, 1], [0.2, 1]).toFixed(3)})`,
                zIndex: 2,
              }}
            >
              <SpinningVinylSvg
                size={Math.round(miniVinylSize * 0.88)}
                labelColor={props.halftoneDotColor}
                rotationDeg={spinDeg * 1.4}
              />
            </div>
          )}

          {/* Primary Large Spinning Vinyl Disc */}
          <div
            style={{
              position: "absolute",
              transform: `scale(${interpolate(vinylEnter, [0, 1], [0.55, 1]).toFixed(4)})`,
              zIndex: 3,
            }}
          >
            <SpinningVinylSvg
              size={bigVinylSize}
              labelColor={props.vinylAccentColor}
              rotationDeg={spinDeg}
            />
          </div>

          {/* Foreground Subject Cutout with Animated Parallax Duotone Silhouette Echo */}
          {photoUrl && (
            <div
              style={{
                position: "relative",
                zIndex: 6,
                transform: `translate3d(0, ${(interpolate(subjectEnter, [0, 1], [120, 0]) + subjectBobY).toFixed(1)}px, 0) scale(${interpolate(subjectEnter, [0, 1], [0.68, 1]).toFixed(4)}) rotate(${subjectTilt.toFixed(2)}deg)`,
                opacity: interpolate(subjectEnter, [0, 0.35], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
                willChange: "transform, opacity",
              }}
            >
              <StickerCutout
                borderWidth={12}
                borderColor="#FFFFFF"
                dropShadow
                duotoneEcho={{
                  color: props.duotoneEchoColor,
                  offsetX: echoOffsetX,
                  offsetY: echoOffsetY,
                  opacity: 0.94,
                }}
                paperCrumpleOverlay={0.18}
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
                      borderRadius: "48% 48% 40% 40% / 44% 44% 38% 38%",
                      overflow: "hidden",
                      border: "4px solid #141210",
                      backgroundColor: "#FFFDF8",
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
        </div>

        {/* Bottom Sticker Words + Closing Highlight Ransom Tape */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            minHeight: Math.round(height * 0.16),
            zIndex: 9,
          }}
        >
          {bottomWords.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
              }}
            >
              {bottomWords.map(({ w, idx }) => (
                <KineticText
                  key={`vbot-${idx}-${w.text}`}
                  word={{
                    ...w,
                    textStyle:
                      w.textStyle === "solid" ? "sticker_outline" : w.textStyle,
                  }}
                  font={context.theme.fontHeading}
                  fontSize={wordFontSize}
                  textColor="#141210"
                  accentColor={props.duotoneEchoColor}
                />
              ))}
            </div>
          )}

          {resolvedClosingTape && frame >= Math.max(18, Math.round(context.sceneDurationInFrames * 0.45)) && (
            <RansomTapeText
              text={resolvedClosingTape}
              localFrame={
                frame - Math.max(18, Math.round(context.sceneDurationInFrames * 0.45))
              }
              fps={fps}
              fontFamily={headingFont}
              fontSize={Math.round(wordFontSize * 0.72)}
              tapeColor={props.vinylAccentColor}
              textColor="#FFFFFF"
              tiltDeg={-2.5}
            />
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
