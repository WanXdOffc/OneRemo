import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer } from "../effects/KineticText";
import { computeBeatPhysics, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneKinetic3DGridStage } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

interface MoodConfig {
  bg: string;
  gridColor: string;
  accent: string;
  tileColor: string;
  glow: string;
}

const GRID_MOODS: Record<
  SceneKinetic3DGridStage["props"]["gridMood"],
  MoodConfig
> = {
  cyber_blue: {
    bg: "#071022",
    gridColor: "rgba(92, 225, 255, 0.34)",
    accent: "#5CE1FF",
    tileColor: "#2563EB",
    glow: "rgba(92, 225, 255, 0.30)",
  },
  aggressive_red: {
    bg: "#260508",
    gridColor: "rgba(255, 36, 56, 0.42)",
    accent: "#FF2438",
    tileColor: "#FF2438",
    glow: "rgba(255, 36, 56, 0.38)",
  },
  mono_obsidian: {
    bg: "#07080A",
    gridColor: "rgba(255, 255, 255, 0.22)",
    accent: "#F8FAFC",
    tileColor: "#E2E8F0",
    glow: "rgba(255, 255, 255, 0.22)",
  },
  acid_lime: {
    bg: "#090C07",
    gridColor: "rgba(230, 255, 42, 0.36)",
    accent: "#E6FF2A",
    tileColor: "#E6FF2A",
    glow: "rgba(230, 255, 42, 0.34)",
  },
};

