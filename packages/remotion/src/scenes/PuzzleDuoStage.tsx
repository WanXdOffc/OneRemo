import React, { useId } from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { KineticText } from "../effects/KineticText";
import { ProceduralBackground } from "../effects/ProceduralBackground";
import { StopMotionWrapper } from "../effects/StopMotionWrapper";
import type { ScenePuzzleDuoStage } from "../schema";
import { type SceneRenderContext } from "../utils/slots";

export interface PuzzleDuoStageProps {
  props: ScenePuzzleDuoStage["props"];
  context: SceneRenderContext;
}

/**
 * Precision interlocking 2-piece SVG jigsaw paths in a 300x340 base coordinate space per piece.
 * Piece A occupies x: 0..240 with a protruding male tab reaching x=294 along the right seam.
 * Piece B occupies x: 240..480 (shifted into its own 300x340 box) with the EXACT matching
 * female socket indented along its left seam so the two lock with zero visual gap!
 */
const PIECE_A_PATH =
  "M 24 12 L 228 12 Q 240 12 240 24 L 240 112 " +
  "C 240 128, 256 122, 268 116 " +
  "C 292 104, 308 134, 308 170 " +
  "C 308 206, 292 236, 268 224 " +
  "C 256 218, 240 212, 240 228 " +
  "L 240 316 Q 240 328 228 328 L 24 328 Q 12 328 12 316 L 12 24 Q 12 12 24 12 Z";

// Exact inverse seam shifted left by 180px so Piece B sits cleanly in a 0..320 viewBox
const PIECE_B_PATH =
  "M 72 12 L 296 12 Q 308 12 308 24 L 308 316 Q 308 328 296 328 L 72 328 Q 60 328 60 316 " +
  "L 60 228 " +
  "C 60 212, 76 218, 88 224 " +
  "C 112 236, 128 206, 128 170 " +
  "C 128 134, 112 104, 88 116 " +
  "C 76 122, 60 128, 60 112 " +
  "L 60 24 Q 60 12 72 12 Z";

