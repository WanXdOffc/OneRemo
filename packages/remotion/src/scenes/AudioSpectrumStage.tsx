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
import { ActiveWordsRenderer } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import { computeBeatPhysics, EASING_EXPO_OUT } from "../effects/physics";
import { useCuratedFont } from "../typography/fonts";
import type { SceneAudioSpectrumStage } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

const EASING_ALIGHT_ATTACK = Easing.bezier(0.05, 0.98, 0.15, 1);

function evaluateBeatEnergy(
  globalFrame: number,
  fps: number,
  beatFrames?: number[]
) {
  const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
  const dt = beat.dt;
  const impact = dt <= 28 ? Math.exp(-dt / 4.2) : 0;
  const attack3 =
    dt <= 3
      ? interpolate(dt, [0, 3], [0, 1], {
          easing: EASING_ALIGHT_ATTACK,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const rebound =
    dt > 3
      ? interpolate(dt, [3, 18], [1, 0], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : attack3;
  return {
    dt,
    beatIndex: beat.beatIndex,
    impact,
    rebound,
    scale: 1 + 0.085 * rebound,
  };
}

/** Deterministic multi-harmonic frequency bin value in [0.08, 1.0]. */
function spectrumBin(
  binIndex: number,
  totalBins: number,
  t: number,
  beatImpact: number
): number {
  const norm = binIndex / Math.max(1, totalBins - 1);
  // Bass-weighted bell envelope + layered moving harmonics
  const bassWeight = 1 - Math.abs(norm - 0.5) * 0.75;
  const wave1 = Math.sin(t * 7.2 + binIndex * 0.55) * 0.5 + 0.5;
  const wave2 = Math.cos(t * 11.4 - binIndex * 0.92) * 0.5 + 0.5;
  const wave3 = Math.sin(t * 3.8 + binIndex * 0.28) * 0.5 + 0.5;
  const base = (wave1 * 0.45 + wave2 * 0.35 + wave3 * 0.2) * bassWeight;
  const beatBoost = beatImpact * (0.45 + 0.55 * bassWeight);
  return Math.max(0.08, Math.min(1, base * 0.72 + beatBoost * 0.62));
}

export const AudioSpectrumStage: React.FC<{
  props: SceneAudioSpectrumStage["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const blurFilterId = `spec-blur-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const headingFont = useCuratedFont(context.theme.fontHeading);
  const monoFont = useCuratedFont("JetBrains Mono");

  const globalFrame = context.sceneStartFrame + frame;
  const t = globalFrame / Math.max(1, fps);
  const minSide = Math.min(width, height);
  const cx = width / 2;
  const cy = props.words.length > 0 ? height * 0.44 : height * 0.5;

  const cur = evaluateBeatEnergy(globalFrame, fps, context.beatFrames);
  const prev = evaluateBeatEnergy(
    Math.max(0, globalFrame - 1),
    fps,
    context.beatFrames
  );
  const velScale = Math.abs(cur.scale - prev.scale) * 180;
  const inPeak = cur.dt <= 5;
  const peakFactor = inPeak ? Math.exp(-cur.dt / 2.2) : 0;
  const blurAmt = inPeak ? Math.min(8, velScale * 0.55) : 0;
  const hasBlur = blurAmt > 0.35;

  const coverUrl = props.centerPhotoSlot
    ? context.slots.photos[props.centerPhotoSlot]
    : undefined;
  const titleText = props.titleSlot
    ? context.slots.texts[props.titleSlot]
    : undefined;

  const accent = props.accentColor;
  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 150, mass: 0.7 },
  });

  const coverSize = Math.round(minSide * 0.32);
  const baseRadius = coverUrl ? coverSize * 0.58 : minSide * 0.22;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: context.isDarkSurface ? "#07080D" : context.backgroundColor,
        overflow: "hidden",
      }}
    >
      {hasBlur && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            <filter id={blurFilterId} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${blurAmt.toFixed(2)} ${blurAmt.toFixed(2)}`}
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* Ambient Atmospheric Glow Pulsing on Beat */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${(cx / width) * 100}% ${(cy / height) * 100}%, ${accent}38 0%, ${accent}10 34%, transparent 68%)`,
          opacity: 0.65 + 0.35 * cur.impact,
          pointerEvents: "none",
        }}
      />

      {/* Subtle Blurred Cover Backdrop */}
      {coverUrl && (
        <AbsoluteFill
          style={{
            opacity: 0.16 + 0.08 * cur.impact,
            filter: "blur(48px) saturate(1.4)",
            transform: `scale(${(1.18 + 0.05 * cur.impact).toFixed(3)})`,
            pointerEvents: "none",
          }}
        >
          <Img
            src={coverUrl}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}

      {/* Visualizer Layer (4 Distinct 60fps Deterministic Modes) */}
      <AbsoluteFill
        style={{
          opacity: enterSpring,
          transform: `scale(${interpolate(enterSpring, [0, 1], [0.88, 1]).toFixed(4)})`,
          willChange: "transform, opacity",
        }}
      >
        {props.visualizerType === "circular_radar" && (
          <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
            {/* Concentric Pulsing Radar Rings */}
            {[1.0, 1.32, 1.66, 2.02].map((mult, idx) => {
              const r = baseRadius * mult + cur.impact * (12 + idx * 6);
              return (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={idx === 0 ? accent : "rgba(255,255,255,0.22)"}
                  strokeWidth={idx === 0 ? 2.5 : 1.2}
                  strokeDasharray={idx === 2 ? "6 10" : undefined}
                  opacity={Math.max(0.12, 0.72 - idx * 0.16 + cur.impact * 0.2)}
                />
              );
            })}

            {/* Rotating Radar Sweep Beam */}
            <g
              transform={`rotate(${((t * 58) % 360).toFixed(2)} ${cx} ${cy})`}
              opacity={0.35 + 0.35 * cur.impact}
            >
              <line
                x1={cx}
                y1={cy}
                x2={cx + baseRadius * 2.05}
                y2={cy}
                stroke={accent}
                strokeWidth={2.5}
              />
            </g>

            {/* 64 Radial Spectrum Bars */}
            {Array.from({ length: 64 }).map((_, i) => {
              const angle = (i / 64) * Math.PI * 2 - Math.PI / 2;
              const energy = spectrumBin(i, 64, t, cur.impact);
              const rStart = baseRadius * 1.04;
              const barLen = energy * minSide * 0.16;
              const x1 = cx + Math.cos(angle) * rStart;
              const y1 = cy + Math.sin(angle) * rStart;
              const x2 = cx + Math.cos(angle) * (rStart + barLen);
              const y2 = cy + Math.sin(angle) * (rStart + barLen);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={i % 2 === 0 ? accent : "#FFFFFF"}
                  strokeWidth={Math.max(3, minSide * 0.0045)}
                  strokeLinecap="round"
                  opacity={0.45 + energy * 0.55}
                />
              );
            })}
          </svg>
        )}

        {props.visualizerType === "mirror_bars" && (
          <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
            {Array.from({ length: 44 }).map((_, i) => {
              const barAreaW = width * 0.82;
              const startX = (width - barAreaW) / 2;
              const slotW = barAreaW / 44;
              const barW = Math.max(5, slotW * 0.58);
              const symIndex = Math.min(i, 43 - i);
              const energy = spectrumBin(symIndex, 22, t, cur.impact);
              const halfH = energy * minSide * 0.24;
              const x = startX + i * slotW + (slotW - barW) / 2;
              const capOffset = halfH + 10 + cur.impact * 12;

              return (
                <g key={i}>
                  <rect
                    x={x}
                    y={cy - halfH}
                    width={barW}
                    height={halfH * 2}
                    rx={barW / 2}
                    fill={i % 3 === 0 ? accent : "rgba(255,255,255,0.88)"}
                    opacity={0.45 + energy * 0.55}
                  />
                  {/* Mirror Peak-Hold Caps */}
                  <rect
                    x={x}
                    y={cy - capOffset}
                    width={barW}
                    height={4}
                    rx={2}
                    fill={accent}
                    opacity={0.85}
                  />
                  <rect
                    x={x}
                    y={cy + capOffset - 4}
                    width={barW}
                    height={4}
                    rx={2}
                    fill={accent}
                    opacity={0.85}
                  />
                </g>
              );
            })}
            <line
              x1={width * 0.08}
              y1={cy}
              x2={width * 0.92}
              y2={cy}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={1.5}
            />
          </svg>
        )}

        {props.visualizerType === "minimal_wave" && (
          <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
            {[
              { amp: 0.14, freq: 2.2, speed: 4.5, stroke: accent, strokeWidth: 4.5, opacity: 0.95 },
              { amp: 0.1, freq: 3.4, speed: -3.6, stroke: "#FFFFFF", strokeWidth: 2.5, opacity: 0.65 },
              { amp: 0.075, freq: 4.8, speed: 6.2, stroke: accent, strokeWidth: 1.8, opacity: 0.4 },
            ].map((layer, lIdx) => {
              const points: string[] = [];
              const samples = 72;
              for (let s = 0; s <= samples; s++) {
                const u = s / samples;
                const x = u * width;
                // Hanning window so edges taper smoothly to 0
                const windowEnv = Math.sin(u * Math.PI);
                const yOff =
                  Math.sin(u * Math.PI * 2 * layer.freq + t * layer.speed + lIdx) *
                  Math.cos(u * Math.PI * 1.5 - t * 2.1) *
                  minSide *
                  layer.amp *
                  (0.65 + 0.85 * cur.impact) *
                  windowEnv;
                points.push(`${s === 0 ? "M" : "L"} ${x.toFixed(1)} ${(cy + yOff).toFixed(1)}`);
              }
              return (
                <path
                  key={lIdx}
                  d={points.join(" ")}
                  fill="none"
                  stroke={layer.stroke}
                  strokeWidth={layer.strokeWidth}
                  strokeLinecap="round"
                  opacity={layer.opacity}
                  style={{
                    filter: lIdx === 0 ? `drop-shadow(0 0 14px ${accent}99)` : undefined,
                  }}
                />
              );
            })}
          </svg>
        )}

        {props.visualizerType === "orbit_rings" && (
          <AbsoluteFill
            style={{
              perspective: "1000px",
              pointerEvents: "none",
            }}
          >
            {[
              { rx: 66, ry: 18, speed: 32, size: minSide * 0.66, dashed: false },
              { rx: 58, ry: -26, speed: -44, size: minSide * 0.8, dashed: true },
              { rx: 72, ry: 6, speed: 24, size: minSide * 0.94, dashed: false },
            ].map((ring, idx) => {
              const ringScale = 1 + cur.impact * (0.06 + idx * 0.02);
              const rotZ = (t * ring.speed + idx * 55) % 360;
              return (
                <div
                  key={idx}
                  style={{
                    position: "absolute",
                    left: cx - ring.size / 2,
                    top: cy - ring.size / 2,
                    width: ring.size,
                    height: ring.size,
                    borderRadius: "50%",
                    border: `${idx === 0 ? 3 : 1.5}px ${ring.dashed ? "dashed" : "solid"} ${idx === 0 ? accent : "rgba(255,255,255,0.34)"}`,
                    transform: `rotateX(${ring.rx}deg) rotateY(${ring.ry}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${ringScale.toFixed(3)})`,
                    boxShadow:
                      idx === 0
                        ? `0 0 24px ${accent}66, inset 0 0 24px ${accent}33`
                        : undefined,
                    willChange: "transform",
                  }}
                >
                  {/* Orbiting Energy Node */}
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: -6,
                      width: 12,
                      height: 12,
                      borderRadius: "50%",
                      backgroundColor: idx === 1 ? "#FFFFFF" : accent,
                      transform: "translateX(-50%)",
                      boxShadow: `0 0 18px ${accent}`,
                    }}
                  />
                </div>
              );
            })}
          </AbsoluteFill>
        )}
      </AbsoluteFill>

      {/* Optional Center Cover Art Disc (Wrapped in MotionTile) */}
      {coverUrl && (
        <div
          style={{
            position: "absolute",
            left: cx - coverSize / 2,
            top: cy - coverSize / 2,
            width: coverSize,
            height: coverSize,
            borderRadius: "50%",
            overflow: "hidden",
            border: `3px solid ${accent}`,
            boxShadow: `0 0 ${Math.round(32 + 28 * cur.impact)}px ${accent}66, 0 20px 50px rgba(0,0,0,0.65)`,
            transform: `scale(${(cur.scale * enterSpring).toFixed(4)})`,
            filter: `brightness(${(1 + 0.32 * peakFactor).toFixed(3)})`,
            willChange: "transform, filter",
          }}
        >
          <MotionTile
            transform={`scale(${(1.04 + 0.06 * cur.impact).toFixed(4)}) rotate(${((t * 14) % 360).toFixed(2)}deg)`}
            filter={hasBlur ? `url(#${blurFilterId})` : undefined}
          >
            <Img
              src={coverUrl}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </MotionTile>
        </div>
      )}

      {/* Top Editorial Track Header & Live BPM / Spectrum Readout */}
      <AbsoluteFill
        style={{
          padding: `${Math.round(height * 0.055)}px ${Math.round(width * 0.07)}px`,
          pointerEvents: "none",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontFamily: monoFont,
            fontSize: Math.round(minSide * 0.019),
            letterSpacing: "0.18em",
            color: accent,
            textTransform: "uppercase",
            opacity: 0.9,
          }}
        >
          <span>SPECTRUM · 60FPS</span>
          <span style={{ opacity: 0.45 }}>|</span>
          <span>{props.visualizerType.replace(/_/g, " ")}</span>
        </div>

        {titleText && (
          <div
            style={{
              marginTop: 14,
              fontFamily: headingFont,
              fontSize: Math.round(minSide * 0.044),
              fontWeight: 700,
              color: "#FFFFFF",
              textAlign: "center",
              letterSpacing: "-0.01em",
              textShadow: `0 0 22px ${accent}44`,
              opacity: enterSpring,
              transform: `translate3d(0, ${interpolate(enterSpring, [0, 1], [16, 0]).toFixed(1)}px, 0)`,
            }}
          >
            {titleText}
          </div>
        )}
      </AbsoluteFill>

      {/* Timed Kinetic Lyrics / Outro Words */}
      {props.words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: Math.round(height * 0.11),
            paddingLeft: Math.round(width * 0.08),
            paddingRight: Math.round(width * 0.08),
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={props.words}
            font={context.theme.fontHeading}
            fontSize={Math.round(minSide * 0.068)}
            textColor="#FFFFFF"
            accentColor={accent}
            highlightStyle="glow"
            textStyle="neon_bloom"
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
