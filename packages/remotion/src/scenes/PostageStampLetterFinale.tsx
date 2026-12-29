import React, { useId } from "react";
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
  PostmarkStamp,
} from "../effects/DoodleProps";
import { KineticText, useCuratedFont } from "../effects/KineticText";
import { EASING_EXPO_OUT } from "../effects/physics";
import { ProceduralBackground } from "../effects/ProceduralBackground";
import { StickerCutout } from "../effects/StickerCutout";
import type { ScenePostageStampLetterFinale } from "../schema";
import {
  RansomTapeText,
  RubberStampText,
} from "../typography/CollageTextStyles";
import { resolvePhotoOrCutout, type SceneRenderContext } from "../utils/slots";

export interface PostageStampLetterFinaleProps {
  props: ScenePostageStampLetterFinale["props"];
  context: SceneRenderContext;
}

/** Perforated postage stamp frame (`stamp_scallop`) with SVG circle teeth cutout mask */
const ScallopedPostageStamp: React.FC<{
  widthPx: number;
  heightPx: number;
  photoUrl?: string;
  caption: string;
  fontFamily: string;
}> = ({ widthPx, heightPx, photoUrl, caption, fontFamily }) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const maskId = `stamp-scallop-mask-${uid}`;

  const holeStep = 28;
  const holeR = 9;
  const cols = Math.max(6, Math.round(widthPx / holeStep));
  const rows = Math.max(8, Math.round(heightPx / holeStep));

  return (
    <div
      style={{
        position: "relative",
        width: widthPx,
        height: heightPx,
        filter: "drop-shadow(0 22px 32px rgba(6, 16, 36, 0.48))",
      }}
    >
      <svg
        width={widthPx}
        height={heightPx}
        viewBox={`0 0 ${widthPx} ${heightPx}`}
        style={{ display: "block" }}
      >
        <defs>
          <mask id={maskId}>
            <rect width={widthPx} height={heightPx} fill="white" />
            {/* Top & bottom scallop perforations */}
            {Array.from({ length: cols + 1 }).map((_, i) => {
              const x = (i / cols) * widthPx;
              return (
                <React.Fragment key={`tb-${i}`}>
                  <circle cx={x} cy={0} r={holeR} fill="black" />
                  <circle cx={x} cy={heightPx} r={holeR} fill="black" />
                </React.Fragment>
              );
            })}
            {/* Left & right scallop perforations */}
            {Array.from({ length: rows + 1 }).map((_, i) => {
              const y = (i / rows) * heightPx;
              return (
                <React.Fragment key={`lr-${i}`}>
                  <circle cx={0} cy={y} r={holeR} fill="black" />
                  <circle cx={widthPx} cy={y} r={holeR} fill="black" />
                </React.Fragment>
              );
            })}
          </mask>
        </defs>

        <g mask={`url(#${maskId})`}>
          {/* Warm cream postage paper body */}
          <rect width={widthPx} height={heightPx} fill="#FAF5E8" />
          {/* Inner vintage hairline frame */}
          <rect
            x={22}
            y={22}
            width={widthPx - 44}
            height={heightPx - 44}
            fill="none"
            stroke="#255AA8"
            strokeWidth={2.5}
          />
          {/* Photo inset window */}
          <rect
            x={32}
            y={32}
            width={widthPx - 64}
            height={heightPx - 122}
            fill="#1D273B"
          />
          {photoUrl && (
            <image
              href={photoUrl}
              x={32}
              y={32}
              width={widthPx - 64}
              height={heightPx - 122}
              preserveAspectRatio="xMidYMid slice"
            />
          )}
          {/* Bottom postage stamp caption bar */}
          <text
            x={widthPx / 2}
            y={heightPx - 48}
            textAnchor="middle"
            fill="#1B2845"
            fontFamily={fontFamily}
            fontSize={Math.max(18, Math.round(widthPx * 0.068))}
            fontWeight={800}
            letterSpacing="0.14em"
          >
            {caption}
          </text>
        </g>
      </svg>
    </div>
  );
};

