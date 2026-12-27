import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { AudioWaveform, useCuratedFont } from "../effects/KineticText";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { FlightCueDirection, SceneRibbonPathTypography } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface RibbonPathTypographyProps {
  props: SceneRibbonPathTypography["props"];
  context: SceneRenderContext;
}

interface Point2D {
  x: number;
  y: number;
}

function cubicBezier(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  t: number
): { x: number; y: number; angleDeg: number } {
  const u = 1 - t;
  const x =
    u * u * u * p0.x +
    3 * u * u * t * p1.x +
    3 * u * t * t * p2.x +
    t * t * t * p3.x;
  const y =
    u * u * u * p0.y +
    3 * u * u * t * p1.y +
    3 * u * t * t * p2.y +
    t * t * t * p3.y;

  const dx =
    3 * u * u * (p1.x - p0.x) +
    6 * u * t * (p2.x - p1.x) +
    3 * t * t * (p3.x - p2.x);
  const dy =
    3 * u * u * (p1.y - p0.y) +
    6 * u * t * (p2.y - p1.y) +
    3 * t * t * (p3.y - p2.y);

  // Exact tangent angle in degrees so the plane nose (+X axis) steers along the curve
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angleDeg };
}

function getFlightPoints(
  direction: FlightCueDirection,
  width: number,
  height: number
): [Point2D, Point2D, Point2D, Point2D] {
  switch (direction) {
    case "left_to_right":
      return [
        { x: -140, y: height * 0.64 },
        { x: width * 0.32, y: height * 0.56 },
        { x: width * 0.68, y: height * 0.36 },
        { x: width + 160, y: height * 0.22 },
      ];
    case "right_to_left":
      return [
        { x: width + 160, y: height * 0.34 },
        { x: width * 0.68, y: height * 0.58 },
        { x: width * 0.28, y: height * 0.36 },
        { x: -140, y: height * 0.62 },
      ];
    case "bottom_to_top_right":
      return [
        { x: width * 0.16, y: height * 0.88 },
        { x: width * 0.44, y: height * 0.64 },
        { x: width * 0.7, y: height * 0.42 },
        { x: width + 150, y: height * 0.14 },
      ];
  }
}