export const Kinetic3DGridStage: React.FC<{
  props: SceneKinetic3DGridStage["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const monoFont = useCuratedFont("JetBrains Mono");
  const displayFont = useCuratedFont(context.theme.fontHeading);

  const mood = GRID_MOODS[props.gridMood] ?? GRID_MOODS.cyber_blue;
  const globalFrame = context.sceneStartFrame + frame;
  const beat = computeBeatPhysics(globalFrame, fps, context.beatFrames);
  const beatImpact = beat.dt <= 20 ? Math.exp(-beat.dt / 4.2) : 0;
  const minSide = Math.min(width, height);
  const t = frame / Math.max(1, fps);

  // Continuous scrolling 3D perspective floor grid
  const floorScroll = (frame * 3.8) % 64;

  // Check deterministic RGB scanline glitch window (0–14f after any rgbGlitchFrame)
  const glitchDt = (props.rgbGlitchFrames ?? [])
    .filter((gf) => frame >= gf && frame <= gf + 14)
    .map((gf) => frame - gf)[0];
  const isGlitching = glitchDt !== undefined;
  const glitchAmp = isGlitching
    ? Math.exp(-glitchDt / 5.5) * Math.sin(glitchDt * 1.9 + 0.4)
    : 0;

  // 3x3 3D glowing tile wall assembly animation
  const tileAssemble = spring({
    frame,
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });

  // High-speed background marquee scroll
  const marqueeOffset = (frame * 9) % 1200;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: mood.bg,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Atmospheric Radial Bloom */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 68% 54% at 50% 45%, ${mood.glow} 0%, rgba(0,0,0,0) 68%)`,
          opacity: 0.72 + beatImpact * 0.28,
          pointerEvents: "none",
        }}
      />

      {/* Scrolling 3D Perspective Floor Grid */}
      {props.showFloorGrid && (
        <div
          style={{
            position: "absolute",
            left: "-30%",
            right: "-30%",
            bottom: "-12%",
            height: "52%",
            perspective: 600,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "150%",
              transformOrigin: "center top",
              transform: "rotateX(76deg)",
              backgroundImage: `
                linear-gradient(to right, ${mood.gridColor} 1.5px, transparent 1.5px),
                linear-gradient(to bottom, ${mood.gridColor} 1.5px, transparent 1.5px)
              `,
              backgroundSize: "64px 64px",
              backgroundPosition: `0px ${floorScroll.toFixed(1)}px`,
              maskImage:
                "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.95) 38%, rgba(0,0,0,0.6) 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.95) 38%, rgba(0,0,0,0.6) 100%)",
            }}
          />
        </div>
      )}

      {/* Optional Background Fast-Scrolling Marquee Ticker */}
      {props.marqueeText && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 28,
            opacity: 0.16,
            pointerEvents: "none",
            overflow: "hidden",
          }}
        >
          {[1, -1].map((dir, rowIdx) => (
            <div
              key={rowIdx}
              style={{
                whiteSpace: "nowrap",
                fontFamily: displayFont,
                fontSize: Math.round(minSide * 0.11),
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: mood.accent,
                transform: `translate3d(${((dir * -marqueeOffset) % 900).toFixed(1)}px, 0, 0)`,
                willChange: "transform",
              }}
            >
              {Array.from({ length: 6 })
                .map(() => `${props.marqueeText}  •  `)
                .join("")}
            </div>
          ))}
        </div>
      )}

      {/* Optional 3x3 Glowing 3D Tiles Matrix */}
      {props.showRedTiles3D && (
        <div
          style={{
            position: "absolute",
            perspective: 900,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 14,
              width: Math.round(minSide * 0.48),
              height: Math.round(minSide * 0.48),
              transform: `rotateX(${(16 + Math.sin(t * 1.4) * 6).toFixed(1)}deg) rotateY(${(-14 + Math.cos(t * 1.2) * 8).toFixed(1)}deg) scale(${(0.88 + tileAssemble * 0.12 + beatImpact * 0.08).toFixed(4)})`,
              willChange: "transform",
            }}
          >
            {Array.from({ length: 9 }).map((_, idx) => {
              const spread = (1 - tileAssemble) * 140;
              const col = (idx % 3) - 1;
              const row = Math.floor(idx / 3) - 1;
              return (
                <div
                  key={idx}
                  style={{
                    borderRadius: 10,
                    backgroundColor: mood.tileColor,
                    boxShadow: `0 0 28px ${mood.tileColor}AA`,
                    opacity: 0.34 + beatImpact * 0.32,
                    transform: `translate3d(${(col * spread).toFixed(1)}px, ${(row * spread).toFixed(1)}px, 0)`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Micro-HUD Parallax Frame Details */}
      <div
        style={{
          position: "absolute",
          inset: 38,
          border: `1px solid ${mood.gridColor}`,
          pointerEvents: "none",
          transform: `translate3d(${(Math.sin(t * 0.9) * 6).toFixed(1)}px, ${(Math.cos(t * 0.8) * 5).toFixed(1)}px, 0)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 16,
            left: 20,
            fontFamily: monoFont,
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: "0.16em",
            color: mood.accent,
            opacity: 0.82,
          }}
        >
          {props.hudCode || "01 / 08"}
        </div>
        <div
          style={{
            position: "absolute",
            top: 16,
            right: 20,
            fontFamily: monoFont,
            fontSize: 16,
            color: mood.accent,
            opacity: 0.65,
          }}
        >
          {"{ 60FPS }"}
        </div>
      </div>

      {/* Main Neon-Bloom Kinetic Typography + Deterministic RGB Scanline Tear */}
      <div
        style={{
          position: "relative",
          zIndex: 20,
          width: "86%",
          transform: `scale(${(1 + beatImpact * 0.05).toFixed(4)})`,
          willChange: "transform",
        }}
      >
        <ActiveWordsRenderer
          words={props.words}
          font={context.theme.fontHeading}
          fontSize={Math.round(minSide * 0.092)}
          textColor="#FFFFFF"
          accentColor={mood.accent}
          highlightStyle="glow"
          textStyle="neon_bloom"
        />

        {isGlitching && Math.abs(glitchAmp) > 0.05 && (
          <>
            <div
              style={{
                position: "absolute",
                inset: 0,
                clipPath: "inset(16% 0 56% 0)",
                transform: `translate3d(${(glitchAmp * 34).toFixed(1)}px, 0, 0)`,
                opacity: 0.72,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            >
              <ActiveWordsRenderer
                words={props.words}
                font={context.theme.fontHeading}
                fontSize={Math.round(minSide * 0.092)}
                textColor="#00E8FF"
                accentColor="#00E8FF"
                highlightStyle="text"
              />
            </div>
            <div
              style={{
                position: "absolute",
                inset: 0,
                clipPath: "inset(54% 0 14% 0)",
                transform: `translate3d(${(-glitchAmp * 34).toFixed(1)}px, 0, 0)`,
                opacity: 0.72,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            >
              <ActiveWordsRenderer
                words={props.words}
                font={context.theme.fontHeading}
                fontSize={Math.round(minSide * 0.092)}
                textColor="#FF244C"
                accentColor="#FF244C"
                highlightStyle="text"
              />
            </div>
          </>
        )}
      </div>
    </AbsoluteFill>
  );
};
