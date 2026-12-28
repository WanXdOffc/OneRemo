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
import type { SceneMangaHalftonePanel } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

const EASING_ALIGHT_ATTACK = Easing.bezier(0.05, 0.98, 0.15, 1);

interface PanelRect {
  left: string;
  top: string;
  width: string;
  height: string;
  angleOffset: number;
  delay: number;
}

function getPanelRects(count: number, isLandscape: boolean): PanelRect[] {
  if (count === 1) {
    return [
      {
        left: isLandscape ? "18%" : "10%",
        top: isLandscape ? "10%" : "15%",
        width: isLandscape ? "64%" : "80%",
        height: isLandscape ? "80%" : "66%",
        angleOffset: 0,
        delay: 0,
      },
    ];
  }
  if (count === 2) {
    if (isLandscape) {
      return [
        { left: "7%", top: "13%", width: "42%", height: "74%", angleOffset: -1.6, delay: 0 },
        { left: "51%", top: "13%", width: "42%", height: "74%", angleOffset: 1.6, delay: 8 },
      ];
    }
    return [
      { left: "9%", top: "10%", width: "82%", height: "38%", angleOffset: -1.4, delay: 0 },
      { left: "9%", top: "51%", width: "82%", height: "38%", angleOffset: 1.4, delay: 8 },
    ];
  }
  // 3 panels: dynamic asymmetrical manga layout
  if (isLandscape) {
    return [
      { left: "6%", top: "11%", width: "44%", height: "78%", angleOffset: -1.2, delay: 0 },
      { left: "53%", top: "11%", width: "41%", height: "37%", angleOffset: 1.5, delay: 7 },
      { left: "53%", top: "52%", width: "41%", height: "37%", angleOffset: -0.8, delay: 14 },
    ];
  }
  return [
    { left: "8%", top: "8%", width: "84%", height: "42%", angleOffset: -1.2, delay: 0 },
    { left: "8%", top: "53%", width: "40%", height: "36%", angleOffset: 1.8, delay: 7 },
    { left: "52%", top: "53%", width: "40%", height: "36%", angleOffset: -1.4, delay: 14 },
  ];
}

function evalPanelKick(globalFrame: number, fps: number, beatFrames?: number[]) {
  const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
  const dt = beat.dt;
  const impact = dt <= 24 ? Math.exp(-dt / 4.2) : 0;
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
    scale: 1.03 + 0.14 * rebound,
    shiftX: (beat.beatIndex % 2 === 0 ? 1 : -1) * 26 * rebound,
    shiftY: -12 * impact,
    rot: (beat.beatIndex % 2 === 0 ? 1 : -1) * 2.4 * rebound,
  };
}

