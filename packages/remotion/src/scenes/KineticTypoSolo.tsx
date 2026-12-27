import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { AudioWaveform, KineticText, useCuratedFont } from "../effects/KineticText";
import {
  computeBeatPhysics,
  EASING_EXPO_OUT,
  SPRING_ELASTIC_CONFIG,
} from "../effects/physics";
import type { SceneKineticTypoSolo, TimedWord } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface KineticTypoSoloProps {
  props: SceneKineticTypoSolo["props"];
  context: SceneRenderContext;
}

const WHITE_BLOOM =
  "0 0 12px rgba(255,255,255,0.85), 0 0 36px rgba(255,255,255,0.35)";
const CYAN_BLOOM =
  "0 0 14px rgba(92,225,255,0.92), 0 0 42px rgba(92,225,255,0.45)";
const RED_BLOOM =
  "0 0 14px rgba(255,36,56,0.88), 0 0 40px rgba(255,36,56,0.42)";

function isRedMoodColor(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length < 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return r > 35 && r > g * 1.8 && r > b * 1.5;
}

// -----------------------------------------------------------------------------
// Persistent Layer 1: 3D Perspective Floor Grid (scrolling backward at 60fps)
// -----------------------------------------------------------------------------
interface PerspectiveFloorGridProps {
  mood: "blue" | "red" | "neutral";
  speed?: number;
  opacity?: number;
}

const PerspectiveFloorGrid: React.FC<PerspectiveFloorGridProps> = ({
  mood,
  speed = 3.2,
  opacity = 0.85,
}) => {
  const frame = useCurrentFrame();
  const { height } = useVideoConfig();

  const lineColor =
    mood === "red"
      ? "rgba(255, 52, 72, 0.56)"
      : mood === "blue"
        ? "rgba(92, 225, 255, 0.42)"
        : "rgba(180, 215, 255, 0.36)";
  const horizonGlow =
    mood === "red"
      ? "rgba(255, 36, 56, 0.28)"
      : mood === "blue"
        ? "rgba(44, 128, 255, 0.28)"
        : "rgba(92, 225, 255, 0.16)";

  // Negative Y offset moves grid lines continuously away toward horizon
  const gridShift = -(frame * speed) % 72;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden", opacity }}>
      {/* Horizon Atmospheric Glow */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: height * 0.28,
          width: "120%",
          height: 220,
          transform: "translate3d(-50%, 0, 0)",
          background: `radial-gradient(ellipse at center, ${horizonGlow} 0%, transparent 72%)`,
          filter: "blur(32px)",
        }}
      />
      {/* 3D Perspective Floor Plane: perspective(600px) rotateX(76deg) */}
      <div
        style={{
          position: "absolute",
          bottom: -40,
          left: "-50%",
          right: "-50%",
          height: height * 0.72,
          backgroundImage: `linear-gradient(${lineColor} 2px, transparent 2px), linear-gradient(90deg, ${lineColor} 2px, transparent 2px)`,
          backgroundSize: "72px 72px",
          backgroundPosition: `0px ${gridShift.toFixed(1)}px`,
          transform: "perspective(600px) rotateX(76deg)",
          transformOrigin: "center bottom",
          maskImage:
            "linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 58%, transparent 96%)",
          WebkitMaskImage:
            "linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 58%, transparent 96%)",
          willChange: "background-position",
        }}
      />
    </AbsoluteFill>
  );
};

// -----------------------------------------------------------------------------
// Persistent Layer 2: Micro-HUD Details with Smooth Parallax
// -----------------------------------------------------------------------------
interface MicroHudLayerProps {
  hudLabel?: string;
  accentColor: string;
  showFrameBox?: boolean;
  monoFont: string;
}