export const PuzzleDuoStage: React.FC<PuzzleDuoStageProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const photoA = context.slots.photos[props.photoSlotA];
  const photoB = context.slots.photos[props.photoSlotB];

  const minDim = Math.min(width, height);
  const isLandscape = width > height;
  const t = frame / Math.max(1, fps);

  // Phase 1: Slide in from opposite tilted angles and lock tightly at `lockAtFrame`
  const lockSpring = spring({
    frame: Math.max(0, frame - Math.max(0, props.lockAtFrame - 24)),
    fps,
    config: { damping: 12, stiffness: 185, mass: 0.62 },
  });

  // Phase 3: Gentle 3D tilt & slight separation at `separateAtFrame`
  const sepSpring = spring({
    frame: Math.max(0, frame - props.separateAtFrame),
    fps,
    config: { damping: 15, stiffness: 130, mass: 0.7 },
  });

  // Lock impact micro-bounce & comic spark burst right at lockAtFrame
  const lockDt = frame - props.lockAtFrame;
  const lockImpact =
    lockDt >= 0 && lockDt <= 14 ? Math.exp(-lockDt / 3.2) : 0;
  const impactScale = 1 + lockImpact * 0.065;
  const impactShakeY = lockImpact * Math.sin(lockDt * 2.8) * 7;

  // Responsive puzzle scale (combined locked width is 480 logical units, height 340)
  const targetCombinedW = Math.round(
    isLandscape ? width * 0.56 : minDim * 0.84
  );
  const scaleUnit = targetCombinedW / 480;
  const pieceBoxW = Math.round(320 * scaleUnit);
  const pieceBoxH = Math.round(340 * scaleUnit);
  // When locked, Piece A right seam (x=240) meets Piece B left seam (x=60):
  // Relative offset of Piece B's box origin from Piece A's box origin = (240 - 60) * scaleUnit = 180 * scaleUnit
  const lockedDx = 180 * scaleUnit;

  const entryGap = interpolate(lockSpring, [0, 1], [minDim * 0.42, 0]);
  const entryTiltA = interpolate(lockSpring, [0, 1], [-16, 0]);
  const entryTiltB = interpolate(lockSpring, [0, 1], [16, 0]);

  const sepGap = interpolate(sepSpring, [0, 1], [0, minDim * 0.032]);
  const sepRotYA = interpolate(sepSpring, [0, 1], [0, 12]);
  const sepRotYB = interpolate(sepSpring, [0, 1], [0, -12]);
  const sepRotZA = interpolate(sepSpring, [0, 1], [0, -4.5]);
  const sepRotZB = interpolate(sepSpring, [0, 1], [0, 4.5]);

  const idleFloat = Math.sin(t * 2.1) * 7;

  // Split words cleanly into top words (even indices) and bottom words (odd indices)
  const activeWords = props.words
    .map((w, idx) => ({ w, idx }))
    .filter(
      ({ w }) =>
        frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
    );
  const topWords = activeWords.filter(({ idx }) => idx % 2 === 0);
  const bottomWords = activeWords.filter(({ idx }) => idx % 2 === 1);
  const wordFontSize = Math.round(minDim * (isLandscape ? 0.064 : 0.076));

  const clipAId = `jigsaw-clip-a-${uid}`;
  const clipBId = `jigsaw-clip-b-${uid}`;
  const dotsAId = `jigsaw-dots-a-${uid}`;
  const dotsBId = `jigsaw-dots-b-${uid}`;

  return (
    <StopMotionWrapper
      posterizeFps={props.stopMotionFps}
      lineBoilIntensity={0.22}
      tactileWobble={0.16}
    >
      <AbsoluteFill>
        <ProceduralBackground
          bgStyle="blueprint_grid"
          primaryColor={props.gridBgColor}
          secondaryColor="rgba(220, 238, 255, 0.2)"
          accentColor="rgba(220, 238, 255, 0.4)"
          grainOpacity={0.32}
        />

        <AbsoluteFill
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: `${Math.round(height * 0.08)}px ${Math.round(width * 0.06)}px`,
          }}
        >
          {/* Top Kinetic Collage Words */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              minHeight: Math.round(height * 0.14),
              zIndex: 8,
            }}
          >
            {topWords.map(({ w, idx }) => (
              <KineticText
                key={`top-${idx}-${w.text}`}
                word={{
                  ...w,
                  textStyle:
                    w.textStyle === "solid" ? "sticker_outline" : w.textStyle,
                }}
                font={context.theme.fontHeading}
                fontSize={wordFontSize}
                textColor="#FFFFFF"
                accentColor={props.pieceAColor}
              />
            ))}
          </div>

          {/* Center 3D Interlocking Jigsaw Stage */}
          <div
            style={{
              position: "relative",
              width: targetCombinedW,
              height: pieceBoxH,
              perspective: 1200,
              transform: `translate3d(0, ${(idleFloat + impactShakeY).toFixed(1)}px, 0) scale(${impactScale.toFixed(4)})`,
              willChange: "transform",
              zIndex: 5,
            }}
          >
            {/* Comic snap spark burst right when the pieces lock together */}
            {lockImpact > 0.05 && (
              <svg
                width={targetCombinedW}
                height={pieceBoxH}
                viewBox="0 0 480 340"
                style={{
                  position: "absolute",
                  inset: 0,
                  overflow: "visible",
                  pointerEvents: "none",
                  zIndex: 9,
                  opacity: lockImpact,
                }}
              >
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
                  const a = (i / 8) * Math.PI * 2 + 0.2;
                  const r1 = 22 + (1 - lockImpact) * 44;
                  const r2 = r1 + 38;
                  return (
                    <line
                      key={i}
                      x1={240 + Math.cos(a) * r1}
                      y1={170 + Math.sin(a) * r1}
                      x2={240 + Math.cos(a) * r2}
                      y2={170 + Math.sin(a) * r2}
                      stroke="#FFFFFF"
                      strokeWidth={6}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
            )}

            {/* JIGSAW PIECE A (Left + Protruding Male Tab) */}
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: pieceBoxW,
                height: pieceBoxH,
                transform: `translate3d(${(-entryGap - sepGap).toFixed(1)}px, 0, 0) rotateY(${sepRotYA.toFixed(2)}deg) rotateZ(${(entryTiltA + sepRotZA).toFixed(2)}deg)`,
                transformOrigin: "75% 50%",
                filter: "drop-shadow(0 16px 26px rgba(6, 12, 24, 0.45))",
                willChange: "transform",
                zIndex: 4,
              }}
            >
              <svg
                width={pieceBoxW}
                height={pieceBoxH}
                viewBox="0 0 320 340"
                style={{ overflow: "visible", display: "block" }}
              >
                <defs>
                  <clipPath id={clipAId}>
                    <path d={PIECE_A_PATH} />
                  </clipPath>
                  <pattern
                    id={dotsAId}
                    width="12"
                    height="12"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="4" cy="4" r="1.8" fill="#FFFFFF" opacity="0.22" />
                  </pattern>
                </defs>

                {/* White outer sticker backing */}
                <path
                  d={PIECE_A_PATH}
                  fill="#FFFFFF"
                  stroke="#FFFFFF"
                  strokeWidth={18}
                  strokeLinejoin="round"
                />
                {/* Colored puzzle piece base */}
                <path d={PIECE_A_PATH} fill={props.pieceAColor} />

                {/* Clipped photo inside Piece A */}
                <g clipPath={`url(#${clipAId})`}>
                  {photoA && (
                    <image
                      href={photoA}
                      x={12}
                      y={12}
                      width={296}
                      height={316}
                      preserveAspectRatio="xMidYMid slice"
                    />
                  )}
                  <rect width={320} height={340} fill={`url(#${dotsAId})`} />
                </g>

                {/* Crisp colored + ink border stroke */}
                <path
                  d={PIECE_A_PATH}
                  fill="none"
                  stroke={props.pieceAColor}
                  strokeWidth={10}
                  strokeLinejoin="round"
                />
                <path
                  d={PIECE_A_PATH}
                  fill="none"
                  stroke="#121418"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* JIGSAW PIECE B (Right + Exact Interlocking Female Socket) */}
            <div
              style={{
                position: "absolute",
                left: lockedDx,
                top: 0,
                width: pieceBoxW,
                height: pieceBoxH,
                transform: `translate3d(${(entryGap + sepGap).toFixed(1)}px, 0, 0) rotateY(${sepRotYB.toFixed(2)}deg) rotateZ(${(entryTiltB + sepRotZB).toFixed(2)}deg)`,
                transformOrigin: "25% 50%",
                filter: "drop-shadow(0 16px 26px rgba(6, 12, 24, 0.45))",
                willChange: "transform",
                zIndex: 3,
              }}
            >
              <svg
                width={pieceBoxW}
                height={pieceBoxH}
                viewBox="0 0 320 340"
                style={{ overflow: "visible", display: "block" }}
              >
                <defs>
                  <clipPath id={clipBId}>
                    <path d={PIECE_B_PATH} />
                  </clipPath>
                  <pattern
                    id={dotsBId}
                    width="12"
                    height="12"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="4" cy="4" r="1.8" fill="#121418" opacity="0.16" />
                  </pattern>
                </defs>

                {/* White outer sticker backing */}
                <path
                  d={PIECE_B_PATH}
                  fill="#FFFFFF"
                  stroke="#FFFFFF"
                  strokeWidth={18}
                  strokeLinejoin="round"
                />
                <path d={PIECE_B_PATH} fill={props.pieceBColor} />

                {/* Clipped photo inside Piece B */}
                <g clipPath={`url(#${clipBId})`}>
                  {photoB && (
                    <image
                      href={photoB}
                      x={48}
                      y={12}
                      width={260}
                      height={316}
                      preserveAspectRatio="xMidYMid slice"
                    />
                  )}
                  <rect width={320} height={340} fill={`url(#${dotsBId})`} />
                </g>

                <path
                  d={PIECE_B_PATH}
                  fill="none"
                  stroke={props.pieceBColor}
                  strokeWidth={10}
                  strokeLinejoin="round"
                />
                <path
                  d={PIECE_B_PATH}
                  fill="none"
                  stroke="#121418"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Bottom Kinetic Ransom Tape / Sticker Words */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              minHeight: Math.round(height * 0.14),
              zIndex: 8,
            }}
          >
            {bottomWords.map(({ w, idx }) => (
              <KineticText
                key={`bot-${idx}-${w.text}`}
                word={{
                  ...w,
                  textStyle:
                    w.textStyle === "solid" ? "ransom_tape" : w.textStyle,
                }}
                font={context.theme.fontHeading}
                fontSize={wordFontSize}
                textColor="#141210"
                accentColor={props.pieceBColor}
              />
            ))}
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </StopMotionWrapper>
  );
};