export const MangaHalftonePanel: React.FC<{
  props: SceneMangaHalftonePanel["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const halftoneId = `manga-ht-${uid}`;
  const blurId = `manga-blur-${uid}`;

  // Load bold impact font so impact headlines look authentically manga/comic
  const impactFont = useCuratedFont("Anton");
  const headingFont = useCuratedFont(context.theme.fontHeading);

  const globalFrame = context.sceneStartFrame + frame;
  const photos = props.photoSlots
    .slice(0, 3)
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));
  const safePhotos = photos.length > 0 ? photos : [""];

  const isLandscape = width > height;
  const minSide = Math.min(width, height);
  const rects = getPanelRects(safePhotos.length, isLandscape);

  const cur = evalPanelKick(globalFrame, fps, context.beatFrames);
  const prev = evalPanelKick(Math.max(0, globalFrame - 1), fps, context.beatFrames);

  const velX = Math.abs(cur.shiftX - prev.shiftX);
  const velScale = Math.abs(cur.scale - prev.scale) * 140;
  const inPeak = cur.dt <= 5;
  const peakFactor = inPeak ? Math.exp(-cur.dt / 2.2) : 0;

  const blurX = inPeak ? Math.min(16, velX * 0.45 + velScale * 0.35) : 0;
  const blurY = inPeak ? Math.min(12, velScale * 0.28) : 0;
  const hasBlur = blurX > 0.4 || blurY > 0.4;

  const t = globalFrame / Math.max(1, fps);
  const bgColor = context.isDarkSurface ? "#111216" : "#F3EFE6";
  const inkColor = context.isDarkSurface ? "#050608" : "#0D0E12";
  const dotColor = context.isDarkSurface ? "rgba(255,255,255,0.14)" : "rgba(13,14,18,0.13)";

  // 48 deterministic radial action speedlines
  const speedlineCount = 48;
  const cx = width / 2;
  const cy = height / 2;
  const outerR = Math.hypot(width, height) * 0.72;

  return (
    <AbsoluteFill style={{ backgroundColor: bgColor, overflow: "hidden" }}>
      {/* SVG Defs: Halftone Pattern + Velocity Directional Blur */}
      <svg
        width={0}
        height={0}
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <pattern
            id={halftoneId}
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(28)"
          >
            <circle cx="4" cy="4" r="2.6" fill={dotColor} />
            <circle cx="11" cy="11" r="1.5" fill={dotColor} />
          </pattern>
          {hasBlur && (
            <filter id={blurId} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={`${blurX.toFixed(2)} ${blurY.toFixed(2)}`}
              />
            </filter>
          )}
        </defs>
      </svg>

      {/* Diagonal Accent Color Slash Backdrop */}
      <div
        style={{
          position: "absolute",
          left: "-20%",
          right: "-20%",
          top: "32%",
          height: "36%",
          backgroundColor: props.accentColor,
          transform: `rotate(${(props.panelAngleDeg * 0.85).toFixed(2)}deg) scaleY(${(1 + 0.14 * cur.impact).toFixed(3)})`,
          opacity: context.isDarkSurface ? 0.92 : 0.88,
          boxShadow: `0 0 60px ${props.accentColor}55`,
          willChange: "transform",
        }}
      />

      {/* Full-Canvas Halftone Pattern Layer */}
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <rect width={width} height={height} fill={`url(#${halftoneId})`} />
      </svg>

      {/* Manga Panels Container */}
      <AbsoluteFill
        style={{
          transform: `rotate(${(props.panelAngleDeg + Math.sin(t * 1.4) * 0.7).toFixed(2)}deg)`,
          willChange: "transform",
        }}
      >
        {safePhotos.map((photoUrl, idx) => {
          const rect = rects[idx];
          const isActivePanel = cur.beatIndex % safePhotos.length === idx;
          const enter = spring({
            frame: Math.max(0, frame - rect.delay),
            fps,
            config: { damping: 13, stiffness: 190, mass: 0.65 },
          });
          const enterScale = interpolate(enter, [0, 1], [1.28, 1]);
          const enterY = interpolate(enter, [0, 1], [idx % 2 === 0 ? -90 : 90, 0]);

          const panelScale = isActivePanel
            ? cur.scale
            : 1.0 + 0.03 * cur.impact;
          const innerTransform = isActivePanel
            ? `translate3d(${cur.shiftX.toFixed(1)}px, ${cur.shiftY.toFixed(1)}px, 0) scale(${panelScale.toFixed(4)}) rotate(${cur.rot.toFixed(2)}deg)`
            : `translate3d(${(Math.sin(t * 1.8 + idx) * 8).toFixed(1)}px, ${(Math.cos(t * 1.5 + idx) * 6).toFixed(1)}px, 0) scale(${(1.04 + 0.04 * cur.impact).toFixed(4)})`;

          const brightness = isActivePanel ? 1 + 0.45 * peakFactor : 0.96;

          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                opacity: Math.min(1, enter * 1.4),
                transform: `translate3d(0, ${enterY.toFixed(1)}px, 0) scale(${enterScale.toFixed(4)}) rotate(${rect.angleOffset}deg)`,
                backgroundColor: "#0D0E12",
                border: `6px solid ${inkColor}`,
                boxShadow: isActivePanel
                  ? `14px 14px 0 ${inkColor}, 0 0 36px ${props.accentColor}66`
                  : `10px 10px 0 ${inkColor}`,
                overflow: "hidden",
                willChange: "transform",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  filter: `brightness(${brightness.toFixed(3)}) contrast(1.16)`,
                }}
              >
                <MotionTile
                  transform={innerTransform}
                  filter={isActivePanel && hasBlur ? `url(#${blurId})` : undefined}
                >
                  {photoUrl ? (
                    <Img
                      src={photoUrl}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        background: `linear-gradient(135deg, ${props.accentColor}, #14151C)`,
                      }}
                    />
                  )}
                </MotionTile>
              </div>

              {/* Subtle Halftone Ink Shading Inside Panel Corner */}
              <svg
                width="100%"
                height="100%"
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: 0.42,
                  mixBlendMode: "multiply",
                  pointerEvents: "none",
                }}
              >
                <rect width="100%" height="100%" fill={`url(#${halftoneId})`} />
              </svg>

              {/* Crisp Inner White Gutter Rim */}
              <div
                style={{
                  position: "absolute",
                  inset: 4,
                  border: "2px solid rgba(255,255,255,0.45)",
                  pointerEvents: "none",
                }}
              />
            </div>
          );
        })}
      </AbsoluteFill>

      {/* Pulsing SVG Action Speedlines on Beat */}
      {props.showSpeedlines && (
        <svg
          width={width}
          height={height}
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            opacity: 0.28 + 0.56 * cur.impact,
          }}
        >
          {Array.from({ length: speedlineCount }).map((_, i) => {
            const angle = (i / speedlineCount) * Math.PI * 2 + (cur.beatIndex % 3) * 0.04;
            const innerWave =
              0.34 + 0.14 * Math.sin(i * 3.7 + Math.floor(frame / 3) * 0.9);
            const innerR =
              minSide * (innerWave - 0.08 * cur.impact);
            const x1 = cx + Math.cos(angle) * innerR;
            const y1 = cy + Math.sin(angle) * innerR;
            const x2 = cx + Math.cos(angle) * outerR;
            const y2 = cy + Math.sin(angle) * outerR;
            const thickness =
              (i % 4 === 0 ? 5.5 : i % 2 === 0 ? 3.2 : 1.8) *
              (1 + 0.55 * cur.impact);
            const strokeColor =
              i % 7 === 0
                ? props.accentColor
                : context.isDarkSurface
                  ? "#FFFFFF"
                  : "#0D0E12";
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={strokeColor}
                strokeWidth={thickness}
                strokeLinecap="round"
                opacity={i % 3 === 0 ? 0.85 : 0.45}
              />
            );
          })}
        </svg>
      )}

      {/* Subtle Exposure Impact Flash on Peak Beat (0-5 frames) */}
      {peakFactor > 0.08 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#FFFFFF",
            opacity: 0.18 * peakFactor,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Bold Impact Comic Typography */}
      {props.words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: Math.round(height * 0.1),
            paddingLeft: Math.round(width * 0.06),
            paddingRight: Math.round(width * 0.06),
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: impactFont || headingFont,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              filter: `drop-shadow(6px 6px 0 ${inkColor})`,
              transform: `rotate(${(-props.panelAngleDeg * 0.35).toFixed(2)}deg) scale(${(1 + 0.06 * cur.impact).toFixed(3)})`,
            }}
          >
            <ActiveWordsRenderer
              words={props.words}
              font="Anton"
              fontSize={Math.round(minSide * 0.092)}
              textColor="#FFFFFF"
              accentColor={props.accentColor}
              highlightStyle="glow"
              textStyle="editorial_shadow"
            />
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