export const PostageStampLetterFinale: React.FC<PostageStampLetterFinaleProps> = ({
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

  const { src: mainCutoutUrl, isCutout } = resolvePhotoOrCutout(
    context.slots,
    props.mainPhotoSlot
  );
  const mainPhotoUrl =
    context.slots.photos[props.mainPhotoSlot] ?? mainCutoutUrl;
  const pencilUrl = props.pencilAssetSlot
    ? context.slots.assets[props.pencilAssetSlot]
    : undefined;

  const resolvedStampCaption =
    (props.stampCaptionSlot && context.slots.texts[props.stampCaptionSlot]) ||
    props.stampCaption;
  const resolvedWrongStamp =
    (props.wrongStampSlot && context.slots.texts[props.wrongStampSlot]) ||
    props.wrongStampText;
  const resolvedRightStamp =
    (props.rightStampSlot && context.slots.texts[props.rightStampSlot]) ||
    props.rightStampText;

  // Determine which sub-mode is currently active
  const showLetter =
    props.mode === "airmail_letter" ||
    (props.mode === "combined" && frame >= props.switchToLetterAtFrame);
  const showPostage =
    props.mode === "postage_stamp" ||
    (props.mode === "combined" && frame < props.switchToLetterAtFrame + 14);

  // =========================================================================
  // SUB-MODE A: POSTAGE STAMP ON BLUEPRINT GRID -> SLIDES INTO ENVELOPE SLOT
  // =========================================================================
  const stampEnter = spring({
    frame,
    fps,
    config: { damping: 13, stiffness: 170, mass: 0.62 },
  });
  const envelopeSlideStart =
    props.mode === "combined"
      ? Math.max(36, props.switchToLetterAtFrame - 24)
      : Math.max(36, context.sceneDurationInFrames - 28);
  const slideIntoEnvelope = interpolate(
    frame,
    [envelopeSlideStart, envelopeSlideStart + 22],
    [0, 1],
    {
      easing: EASING_EXPO_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
  const stampW = Math.round(minDim * (isLandscape ? 0.4 : 0.56));
  const stampH = Math.round(stampW * 1.22);

  // =========================================================================
  // SUB-MODE B: AIRMAIL LETTER FINALE + PEEKING CUTOUT + MINI POLAROIDS + SALAH->BENAR
  // =========================================================================
  const letterStart = props.mode === "combined" ? props.switchToLetterAtFrame : 0;
  const letterLocalFrame = Math.max(0, frame - letterStart);
  const letterEnter = spring({
    frame: letterLocalFrame,
    fps,
    config: { damping: 13, stiffness: 175, mass: 0.62 },
  });
  const peekEnter = spring({
    frame: Math.max(0, letterLocalFrame - 10),
    fps,
    config: { damping: 12, stiffness: 175, mass: 0.58 },
  });

  // Resolve 4–6 floating mini Polaroids & stamps around the letter
  const polaroidUrls: string[] = [];
  for (const sid of props.polaroidPhotoSlots) {
    const u = context.slots.photos[sid];
    if (u) polaroidUrls.push(u);
  }
  while (polaroidUrls.length < 4 && mainPhotoUrl) {
    polaroidUrls.push(mainPhotoUrl);
  }

  const letterW = Math.round(isLandscape ? width * 0.52 : minDim * 0.78);
  const letterH = Math.round(isLandscape ? height * 0.62 : height * 0.46);
  const peekSize = Math.round(minDim * (isLandscape ? 0.24 : 0.34));
  const wordFontSize = Math.round(minDim * (isLandscape ? 0.048 : 0.062));

  // Stamp flip choreography: SALAH appears early on letter -> Pencil crosses it out at stampFlipAtFrame -> Green BENAR slams 16 frames later!
  const effectiveStampFlipFrame =
    props.mode === "airmail_letter"
      ? Math.min(props.stampFlipAtFrame, Math.max(40, context.sceneDurationInFrames - 48))
      : props.stampFlipAtFrame;
  const wrongStampStart = Math.max(letterStart + 14, effectiveStampFlipFrame - 34);
  const rightStampStart = effectiveStampFlipFrame + 16;

  // Impact shake when green BENAR slams
  const benarDt = frame - (rightStampStart + 5);
  const benarShake =
    benarDt >= 0 && benarDt <= 6 ? Math.exp(-benarDt / 1.8) : 0;
  const benarShakeX = benarShake * Math.sin(benarDt * 3.5) * 8;
  const benarShakeY = benarShake * Math.cos(benarDt * 3.9) * 6;

  const activeWords = props.words.filter(
    (w) => frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
  );

  // Floating mini polaroid anchor coordinates (left & right wings)
  const miniPositions = isLandscape
    ? [
        { left: "4%", top: "14%", rot: -10, isStamp: false },
        { left: "6%", top: "60%", rot: 8, isStamp: true },
        { right: "4%", top: "16%", rot: 11, isStamp: true },
        { right: "6%", top: "62%", rot: -9, isStamp: false },
        { left: "14%", top: "38%", rot: -6, isStamp: false },
        { right: "14%", top: "38%", rot: 7, isStamp: false },
      ]
    : [
        { left: "3%", top: "10%", rot: -12, isStamp: false },
        { right: "3%", top: "11%", rot: 10, isStamp: true },
        { left: "2%", top: "76%", rot: 9, isStamp: true },
        { right: "3%", top: "77%", rot: -10, isStamp: false },
        { left: "4%", top: "44%", rot: -7, isStamp: false },
        { right: "4%", top: "45%", rot: 8, isStamp: false },
      ];

  return (
    <AbsoluteFill>
      {/* ================================================================= */}
      {/* SUB-MODE A: POSTAGE STAMP                                         */}
      {/* ================================================================= */}
      {showPostage && (
        <AbsoluteFill
          style={{
            opacity:
              props.mode === "combined" && frame >= props.switchToLetterAtFrame
                ? interpolate(
                    frame,
                    [props.switchToLetterAtFrame, props.switchToLetterAtFrame + 12],
                    [1, 0],
                    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                  )
                : 1,
            zIndex: 2,
          }}
        >
          <ProceduralBackground
            bgStyle="blueprint_grid"
            primaryColor={props.gridBgColor}
            secondaryColor="rgba(220, 238, 255, 0.22)"
            accentColor="rgba(220, 238, 255, 0.42)"
            grainOpacity={0.32}
          />

          <AbsoluteFill
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* Scalloped Postage Stamp sliding down into envelope slot */}
            <div
              style={{
                position: "relative",
                transform: `translate3d(0, ${(interpolate(stampEnter, [0, 1], [-180, 0]) + slideIntoEnvelope * height * 0.44).toFixed(1)}px, 0) scale(${interpolate(stampEnter, [0, 1], [0.76, 1]).toFixed(4)}) rotate(${interpolate(slideIntoEnvelope, [0, 1], [-3, 0]).toFixed(2)}deg)`,
                willChange: "transform",
                zIndex: 4,
              }}
            >
              <ScallopedPostageStamp
                widthPx={stampW}
                heightPx={stampH}
                photoUrl={mainPhotoUrl}
                caption={resolvedStampCaption}
                fontFamily={bodyFont}
              />

              {/* Red Ransom Tape across top-left corner */}
              <div
                style={{
                  position: "absolute",
                  top: -22,
                  left: -26,
                  zIndex: 6,
                }}
              >
                <RansomTapeText
                  text={props.tapeLabelText}
                  localFrame={Math.max(0, frame - 14)}
                  fps={fps}
                  fontFamily={bodyFont}
                  fontSize={Math.round(minDim * 0.028)}
                  tapeColor="#D9383A"
                  textColor="#FFFFFF"
                  tiltDeg={-12}
                />
              </div>

              {/* Circular Postmark Stamp slamming onto bottom-right corner */}
              <div
                style={{
                  position: "absolute",
                  right: -Math.round(stampW * 0.36),
                  bottom: Math.round(stampH * 0.08),
                  zIndex: 7,
                }}
              >
                <PostmarkStamp
                  topText={props.postmarkTopText}
                  centerText={props.postmarkDateText}
                  bottomText="EXPRESS AIR"
                  inkColor="#1E52A8"
                  size={Math.round(minDim * 0.22)}
                  startFrame={24}
                  tiltDeg={-14}
                  fontFamily={bodyFont}
                />
              </div>
            </div>

            {/* Rising Airmail Envelope Slot at bottom to swallow the stamp */}
            {slideIntoEnvelope > 0.01 && (
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  bottom: 0,
                  width: Math.round(stampW * 1.38),
                  height: Math.round(height * 0.28),
                  transform: `translate3d(-50%, ${((1 - slideIntoEnvelope) * height * 0.32).toFixed(1)}px, 0)`,
                  backgroundColor: "#FAF5E8",
                  borderTopLeftRadius: 16,
                  borderTopRightRadius: 16,
                  border: "4px solid #151821",
                  borderBottom: "none",
                  backgroundImage:
                    "repeating-linear-gradient(-45deg, #D9383A 0px, #D9383A 20px, #FAF5E8 20px, #FAF5E8 32px, #255AA8 32px, #255AA8 52px, #FAF5E8 52px, #FAF5E8 64px)",
                  backgroundSize: "100% 18px",
                  backgroundRepeat: "no-repeat",
                  boxShadow: "0 -14px 36px rgba(6, 16, 36, 0.45)",
                  zIndex: 8,
                }}
              />
            )}
          </AbsoluteFill>
        </AbsoluteFill>
      )}

      {/* ================================================================= */}
      {/* SUB-MODE B: AIRMAIL LETTER FINALE                                 */}
      {/* ================================================================= */}
      {showLetter && (
        <AbsoluteFill
          style={{
            opacity:
              props.mode === "combined"
                ? interpolate(
                    frame,
                    [props.switchToLetterAtFrame, props.switchToLetterAtFrame + 10],
                    [0, 1],
                    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                  )
                : 1,
            transform: `translate3d(${benarShakeX.toFixed(1)}px, ${benarShakeY.toFixed(1)}px, 0)`,
            zIndex: 4,
          }}
        >
          <ProceduralBackground
            bgStyle="comic_sunburst"
            primaryColor={props.letterSunburstPrimary}
            secondaryColor={props.letterSunburstSecondary}
            accentColor="rgba(120, 62, 0, 0.22)"
            rayCount={18}
            spinDegPerSec={7}
          />

          {/* 4–6 Floating Mini Polaroids & Mini Stamps on Left/Right Wings */}
          <AbsoluteFill style={{ pointerEvents: "none", zIndex: 4 }}>
            {polaroidUrls.slice(0, 6).map((url, idx) => {
              const cfg = miniPositions[idx % miniPositions.length];
              const pop = spring({
                frame: Math.max(0, letterLocalFrame - (6 + idx * 4)),
                fps,
                config: { damping: 12, stiffness: 175, mass: 0.56 },
              });
              const bobY = Math.sin(t * 2.1 + idx * 1.4) * 9;
              const miniW = Math.round(minDim * (isLandscape ? 0.14 : 0.19));
              const miniH = Math.round(miniW * 1.2);
              return (
                <div
                  key={`mini-${idx}`}
                  style={{
                    position: "absolute",
                    left: cfg.left,
                    right: cfg.right,
                    top: cfg.top,
                    width: miniW,
                    height: miniH,
                    padding: cfg.isStamp ? 10 : "10px 10px 26px 10px",
                    backgroundColor: "#FFFDF7",
                    border: cfg.isStamp
                      ? "3px dashed #255AA8"
                      : "3px solid #151821",
                    borderRadius: cfg.isStamp ? 4 : 6,
                    boxShadow: "0 14px 24px rgba(24, 16, 4, 0.3)",
                    transform: `translate3d(0, ${bobY.toFixed(1)}px, 0) scale(${interpolate(pop, [0, 1], [0.15, 1]).toFixed(3)}) rotate(${cfg.rot}deg)`,
                    opacity: interpolate(pop, [0, 0.35], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    }),
                    willChange: "transform, opacity",
                  }}
                >
                  <Img
                    src={url}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                </div>
              );
            })}
          </AbsoluteFill>

          {/* Central Airmail Letter + Peeking Subject Cutout + SALAH -> BENAR Finale */}
          <AbsoluteFill
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 6,
            }}
          >
            <div
              style={{
                position: "relative",
                width: letterW,
                marginTop: Math.round(peekSize * 0.34),
                transform: `translate3d(0, ${interpolate(letterEnter, [0, 1], [160, 0]).toFixed(1)}px, 0) scale(${interpolate(letterEnter, [0, 1], [0.84, 1]).toFixed(4)})`,
                willChange: "transform",
              }}
            >
              {/* Subject StickerCutout peeking over the top edge of the airmail letter */}
              {mainCutoutUrl && (
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: -Math.round(peekSize * 0.68),
                    transform: `translate3d(-50%, ${interpolate(peekEnter, [0, 1], [90, 0]).toFixed(1)}px, 0) scale(${interpolate(peekEnter, [0, 1], [0.65, 1]).toFixed(4)})`,
                    zIndex: 3,
                    willChange: "transform",
                  }}
                >
                  <StickerCutout
                    borderWidth={11}
                    borderColor="#FFFFFF"
                    dropShadow
                  >
                    {isCutout ? (
                      <Img
                        src={mainCutoutUrl}
                        style={{
                          width: peekSize,
                          height: peekSize,
                          objectFit: "contain",
                          display: "block",
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: peekSize,
                          height: peekSize,
                          borderRadius: "50%",
                          overflow: "hidden",
                          border: "4px solid #151821",
                          backgroundColor: "#FAF5E8",
                        }}
                      >
                        <Img
                          src={mainCutoutUrl}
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

              {/* Airmail Red-White-Blue Striped Outer Stationery Border */}
              <div
                style={{
                  position: "relative",
                  width: letterW,
                  minHeight: letterH,
                  padding: 18,
                  borderRadius: 18,
                  backgroundImage:
                    "repeating-linear-gradient(-45deg, #D9383A 0px, #D9383A 22px, #FAF6EC 22px, #FAF6EC 34px, #255AA8 34px, #255AA8 56px, #FAF6EC 56px, #FAF6EC 68px)",
                  border: "4px solid #151821",
                  boxShadow: "0 24px 44px rgba(32, 20, 4, 0.36)",
                  zIndex: 5,
                }}
              >
                {/* Inner Lined Cream Stationery Sheet */}
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    minHeight: letterH - 36,
                    borderRadius: 10,
                    backgroundColor: "#FFFDF7",
                    backgroundImage:
                      "repeating-linear-gradient(to bottom, transparent 0px, transparent 42px, rgba(58, 102, 168, 0.18) 42px, rgba(58, 102, 168, 0.18) 44px)",
                    padding: `${Math.round(letterH * 0.08)}px ${Math.round(letterW * 0.06)}px`,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 18,
                  }}
                >
                  {/* Top Airmail Header Strip */}
                  <div
                    style={{
                      width: "100%",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottom: "2px solid rgba(37, 90, 168, 0.28)",
                      paddingBottom: 8,
                      fontFamily: bodyFont,
                      fontSize: Math.round(minDim * 0.022),
                      fontWeight: 700,
                      letterSpacing: "0.14em",
                      color: "#255AA8",
                    }}
                  >
                    <span>AIR MAIL // PAR AVION</span>
                    <span>{props.postmarkDateText}</span>
                  </div>

                  {/* Mixed Collage Lyrics inside the Letter */}
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 14,
                      flex: 1,
                    }}
                  >
                    {activeWords.map((w, idx) => {
                      const autoStyle =
                        idx % 3 === 0
                          ? "sticker_outline"
                          : idx % 3 === 1
                            ? "ransom_tape"
                            : "editorial_shadow";
                      return (
                        <KineticText
                          key={`let-${idx}-${w.text}`}
                          word={{
                            ...w,
                            textStyle:
                              w.textStyle === "solid" ? autoStyle : w.textStyle,
                          }}
                          font={
                            idx % 3 === 2
                              ? context.theme.fontBody
                              : context.theme.fontHeading
                          }
                          fontSize={wordFontSize}
                          textColor="#161412"
                          accentColor={context.theme.accentColor}
                          style={idx % 3 === 2 ? { fontStyle: "italic" } : undefined}
                        />
                      );
                    })}
                  </div>

                  {/* Finale Stamps Row: Red SALAH crossed out by Pencil -> Green BENAR slams in! */}
                  <div
                    style={{
                      position: "relative",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 28,
                      minHeight: Math.round(minDim * 0.13),
                      width: "100%",
                    }}
                  >
                    {frame >= wrongStampStart && (
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <RubberStampText
                          text={resolvedWrongStamp}
                          localFrame={frame - wrongStampStart}
                          fps={fps}
                          fontFamily={headingFont}
                          fontSize={Math.round(minDim * 0.056)}
                          stampColor="#D9383A"
                          tiltDeg={-7}
                        />
                        <PencilScribbleAction
                          startFrame={effectiveStampFlipFrame}
                          durationFrames={18}
                          mode="cross_out"
                          width={Math.round(minDim * 0.3)}
                          height={Math.round(minDim * 0.12)}
                          strokeColor="#151821"
                          strokeWidth={11}
                          pencilAssetUrl={pencilUrl}
                          style={{
                            position: "absolute",
                            left: "50%",
                            top: "50%",
                            transform: "translate(-50%, -50%)",
                            zIndex: 12,
                          }}
                        />
                      </div>
                    )}

                    {frame >= rightStampStart && (
                      <div style={{ position: "relative", zIndex: 14 }}>
                        <RubberStampText
                          text={resolvedRightStamp}
                          localFrame={frame - rightStampStart}
                          fps={fps}
                          fontFamily={headingFont}
                          fontSize={Math.round(minDim * 0.062)}
                          stampColor="#16A34A"
                          tiltDeg={6}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </AbsoluteFill>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