/** Builds a smooth SVG path tracing the Bezier segment right behind the paper plane */
function buildBezierTrailPath(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  tStart: number,
  tEnd: number,
  steps: number = 32
): string {
  if (tEnd <= tStart + 0.001) return "";
  const commands: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = tStart + (tEnd - tStart) * (i / steps);
    const pt = cubicBezier(p0, p1, p2, p3, t);
    commands.push(
      `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
    );
  }
  return commands.join(" ");
}

export const RibbonPathTypography: React.FC<RibbonPathTypographyProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const { theme, slots, backgroundColor, foregroundColor } = context;

  const headingFont = useCuratedFont(theme.fontHeading);

  // Continuous 60fps time for silky non-stepping sine wave ribbons
  const t = frame / Math.max(1, fps);
  const gradientColors =
    theme.ribbonGradient && theme.ribbonGradient.length >= 2
      ? theme.ribbonGradient
      : ["#F06292", "#AB47BC", "#7E57C2", "#64B5F6"];

  const pathAssetSrc = props.pathAssetSlot
    ? slots.assets[props.pathAssetSlot]
    : undefined;

  const activeCue = props.flightCues?.find(
    (cue) => frame >= cue.startFrame && frame <= cue.endFrame
  );

  const strandCount = 26;

  // Active paper plane telemetry (exact Bezier position + Math.atan2(dy, dx) nose heading + tail contrail)
  const planeTelemetry = activeCue
    ? (() => {
        const [p0, p1, p2, p3] = getFlightPoints(
          activeCue.direction,
          width,
          height
        );
        const progress = interpolate(
          frame,
          [activeCue.startFrame, activeCue.endFrame],
          [0, 1],
          {
            easing: Easing.inOut(Easing.sin),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }
        );
        const pos = cubicBezier(p0, p1, p2, p3, progress);
        const trailStart = Math.max(0, progress - 0.44);
        const tailPoint = cubicBezier(p0, p1, p2, p3, trailStart);
        const trailD = buildBezierTrailPath(p0, p1, p2, p3, trailStart, progress, 36);
        const scale = interpolate(
          Math.sin(progress * Math.PI),
          [0, 1],
          [0.85, 1.32]
        );
        return { pos, tailPoint, trailD, progress, scale };
      })()
    : null;

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Continuous 60fps Sine-Wave Pink-Purple-Blue Silk Ribbon Mesh */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id="ribbonMeshTop" x1="0%" y1="0%" x2="100%" y2="30%">
            {gradientColors.map((color, i) => (
              <stop
                key={`t-${color}-${i}`}
                offset={`${Math.round((i / Math.max(1, gradientColors.length - 1)) * 100)}%`}
                stopColor={color}
              />
            ))}
          </linearGradient>
          <linearGradient id="ribbonMeshBot" x1="0%" y1="100%" x2="100%" y2="0%">
            {gradientColors.map((color, i) => (
              <stop
                key={`b-${color}-${i}`}
                offset={`${Math.round((i / Math.max(1, gradientColors.length - 1)) * 100)}%`}
                stopColor={color}
              />
            ))}
          </linearGradient>
          {planeTelemetry && (
            <linearGradient
              id="planeContrailGrad"
              gradientUnits="userSpaceOnUse"
              x1={planeTelemetry.tailPoint.x}
              y1={planeTelemetry.tailPoint.y}
              x2={planeTelemetry.pos.x}
              y2={planeTelemetry.pos.y}
            >
              <stop offset="0%" stopColor={theme.secondaryAccent} stopOpacity="0" />
              <stop offset="65%" stopColor={theme.accentColor} stopOpacity="0.48" />
              <stop offset="100%" stopColor={theme.secondaryAccent} stopOpacity="0.82" />
            </linearGradient>
          )}
        </defs>

        {props.ribbonStyle === "dual_edge_waves" && (
          <>
            {Array.from({ length: strandCount }).map((_, i) => {
              const frac = i / (strandCount - 1);
              const spread = (frac - 0.5) * 270;
              const twist = (frac - 0.5) * -230;
              const phaseA = t * 1.85 + frac * 1.4;
              const phaseB = t * 1.45 - frac * 1.2;
              const cy1 = 290 + Math.sin(phaseA) * 94 + twist;
              const cy2 = 50 + Math.cos(phaseB) * 96 + spread * 0.72;
              const yStart = 175 + spread + Math.sin(phaseA * 0.7) * 28;
              const yEnd = 170 + twist * 0.72 + Math.cos(phaseB * 0.7) * 28;
              return (
                <path
                  key={`top-strand-${i}`}
                  d={`M -80 ${yStart.toFixed(1)} C ${(width * 0.34).toFixed(1)} ${cy1.toFixed(1)}, ${(width * 0.68).toFixed(1)} ${cy2.toFixed(1)}, ${width + 80} ${yEnd.toFixed(1)}`}
                  fill="none"
                  stroke="url(#ribbonMeshTop)"
                  strokeWidth={2.0}
                  opacity={0.18 + Math.sin(frac * Math.PI) * 0.54}
                />
              );
            })}
            {Array.from({ length: strandCount }).map((_, i) => {
              const frac = i / (strandCount - 1);
              const spread = (frac - 0.5) * 295;
              const twist = (frac - 0.5) * -245;
              const phaseA = t * 1.75 + frac * 1.5 + 1.1;
              const phaseB = t * 1.55 - frac * 1.1 + 0.6;
              const cy1 = height - 410 - Math.sin(phaseA) * 96 + spread;
              const cy2 = height - 65 + Math.cos(phaseB) * 92 + twist * 0.65;
              const yStart = height - 230 + twist * 0.8 + Math.cos(phaseA * 0.65) * 26;
              const yEnd = height - 220 + spread * 0.85 + Math.sin(phaseB * 0.65) * 26;
              return (
                <path
                  key={`bot-strand-${i}`}
                  d={`M -80 ${yStart.toFixed(1)} C ${(width * 0.32).toFixed(1)} ${cy1.toFixed(1)}, ${(width * 0.68).toFixed(1)} ${cy2.toFixed(1)}, ${width + 80} ${yEnd.toFixed(1)}`}
                  fill="none"
                  stroke="url(#ribbonMeshBot)"
                  strokeWidth={2.0}
                  opacity={0.18 + Math.sin(frac * Math.PI) * 0.56}
                />
              );
            })}
          </>
        )}

        {props.ribbonStyle === "diagonal_flow" &&
          Array.from({ length: 18 }).map((_, i) => {
            const frac = i / 17;
            const spread = (frac - 0.5) * 280;
            const wave = Math.sin(t * 1.8 + frac * 1.4) * 86;
            return (
              <path
                key={`diag-${i}`}
                d={`M -80 ${(height * 0.85 + spread).toFixed(1)} Q ${(width * 0.48 + wave).toFixed(1)} ${(height * 0.45 - spread * 0.6).toFixed(1)}, ${width + 80} ${(150 + spread * 0.8).toFixed(1)}`}
                fill="none"
                stroke="url(#ribbonMeshTop)"
                strokeWidth={2.2}
                opacity={0.2 + Math.sin(frac * Math.PI) * 0.55}
              />
            );
          })}

        {props.ribbonStyle === "minimal_lines" &&
          [0, 1].map((i) => {
            const wave = Math.sin(t * 1.8) * 70;
            return (
              <path
                key={`min-${i}`}
                d={`M 60 ${260 + i * (height - 520)} Q ${width * 0.5} ${(260 + i * (height - 520) + wave * (i === 0 ? 1 : -1)).toFixed(1)}, ${width - 60} ${260 + i * (height - 520)}`}
                fill="none"
                stroke="url(#ribbonMeshTop)"
                strokeWidth={5}
                strokeLinecap="round"
                opacity={0.8}
              />
            );
          })}

        {/* Dynamic Thin Fading Trail Drawn Right Behind the Paper Plane */}
        {planeTelemetry && planeTelemetry.trailD && (
          <path
            d={planeTelemetry.trailD}
            fill="none"
            stroke="url(#planeContrailGrad)"
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        )}
      </svg>

      {/* Center Clean Editorial Single-Word Horizontal Glide Choreography */}
      <div
        style={{
          position: "relative",
          zIndex: 5,
          width: "100%",
          padding: "0 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {props.words.map((word, idx) => {
          const endF = word.endFrame ?? frame + 999;
          // Keep word mounted 10 frames past endFrame for smooth glide-out left!
          if (frame < word.atFrame || frame > endF + 10) {
            return null;
          }
          const enterS = spring({
            frame: frame - word.atFrame,
            fps,
            config: { damping: 16, stiffness: 180 },
          });
          const exitP =
            frame > endF - 10
              ? interpolate(frame, [endF - 10, endF + 8], [0, 1], {
                  easing: EASING_EXPO_OUT,
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })
              : 0;

          const glideX =
            interpolate(enterS, [0, 1], [86, 0]) -
            interpolate(exitP, [0, 1], [0, 160]) -
            ((frame - word.atFrame) * 0.35);
          const glideY = interpolate(enterS, [0, 1], [24, 0]);
          const opacity =
            interpolate(enterS, [0, 0.72], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }) * (1 - exitP);
          const exitBlur = exitP > 0.05 ? exitP * 8 : 0;

          return (
            <div
              key={`${word.text}-${word.atFrame}-${idx}`}
              style={{
                position: "absolute",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 20,
                opacity,
                transform: `translate3d(${glideX.toFixed(1)}px, ${glideY.toFixed(1)}px, 0) rotate(${word.tiltDeg}deg)`,
                filter: exitBlur > 0.2 ? `blur(${exitBlur.toFixed(1)}px)` : undefined,
                willChange: "transform, opacity",
              }}
            >
              <span
                style={{
                  fontFamily: headingFont,
                  fontSize: 122,
                  fontWeight: 800,
                  letterSpacing: "-0.04em",
                  color: word.highlight ? theme.secondaryAccent : foregroundColor,
                }}
              >
                {word.text}
              </span>
              {word.showWaveform && (
                <AudioWaveform
                  color={theme.secondaryAccent}
                  barCount={15}
                  height={48}
                  width={180}
                  barWidth={5}
                  gap={5}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Flying Origami Paper Plane Steered Exactly via Math.atan2(dy, dx) */}
      {planeTelemetry && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            zIndex: 8,
            transform: `translate3d(${(planeTelemetry.pos.x - 84).toFixed(1)}px, ${(planeTelemetry.pos.y - 84).toFixed(1)}px, 0) rotate(${planeTelemetry.pos.angleDeg.toFixed(2)}deg) scale(${planeTelemetry.scale.toFixed(3)})`,
            transformOrigin: "center center",
            pointerEvents: "none",
            filter: "drop-shadow(0 16px 24px rgba(168,36,91,0.28))",
            willChange: "transform",
          }}
        >
          {pathAssetSrc ? (
            <Img
              src={pathAssetSrc}
              style={{ width: 168, height: 168, objectFit: "contain" }}
            />
          ) : (
            <svg width={150} height={150} viewBox="0 0 160 160">
              <polygon
                points="150,80 18,30 46,80 18,130"
                fill={theme.accentColor}
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};