const MicroHudLayer: React.FC<MicroHudLayerProps> = ({
  hudLabel,
  accentColor,
  showFrameBox = false,
  monoFont,
}) => {
  const frame = useCurrentFrame();
  const px = Math.sin(frame / 42) * 10;
  const py = Math.cos(frame / 50) * 8;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        transform: `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`,
        willChange: "transform",
        zIndex: 6,
      }}
    >
      {showFrameBox && (
        <div
          style={{
            position: "absolute",
            inset: 145,
            border: `1px solid ${accentColor}40`,
            borderRadius: 6,
            boxShadow: `inset 0 0 32px ${accentColor}12`,
          }}
        />
      )}

      {hudLabel && (
        <div
          style={{
            position: "absolute",
            top: 102,
            left: 145,
            right: 145,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: monoFont,
            fontSize: 22,
            fontWeight: 700,
            color: accentColor,
            opacity: 0.78,
            letterSpacing: "0.14em",
            textShadow: `0 0 12px ${accentColor}66`,
          }}
        >
          <span>{hudLabel}</span>
          <span>{"{ }"}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

// -----------------------------------------------------------------------------
// Persistent Layer 3: Beat-Reactive Mini Audio Spectrum Bar
// -----------------------------------------------------------------------------
const BottomSpectrumBar: React.FC<{
  color: string;
  globalFrame: number;
  beatFrames?: number[];
}> = ({ color, globalFrame, beatFrames }) => {
  const { fps } = useVideoConfig();
  const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
  const pulseBoost = 1 + beat.impact * 0.42;

  return (
    <div
      style={{
        position: "absolute",
        bottom: 42,
        left: "50%",
        transform: `translate3d(-50%, 0, 0) scaleY(${pulseBoost.toFixed(3)})`,
        zIndex: 20,
        pointerEvents: "none",
        filter: `drop-shadow(0 0 8px ${color}88)`,
        willChange: "transform",
      }}
    >
      <AudioWaveform
        color={color}
        barCount={23}
        height={30}
        width={190}
        barWidth={3}
        gap={4}
      />
    </div>
  );
};

// -----------------------------------------------------------------------------
// Persistent Layer 4: Floating Luminous Dust Particles (GPU translate3d)
// -----------------------------------------------------------------------------
const DustParticles: React.FC<{ count?: number; color?: string }> = ({
  count = 26,
  color = "#FFFFFF",
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden", zIndex: 4 }}>
      {Array.from({ length: count }).map((_, i) => {
        const speedX = 0.35 + (i % 5) * 0.22;
        const speedY = 0.25 + (i % 4) * 0.18;
        const x = ((i * 173 + frame * speedX * (i % 2 === 0 ? 1 : -1)) % width + width) % width;
        const y = ((i * 229 - frame * speedY + Math.sin(frame / 30 + i) * 28) % height + height) % height;
        const size = 3 + (i % 4) * 2.2;
        const alpha = 0.22 + ((Math.sin(frame / 20 + i * 1.7) + 1) / 2) * 0.48;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: size,
              height: size,
              borderRadius: "50%",
              backgroundColor: color,
              boxShadow: `0 0 ${size * 2.5}px ${color}`,
              opacity: alpha,
              transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`,
              willChange: "transform",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

// -----------------------------------------------------------------------------
// RGB Chromatic Split + Horizontal Scanline Tear (18-frame burst in Act 3)
// -----------------------------------------------------------------------------
const HORIZONTAL_SLICES: Array<{ top: number; bottom: number; dir: number; amp: number }> = [
  { top: 0, bottom: 82, dir: 1, amp: 1.0 },
  { top: 18, bottom: 64, dir: -1, amp: 1.45 },
  { top: 36, bottom: 48, dir: 1, amp: 1.85 },
  { top: 52, bottom: 32, dir: -1, amp: 1.6 },
  { top: 68, bottom: 16, dir: 1, amp: 1.25 },
  { top: 84, bottom: 0, dir: -1, amp: 0.9 },
];

export const KineticTypoSolo: React.FC<KineticTypoSoloProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const {
    theme,
    slots,
    backgroundColor,
    foregroundColor,
    isDarkSurface,
    sceneDurationInFrames,
    sceneStartFrame,
    beatFrames,
  } = context;

  const monoFont = useCuratedFont("JetBrains Mono");
  const headingFont = useCuratedFont(theme.fontHeading);
  const globalFrame = sceneStartFrame + frame;
  const mood: "blue" | "red" | "neutral" = isRedMoodColor(backgroundColor)
    ? "red"
    : backgroundColor.toLowerCase() === "#0b1a33" ||
        backgroundColor.toLowerCase() === "#091432" ||
        backgroundColor.toLowerCase() === "#060b18" ||
        backgroundColor.toLowerCase() === "#050912"
      ? "blue"
      : "neutral";

  const logoSrc = props.logoAssetSlot
    ? slots.assets[props.logoAssetSlot]
    : undefined;

  const activeWords = props.words.filter(
    (w) => frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
  );

  // =========================================================================
  // ACT 2: RED 3x3 3D TILES (Scatter/Orbit in 3D -> Snap Together behind YOU!)
  // =========================================================================
  if (props.visualStyle === "red_tiles") {
    const snapTriggerFrame = props.words[1]?.atFrame ?? Math.round(sceneDurationInFrames * 0.45);
    const snapSpring =
      frame >= snapTriggerFrame
        ? spring({
            frame: frame - snapTriggerFrame,
            fps,
            config: SPRING_ELASTIC_CONFIG,
          })
        : 0;

    // Brief damped impact shake when "YOU!" slams in
    const dtSlam = frame >= snapTriggerFrame ? frame - snapTriggerFrame : 999;
    const slamImpact = dtSlam < 22 ? Math.exp(-dtSlam / 4.2) : 0;
    const slamShakeX = Math.sin(dtSlam * 0.65) * 26 * slamImpact;
    const slamShakeY = Math.cos(dtSlam * 0.55) * 18 * slamImpact;
    const slamScale = 1 + slamImpact * 0.14;

    const tileSize = Math.round(width * 0.175);
    const tileGap = 16;

    // Deterministic 3D scatter offsets for each of the 9 tiles
    const scatterCoords = [
      { x: -240, y: -210, z: 120, rx: 42, ry: -38, rz: -28 },
      { x: 10, y: -260, z: -80, rx: -32, ry: 25, rz: 18 },
      { x: 250, y: -190, z: 90, rx: 38, ry: 44, rz: 32 },
      { x: -280, y: 15, z: -60, rx: -24, ry: -46, rz: -16 },
      { x: 0, y: 0, z: 160, rx: 18, ry: -18, rz: 12 },
      { x: 280, y: -10, z: 110, rx: 28, ry: 42, rz: -22 },
      { x: -230, y: 220, z: 80, rx: -40, ry: -34, rz: 26 },
      { x: -10, y: 270, z: -100, rx: 36, ry: -20, rz: -18 },
      { x: 240, y: 210, z: 130, rx: -38, ry: 40, rz: 24 },
    ];

    const gridOrbitRot = interpolate(snapSpring, [0, 1], [Math.sin(frame / 16) * 14, -2]);

    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#3D070C",
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          perspective: "900px",
        }}
      >
        <PerspectiveFloorGrid mood="red" speed={4.2} />
        <MicroHudLayer hudLabel={props.hudLabel} accentColor="#FF2438" monoFont={monoFont} />

        {/* Deep Crimson Atmospheric Bloom */}
        <div
          style={{
            position: "absolute",
            width: width * 0.92,
            height: width * 0.92,
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(255,36,56,0.52) 0%, rgba(120,10,20,0.22) 48%, transparent 74%)",
            filter: "blur(54px)",
          }}
        />

        {/* 3x3 3D Red Tiles (Scattered & Rotating -> Snapping Tightly Together!) */}
        <div
          style={{
            position: "absolute",
            transformStyle: "preserve-3d",
            display: "grid",
            gridTemplateColumns: `repeat(3, ${tileSize}px)`,
            gap: tileGap,
            transform: `translate3d(${slamShakeX.toFixed(1)}px, ${slamShakeY.toFixed(1)}px, 0) scale(${slamScale.toFixed(4)}) rotateZ(${gridOrbitRot.toFixed(2)}deg)`,
            willChange: "transform",
          }}
        >
          {scatterCoords.map((sc, i) => {
            const scatterFactor = 1 - snapSpring;
            const orbitDrift = Math.sin(frame / 14 + i * 0.9) * 24 * scatterFactor;
            const tx = sc.x * scatterFactor + orbitDrift;
            const ty = sc.y * scatterFactor + Math.cos(frame / 16 + i) * 18 * scatterFactor;
            const tz = sc.z * scatterFactor;
            const rx = sc.rx * scatterFactor;
            const ry = sc.ry * scatterFactor;
            const rz = sc.rz * scatterFactor;

            return (
              <div
                key={i}
                style={{
                  width: tileSize,
                  height: tileSize,
                  borderRadius: 18,
                  background: "linear-gradient(145deg, #FF3B4F 0%, #FF2438 60%, #C80D22 100%)",
                  boxShadow:
                    "0 0 28px rgba(255,36,56,0.78), 0 0 64px rgba(255,36,56,0.38), inset 0 2px 6px rgba(255,255,255,0.35)",
                  transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`,
                  willChange: "transform",
                }}
              />
            );
          })}
        </div>

        {/* Giant Impact White Bloom Typography ("Fu*k" -> "YOU!") */}
        <div
          style={{
            position: "relative",
            zIndex: 12,
            transform: `translate3d(${(slamShakeX * 1.15).toFixed(1)}px, ${(slamShakeY * 1.15).toFixed(1)}px, 0) scale(${slamScale.toFixed(4)})`,
            willChange: "transform",
          }}
        >
          {activeWords.map((word, idx) => {
            const localF = frame - word.atFrame;
            const popS = spring({
              frame: localF,
              fps,
              config: SPRING_ELASTIC_CONFIG,
            });
            const s = interpolate(popS, [0, 1], [1.9, 1.0]);
            return (
              <div
                key={`${word.text}-${word.atFrame}-${idx}`}
                style={{
                  fontFamily: headingFont,
                  fontSize: Math.round(width * 0.175),
                  fontWeight: 900,
                  color: "#FFFFFF",
                  letterSpacing: "-0.04em",
                  textShadow: WHITE_BLOOM,
                  transform: `translate3d(0, 0, 0) scale(${s.toFixed(4)}) rotate(${word.tiltDeg}deg)`,
                  willChange: "transform",
                }}
              >
                {word.text}
              </div>
            );
          })}
        </div>

        {props.showBottomWaveform && (
          <BottomSpectrumBar
            color="#FFFFFF"
            globalFrame={globalFrame}
            beatFrames={beatFrames}
          />
        )}
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // ACT 3: OUTLINE STACK + 18-FRAME RGB CHROMATIC SPLIT & HORIZONTAL SCANLINE TEAR
  // =========================================================================
  if (props.visualStyle === "rgb_glitch_grid") {
    const glitchDuration = 18;
    const glitchStart = Math.max(24, sceneDurationInFrames - glitchDuration - 12);
    const inGlitchWindow =
      frame >= glitchStart && frame < glitchStart + glitchDuration;
    const glitchLocal = frame - glitchStart;
    const glitchEnv = inGlitchWindow
      ? Math.sin((glitchLocal / glitchDuration) * Math.PI)
      : 0;

    const renderAndYouStack = (channelColor?: string, offsetX: number = 0) => (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          transform: `translate3d(${offsetX.toFixed(1)}px, 0, 0)`,
          willChange: "transform",
        }}
      >
        {activeWords.map((word, idx) => {
          const localF = frame - word.atFrame;
          const s = spring({
            frame: localF,
            fps,
            config: SPRING_ELASTIC_CONFIG,
          });
          const slideX =
            idx % 2 === 0
              ? interpolate(s, [0, 1], [-120, -90 + idx * 35])
              : interpolate(s, [0, 1], [140, 80 - idx * 15]);
          const isOutline = !word.highlight;
          const fill = channelColor ?? (isOutline ? "transparent" : "#FFFFFF");
          const stroke = isOutline
            ? `3.5px ${channelColor ?? "rgba(255,255,255,0.88)"}`
            : undefined;

          return (
            <div
              key={`${word.text}-${idx}`}
              style={{
                fontFamily: headingFont,
                fontSize: isOutline ? Math.round(width * 0.14) : Math.round(width * 0.165),
                fontWeight: 900,
                letterSpacing: "-0.04em",
                lineHeight: 0.96,
                color: fill,
                WebkitTextStroke: stroke,
                textShadow:
                  !isOutline && !channelColor
                    ? WHITE_BLOOM
                    : channelColor
                      ? `0 0 18px ${channelColor}99`
                      : "0 0 16px rgba(255,255,255,0.28)",
                transform: `translate3d(${slideX.toFixed(1)}px, 0, 0) scale(${interpolate(s, [0, 1], [0.82, 1]).toFixed(4)}) rotate(${word.tiltDeg}deg)`,
                willChange: "transform",
              }}
            >
              {word.text}
            </div>
          );
        })}
      </div>
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <PerspectiveFloorGrid mood="blue" speed={3.8} />
        <DustParticles count={18} color="#8CCBFF" />
        <MicroHudLayer hudLabel={props.hudLabel} accentColor="#5CE1FF" monoFont={monoFont} />

        {/* Base Clean Layer (when outside glitch window) */}
        {!inGlitchWindow && (
          <AbsoluteFill style={{ zIndex: 8 }}>{renderAndYouStack()}</AbsoluteFill>
        )}

        {/* 18-Frame RGB Chromatic Split & Horizontal Scanline Tear via clip-path */}
        {inGlitchWindow && (
          <AbsoluteFill style={{ zIndex: 10 }}>
            {HORIZONTAL_SLICES.map((slice, sIdx) => {
              const wave = Math.sin(glitchLocal * 1.85 + sIdx * 1.45);
              const shift = wave * 34 * slice.amp * slice.dir * (0.4 + glitchEnv);
              const clip = `inset(${slice.top}% 0% ${slice.bottom}% 0%)`;
              return (
                <React.Fragment key={sIdx}>
                  {/* Cyan Channel */}
                  <AbsoluteFill
                    style={{
                      clipPath: clip,
                      mixBlendMode: "screen",
                      opacity: 0.9,
                    }}
                  >
                    {renderAndYouStack("#00F0FF", shift - 16 * glitchEnv)}
                  </AbsoluteFill>
                  {/* Red Channel */}
                  <AbsoluteFill
                    style={{
                      clipPath: clip,
                      mixBlendMode: "screen",
                      opacity: 0.9,
                    }}
                  >
                    {renderAndYouStack("#FF2438", shift + 16 * glitchEnv)}
                  </AbsoluteFill>
                  {/* White Core Channel */}
                  <AbsoluteFill style={{ clipPath: clip }}>
                    {renderAndYouStack(undefined, shift)}
                  </AbsoluteFill>
                </React.Fragment>
              );
            })}
          </AbsoluteFill>
        )}

        {props.showBottomWaveform && (
          <BottomSpectrumBar
            color="#FFFFFF"
            globalFrame={globalFrame}
            beatFrames={beatFrames}
          />
        )}
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // ACT 4: 2-ROW FAST MARQUEE + ORBITAL RINGS + GIANT ZOOM-IN ON "too!"
  // =========================================================================
  if (props.visualStyle === "ticker_rings") {
    const marqueeShift = (frame * 7.4) % 980;
    const repeatedTicker = props.tickerText
      ? `${props.tickerText}   •   ${props.tickerText}   •   ${props.tickerText}   •   `
      : "";

    const lastWord = props.words[props.words.length - 1];
    const zoomIntoLast =
      lastWord && frame >= lastWord.atFrame
        ? interpolate(
            frame,
            [lastWord.atFrame, Math.min(sceneDurationInFrames, lastWord.atFrame + 38)],
            [1.0, 1.38],
            {
              easing: EASING_EXPO_OUT,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }
          )
        : 1.0;

    return (
      <AbsoluteFill
        style={{
          backgroundColor,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <PerspectiveFloorGrid mood="blue" speed={3.5} opacity={0.75} />
        <MicroHudLayer hudLabel={props.hudLabel} accentColor="#5CE1FF" monoFont={monoFont} />

        {/* Sapphire Radial Glow */}
        <div
          style={{
            position: "absolute",
            width: width * 0.92,
            height: width * 0.92,
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(31,111,235,0.34) 0%, transparent 70%)",
            filter: "blur(60px)",
          }}
        />

        {/* Thin Orbital Rings */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 3 }}
        >
          {[0.24, 0.36, 0.46].map((rFrac, i) => (
            <circle
              key={i}
              cx={width / 2 + Math.sin(frame / 40 + i) * 18}
              cy={height / 2}
              r={rFrac * width}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={1.5}
              strokeDasharray={i === 1 ? "12 16" : undefined}
            />
          ))}
        </svg>

        {/* 2 Fast-Scrolling Low-Opacity Marquee Background Rows */}
        {repeatedTicker && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 196,
              pointerEvents: "none",
              opacity: 0.22,
              zIndex: 4,
            }}
          >
            {[0, 1].map((row) => (
              <div
                key={row}
                style={{
                  whiteSpace: "nowrap",
                  fontFamily: headingFont,
                  fontSize: 46,
                  fontWeight: 700,
                  color: "#8AD8FF",
                  transform: `translate3d(${(row === 0 ? -marqueeShift : marqueeShift - 980).toFixed(1)}px, 0, 0)`,
                  willChange: "transform",
                }}
              >
                {repeatedTicker}
                {repeatedTicker}
              </div>
            ))}
          </div>
        )}

        {/* Foreground Kinetic Words (with Giant Zoom-In on Final Word) */}
        <div
          style={{
            position: "relative",
            zIndex: 10,
            padding: "0 72px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            columnGap: 24,
            rowGap: 16,
            transform: `translate3d(0, 0, 0) scale(${zoomIntoLast.toFixed(4)})`,
            willChange: "transform",
          }}
        >
          {activeWords.map((word, idx) => (
            <KineticText
              key={`${word.text}-${word.atFrame}-${idx}`}
              word={word}
              font={theme.fontHeading}
              fontSize={
                word.highlight
                  ? Math.round(width * 0.145)
                  : Math.round(width * 0.115)
              }
              fontWeight={900}
              textColor="#FFFFFF"
              accentColor="#5CE1FF"
              highlightStyle="glow"
              style={{
                textShadow: word.highlight ? CYAN_BLOOM : WHITE_BLOOM,
              }}
            />
          ))}
        </div>

        {props.showBottomWaveform && (
          <BottomSpectrumBar
            color="#FFFFFF"
            globalFrame={globalFrame}
            beatFrames={beatFrames}
          />
        )}
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // ACT 5: INTENSE GLOW + LUMINOUS DUST PARTICLES ("i'm through")
  // =========================================================================
  if (props.visualStyle === "glow_particles") {
    return (
      <AbsoluteFill
        style={{
          backgroundColor,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <PerspectiveFloorGrid mood="blue" speed={3.0} opacity={0.68} />
        <DustParticles count={30} color="#E6F4FF" />

        {/* Subtle Orbital Halo */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 3 }}
        >
          <circle
            cx={width / 2}
            cy={height / 2}
            r={width * 0.39}
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth={1.4}
          />
        </svg>

        {/* Intense Bloom White Typography + Inverted Faint Reflection Echo */}
        <div
          style={{
            position: "relative",
            zIndex: 10,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
          }}
        >
          {activeWords.map((word, idx) => {
            const localF = frame - word.atFrame;
            const s = spring({
              frame: localF,
              fps,
              config: SPRING_ELASTIC_CONFIG,
            });
            const scale = interpolate(s, [0, 1], [1.45, 1.0]);
            return (
              <div
                key={`${word.text}-${idx}`}
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                }}
              >
                {/* Inverted Echo Above (matching lirik_video.mp4 00:12) */}
                <div
                  style={{
                    fontFamily: headingFont,
                    fontSize: Math.round(width * 0.13),
                    fontWeight: 900,
                    color: "#FFFFFF",
                    opacity: 0.18,
                    transform: "translate3d(0, 14px, 0) scaleY(-1)",
                    filter: "blur(2.5px)",
                    userSelect: "none",
                  }}
                >
                  {word.text}
                </div>
                <div
                  style={{
                    fontFamily: headingFont,
                    fontSize: Math.round(width * 0.145),
                    fontWeight: 900,
                    color: "#FFFFFF",
                    letterSpacing: "-0.03em",
                    textShadow:
                      "0 0 16px rgba(255,255,255,0.95), 0 0 46px rgba(255,255,255,0.52)",
                    transform: `translate3d(0, 0, 0) scale(${scale.toFixed(4)}) rotate(${word.tiltDeg}deg)`,
                    willChange: "transform",
                  }}
                >
                  {word.text}
                </div>
              </div>
            );
          })}
        </div>

        {props.showBottomWaveform && (
          <BottomSpectrumBar
            color="#FFFFFF"
            globalFrame={globalFrame}
            beatFrames={beatFrames}
          />
        )}
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // ACT 6B: HIGH-CONTRAST B&W STROBE CUTS
  // =========================================================================
  if (props.visualStyle === "strobe_bw") {
    let activeIdx = 0;
    for (let i = 0; i < props.words.length; i++) {
      if (frame >= props.words[i].atFrame) {
        activeIdx = i;
      }
    }
    const currentWord = props.words[activeIdx];
    const isLightBg = activeIdx % 2 === 0;
    const bg = isLightBg ? "#F2F3F5" : "#05070D";
    const fg = isLightBg ? "#0A0B0E" : "#FFFFFF";

    return (
      <AbsoluteFill
        style={{
          backgroundColor: bg,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {!isLightBg && <PerspectiveFloorGrid mood="neutral" speed={4.0} opacity={0.45} />}
        {currentWord && (
          <div
            style={{
              textShadow: isLightBg ? "none" : WHITE_BLOOM,
              zIndex: 10,
            }}
          >
            <KineticText
              word={currentWord}
              font={theme.fontHeading}
              fontSize={Math.round(width * 0.16)}
              fontWeight={900}
              textColor={fg}
              accentColor={fg}
              highlightStyle="text"
            />
          </div>
        )}
        {props.showBottomWaveform && (
          <BottomSpectrumBar
            color={fg}
            globalFrame={globalFrame}
            beatFrames={beatFrames}
          />
        )}
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // ACT 6C: CONCENTRIC RADAR RINGS OUTRO + SMOOTH FADE-OUT
  // =========================================================================
  if (props.visualStyle === "radar_outro") {
    const fadeOut = interpolate(
      frame,
      [Math.max(10, sceneDurationInFrames - 36), sceneDurationInFrames],
      [1, 0],
      {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#030407",
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AbsoluteFill style={{ opacity: fadeOut }}>
          <PerspectiveFloorGrid mood="blue" speed={1.6} opacity={0.4} />
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {[0.08, 0.14, 0.2, 0.27, 0.34, 0.42].map((rFrac, i) => {
              const pulse = Math.sin((frame / fps) * 3.8 - i * 0.65) * 9;
              const r = rFrac * width + pulse;
              return (
                <circle
                  key={i}
                  cx={width / 2}
                  cy={height / 2}
                  r={Math.max(12, r)}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={1.8}
                  opacity={0.34 - i * 0.04}
                />
              );
            })}
          </svg>
          {props.showBottomWaveform && (
            <BottomSpectrumBar
              color="#FFFFFF"
              globalFrame={globalFrame}
              beatFrames={beatFrames}
            />
          )}
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // ACT 1 & ACT 6A: NEON 3D PERSPECTIVE FLOOR GRID + MICRO-HUD + 3D WORD POPS
  // =========================================================================
  if (props.visualStyle === "neon_3d_grid") {
    const hudColor = mood === "red" ? "#FF2438" : "#5CE1FF";
    const showWireBox = mood === "blue";

    // Act 1 zoom-punch out on final 14 frames
    const punchOutScale =
      mood === "blue"
        ? interpolate(
            frame,
            [Math.max(10, sceneDurationInFrames - 14), sceneDurationInFrames],
            [1.0, 1.24],
            {
              easing: EASING_EXPO_OUT,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }
          )
        : 1.0;

    return (
      <AbsoluteFill
        style={{
          backgroundColor,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          perspective: "900px",
        }}
      >
        <PerspectiveFloorGrid mood={mood} speed={mood === "red" ? 4.4 : 2.8} />
        <DustParticles count={16} color={mood === "red" ? "#FF758F" : "#A6E9FF"} />
        <MicroHudLayer
          hudLabel={props.hudLabel}
          accentColor={hudColor}
          showFrameBox={showWireBox}
          monoFont={monoFont}
        />

        {/* Words Container */}
        <div
          style={{
            position: "relative",
            zIndex: 10,
            width: "100%",
            padding: "0 110px",
            display: "flex",
            flexDirection: props.layout === "staggered_diagonal" ? "column" : "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            columnGap: 22,
            rowGap: 18,
            transformStyle: "preserve-3d",
            transform: `translate3d(0, 0, 0) scale(${punchOutScale.toFixed(4)})`,
            willChange: "transform",
          }}
        >
          {activeWords.map((word: TimedWord, idx: number) => {
            const localF = frame - word.atFrame;
            const popS = spring({
              frame: localF,
              fps,
              config: SPRING_ELASTIC_CONFIG,
            });
            const rotY3D =
              props.layout === "staggered_diagonal"
                ? interpolate(popS, [0, 1], [idx % 2 === 0 ? -42 : 42, 0])
                : 0;
            const rotX3D =
              props.layout === "staggered_diagonal"
                ? interpolate(popS, [0, 1], [28, 0])
                : 0;
            const diagAlign =
              props.layout === "staggered_diagonal"
                ? idx % 3 === 0
                  ? "flex-start"
                  : idx % 3 === 1
                    ? "center"
                    : "flex-end"
                : "center";

            const wordScale = interpolate(popS, [0, 1], [0.58, 1.0]);
            const wordY = interpolate(popS, [0, 1], [34, 0]);
            const isCyanHighlight = word.highlight && mood !== "red";
            const isRedHighlight = word.highlight && mood === "red";
            const wordColor = isCyanHighlight ? "#5CE1FF" : "#FFFFFF";
            const wordGlow = isCyanHighlight
              ? CYAN_BLOOM
              : isRedHighlight
                ? RED_BLOOM
                : WHITE_BLOOM;

            return (
              <div
                key={`${word.text}-${word.atFrame}-${idx}`}
                style={{
                  alignSelf: diagAlign,
                  fontFamily: headingFont,
                  fontSize: Math.round(
                    width *
                      (word.highlight
                        ? 0.125
                        : props.layout === "staggered_diagonal"
                          ? 0.11
                          : 0.082)
                  ),
                  fontWeight: 900,
                  letterSpacing: "-0.03em",
                  lineHeight: 1.05,
                  color: wordColor,
                  textShadow: wordGlow,
                  transform: `translate3d(0, ${wordY.toFixed(1)}px, 0) scale(${wordScale.toFixed(4)}) rotateX(${rotX3D.toFixed(1)}deg) rotateY(${rotY3D.toFixed(1)}deg) rotateZ(${word.tiltDeg}deg)`,
                  willChange: "transform",
                }}
              >
                {word.text}
              </div>
            );
          })}
        </div>

        {/* Small Echo Subtitle below ("and you want me to change?") */}
        {props.echoSubtitle && (
          <div
            style={{
              position: "absolute",
              bottom: 205,
              fontFamily: monoFont,
              fontSize: 22,
              fontWeight: 500,
              color: "#A6D8FF",
              opacity: interpolate(frame, [24, 48], [0, 0.58], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
              letterSpacing: "0.06em",
              zIndex: 9,
            }}
          >
            {props.echoSubtitle}
          </div>
        )}

        {props.showBottomWaveform && (
          <BottomSpectrumBar
            color="#FFFFFF"
            globalFrame={globalFrame}
            beatFrames={beatFrames}
          />
        )}
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // DEFAULT EDITORIAL MODE
  // =========================================================================
  const logoSpring = spring({
    frame,
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });
  const fontSize =
    props.layout === "big_hook"
      ? 112
      : props.layout === "staggered_diagonal"
        ? 88
        : 92;

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        padding: "120px 80px",
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: isDarkSurface
            ? "radial-gradient(rgba(255,255,255,0.09) 1.5px, transparent 1.5px)"
            : "radial-gradient(rgba(20,20,19,0.08) 1.5px, transparent 1.5px)",
          backgroundSize: "48px 48px",
          opacity: 0.7,
          pointerEvents: "none",
        }}
      />

      {logoSrc && (
        <div
          style={{
            position: "absolute",
            top: 180,
            padding: 18,
            borderRadius: 28,
            backgroundColor: isDarkSurface
              ? "rgba(255,255,255,0.08)"
              : "rgba(255,255,255,0.85)",
            border: isDarkSurface
              ? "1px solid rgba(255,255,255,0.16)"
              : "1px solid rgba(0,0,0,0.08)",
            boxShadow: "0 20px 48px rgba(0,0,0,0.16)",
            transform: `translate3d(0, 0, 0) scale(${interpolate(logoSpring, [0, 1], [0.7, 1]).toFixed(4)})`,
            willChange: "transform",
          }}
        >
          <Img
            src={logoSrc}
            style={{ width: 96, height: 96, objectFit: "contain" }}
          />
        </div>
      )}

      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems:
            props.layout === "staggered_diagonal" ? "stretch" : "center",
          justifyContent: "center",
          gap: props.layout === "big_hook" ? 24 : 20,
          zIndex: 4,
        }}
      >
        {activeWords.map((word, idx) => {
          const diagonalAlign =
            props.layout === "staggered_diagonal"
              ? idx % 3 === 0
                ? "flex-start"
                : idx % 3 === 1
                  ? "center"
                  : "flex-end"
              : "center";

          return (
            <div
              key={`${word.text}-${word.atFrame}-${idx}`}
              style={{ display: "flex", justifyContent: diagonalAlign }}
            >
              <KineticText
                word={word}
                font={theme.fontHeading}
                fontSize={fontSize}
                fontWeight={800}
                textColor={foregroundColor}
                accentColor={theme.accentColor}
                highlightTextColor="#FFFFFF"
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
