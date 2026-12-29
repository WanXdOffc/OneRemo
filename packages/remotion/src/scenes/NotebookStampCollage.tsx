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
  StarburstBadge,
} from "../effects/DoodleProps";
import { KineticText, useCuratedFont } from "../effects/KineticText";
import { EASING_EXPO_OUT } from "../effects/physics";
import { ProceduralBackground } from "../effects/ProceduralBackground";
import { StickerCutout } from "../effects/StickerCutout";
import { StopMotionWrapper } from "../effects/StopMotionWrapper";
import type { SceneNotebookStampCollage } from "../schema";
import {
  RubberStampText,
  StickerOutlineText,
} from "../typography/CollageTextStyles";
import { resolvePhotoOrCutout, type SceneRenderContext } from "../utils/slots";

export interface NotebookStampCollageProps {
  props: SceneNotebookStampCollage["props"];
  context: SceneRenderContext;
}

export const NotebookStampCollage: React.FC<NotebookStampCollageProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);

  const isLandscape = width > height;
  const minDim = Math.min(width, height);
  const t = frame / Math.max(1, fps);

  const { src: photoUrl, isCutout } = resolvePhotoOrCutout(
    context.slots,
    props.photoSlot
  );
  const hasPhoto = Boolean(photoUrl && photoUrl.trim().length > 0);
  const resolvedStampText =
    (props.stampTextSlot && context.slots.texts[props.stampTextSlot]) ||
    props.stampText;
  const pencilUrl = props.pencilAssetSlot
    ? context.slots.assets[props.pencilAssetSlot]
    : undefined;

  // Subject pop-in spring right after initial rubber stamp slam
  const subjectEnter = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 12, stiffness: 170, mass: 0.62 },
  });
  const subjectScale = interpolate(subjectEnter, [0, 1], [0.42, 1]);
  const subjectY = interpolate(subjectEnter, [0, 1], [110, 0]);
  const subjectOpacity = interpolate(frame, [16, 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const subjectFloatY = Math.sin(t * 2.2) * 8;
  const subjectTilt = Math.sin(t * 1.6) * 2.2 - 1.5;

  // Big floating comic symbol (?)
  const symSpring = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 10, stiffness: 190, mass: 0.52 },
  });
  const symScale = interpolate(symSpring, [0, 1], [0.1, 1]);
  const symWobble = Math.sin(t * 3.1) * 7 + 12;

  // Responsive dimensions across 9:16, 4:5, 1:1, 16:9
  const starburstSize = Math.round(minDim * (isLandscape ? 0.56 : 0.66));
  const photoW = Math.round(minDim * (isLandscape ? 0.36 : 0.46));
  const photoH = Math.round(photoW * 1.18);
  const stampFontSize = Math.round(minDim * (isLandscape ? 0.068 : 0.074));
  const wordFontSize = Math.round(minDim * (isLandscape ? 0.068 : 0.082));

  // Micro screen shake when stamp slams at frame 6
  let stageShakeX = 0;
  let stageShakeY = 0;
  if (frame >= 5 && frame <= 10) {
    const dt = frame - 5;
    const decay = Math.exp(-dt / 1.8);
    stageShakeX = Math.sin(dt * 3.2) * 8 * decay;
    stageShakeY = Math.cos(dt * 3.8) * 6 * decay;
  }

  const activeWords = props.words.filter(
    (w) => frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
  );

  // Smooth notebook page entrance scale
  const bgScale = interpolate(frame, [0, 30], [1.05, 1.0], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <StopMotionWrapper
      posterizeFps={props.stopMotionFps}
      lineBoilIntensity={0.28}
      tactileWobble={0.2}
    >
      <AbsoluteFill
        style={{
          transform: `translate3d(${stageShakeX.toFixed(1)}px, ${stageShakeY.toFixed(1)}px, 0) scale(${bgScale.toFixed(4)})`,
          willChange: "transform",
        }}
      >
        <ProceduralBackground
          bgStyle="notebook_lined"
          primaryColor="#F8F2E4"
          secondaryColor="rgba(82, 124, 184, 0.36)"
          accentColor="rgba(218, 72, 72, 0.56)"
          grainOpacity={0.4}
        />

        {/* Main Responsive Collage Stage */}
        <AbsoluteFill
          style={{
            display: "flex",
            flexDirection: isLandscape && hasPhoto ? "row" : "column",
            alignItems: "center",
            justifyContent: hasPhoto ? "space-between" : "center",
            gap: hasPhoto ? 0 : 48,
            padding: isLandscape
              ? `${Math.round(height * 0.08)}px ${Math.round(width * 0.09)}px`
              : `${Math.round(height * 0.08)}px ${Math.round(width * 0.07)}px`,
          }}
        >
          {/* Top / Left Header: Rubber Stamp Slam + Big Question Symbol */}
          <div
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: isLandscape && hasPhoto ? "flex-start" : "center",
              justifyContent: "center",
              gap: 16,
              zIndex: 10,
              flex: isLandscape && hasPhoto ? "0 0 42%" : "0 0 auto",
            }}
          >
            <RubberStampText
              text={resolvedStampText}
              localFrame={Math.max(0, frame - 2)}
              fps={fps}
              fontFamily={headingFont}
              fontSize={stampFontSize}
              stampColor={props.stampColor}
              tiltDeg={-5}
            />

            {/* Floating oversized comic symbol (?) */}
            {props.symbolText && props.symbolText.trim().length > 0 && (
              <div
                style={{
                  position: "absolute",
                  right: isLandscape ? -18 : -54,
                  top: isLandscape ? -26 : -14,
                  transform: `scale(${symScale.toFixed(4)}) rotate(${symWobble.toFixed(1)}deg)`,
                  zIndex: 6,
                }}
              >
                <StickerOutlineText
                  text={props.symbolText}
                  localFrame={Math.max(0, frame - 10)}
                  fps={fps}
                  fontFamily={headingFont}
                  fontSize={Math.round(minDim * 0.145)}
                  fillColor={props.starburstColor}
                  outlineColor="#FFFFFF"
                  shadowColor="#141210"
                />
              </div>
            )}

            {/* In landscape with photo, place words neatly under the stamp on the left column */}
            {isLandscape && hasPhoto && activeWords.length > 0 && (
              <div
                style={{
                  position: "relative",
                  marginTop: 22,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    position: "relative",
                    zIndex: 10,
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 14,
                    alignItems: "center",
                    justifyContent: "flex-start",
                  }}
                >
                  {activeWords.map((w, idx) => (
                    <KineticText
                      key={`${w.text}-${idx}`}
                      word={{
                        ...w,
                        textStyle: w.textStyle === "solid" ? "sticker_outline" : w.textStyle,
                      }}
                      font={context.theme.fontHeading}
                      fontSize={wordFontSize}
                      textColor="#181512"
                      accentColor={context.theme.accentColor}
                      align="left"
                    />
                  ))}
                </div>
                <PencilScribbleAction
                  startFrame={props.scribbleAtFrame}
                  durationFrames={26}
                  mode="underline_zigzag"
                  width={Math.round(width * 0.34)}
                  height={54}
                  strokeColor={props.stampColor}
                  strokeWidth={8}
                  pencilAssetUrl={pencilUrl}
                  style={{
                    position: "relative",
                    marginTop: 4,
                    zIndex: 2,
                  }}
                />
              </div>
            )}
          </div>

          {/* Center / Right Visual Focal: ONLY render StarburstBadge + Subject when a real photo exists */}
          {hasPhoto && photoUrl && (
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: starburstSize,
                height: starburstSize,
                zIndex: 3,
              }}
            >
              <div style={{ position: "absolute" }}>
                <StarburstBadge
                  size={starburstSize}
                  points={16}
                  innerRatio={0.64}
                  fillColor={props.starburstColor}
                  outerOutlineColor="#FFFFFF"
                  inkOutlineColor="#141210"
                  startFrame={14}
                  spinDegPerSec={12}
                />
              </div>

              <div
                style={{
                  position: "relative",
                  zIndex: 4,
                  opacity: subjectOpacity,
                  transform: `translate3d(0, ${(subjectY + subjectFloatY).toFixed(1)}px, 0) scale(${subjectScale.toFixed(4)}) rotate(${subjectTilt.toFixed(2)}deg)`,
                  willChange: "transform, opacity",
                }}
              >
                <StickerCutout
                  borderWidth={isCutout ? 12 : 11}
                  borderColor="#FFFFFF"
                  dropShadow
                  paperCrumpleOverlay={0.22}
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
                    /* Regular opaque photo automatically cropped into a crisp oval die-cut sticker */
                    <div
                      style={{
                        width: photoW,
                        height: photoH,
                        borderRadius: "48% 48% 44% 44% / 44% 44% 38% 38%",
                        overflow: "hidden",
                        border: "4px solid #151418",
                        backgroundColor: "#EFE6D4",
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
            </div>
          )}

          {/* Bottom Portrait/Square/4:5 (or no-photo centered) Words + Non-Overlapping Pencil Scribble Underline */}
          {(!isLandscape || !hasPhoto) && (
            <div
              style={{
                position: "relative",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                minHeight: Math.round(height * 0.18),
                width: "100%",
                zIndex: 8,
              }}
            >
              <div
                style={{
                  position: "relative",
                  zIndex: 10,
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 16,
                }}
              >
                {activeWords.map((w, idx) => (
                  <KineticText
                    key={`${w.text}-${idx}`}
                    word={{
                      ...w,
                      textStyle:
                        w.textStyle === "solid" ? "sticker_outline" : w.textStyle,
                    }}
                    font={context.theme.fontHeading}
                    fontSize={wordFontSize}
                    textColor="#181512"
                    accentColor={context.theme.accentColor}
                  />
                ))}
              </div>

              <PencilScribbleAction
                startFrame={props.scribbleAtFrame}
                durationFrames={26}
                mode="underline_zigzag"
                width={Math.round(width * 0.62)}
                height={56}
                strokeColor={props.stampColor}
                strokeWidth={8}
                pencilAssetUrl={pencilUrl}
                style={{
                  position: "relative",
                  marginTop: 4,
                  zIndex: 2,
                }}
              />
            </div>
          )}

          {/* Small notebook margin date note */}
          <div
            style={{
              position: "absolute",
              bottom: 24,
              right: 36,
              fontFamily: bodyFont,
              fontSize: Math.round(minDim * 0.022),
              color: "rgba(36, 30, 22, 0.55)",
              letterSpacing: "0.1em",
              pointerEvents: "none",
            }}
          >
            PAGE · 01 // COLLAGE NOTE
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </StopMotionWrapper>
  );
};
