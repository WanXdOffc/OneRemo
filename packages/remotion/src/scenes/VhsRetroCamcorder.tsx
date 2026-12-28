import React, { useId } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import { computeBeatPhysics, EASING_EXPO_OUT } from "../effects/physics";
import { useCuratedFont } from "../typography/fonts";
import type { SceneVhsRetroCamcorder } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

const EASING_ALIGHT_ATTACK = Easing.bezier(0.05, 0.98, 0.15, 1);

function evaluateHandheldPose(
  globalFrame: number,
  fps: number,
  beatFrames?: number[]
) {
  const beat = computeBeatPhysics(globalFrame, fps, beatFrames);
  const dt = beat.dt;
  const impact = dt <= 26 ? Math.exp(-dt / 4.2) : 0;
  const t = globalFrame / Math.max(1, fps);

  // Organic sinusoidal handheld camcorder drift (zero Math.random)
  const driftX = Math.sin(t * 1.85) * 14 + Math.sin(t * 4.1) * 4.5;
  const driftY = Math.cos(t * 1.55) * 12 + Math.cos(t * 3.4) * 4;
  const driftRot = Math.sin(t * 1.15) * 1.35 + Math.cos(t * 2.7) * 0.45;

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

  const dir = beat.beatIndex % 2 === 0 ? 1 : -1;
  const scale =
    1.04 +
    Math.sin(t * 0.65) * 0.025 +
    (dt <= 3 ? attack3 * 0.08 : rebound * 0.08);
  const x = driftX + Math.sin(dt * 0.5) * 18 * impact * dir;
  const y = driftY + 12 * impact;
  const rot = driftRot + 1.8 * dir * rebound;

  return { x, y, scale, rot, dt, impact };
}

function formatTimecode(frame: number, fps: number): string {
  const safeFps = Math.max(1, Math.round(fps));
  const totalSec = Math.floor(frame / safeFps);
  const ff = frame % safeFps;
  const ss = totalSec % 60;
  const mm = Math.floor(totalSec / 60) % 60;
  const hh = Math.floor(totalSec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}

export const VhsRetroCamcorder: React.FC<{
  props: SceneVhsRetroCamcorder["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const blurFilterId = `vhs-blur-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const vhsFont = useCuratedFont("VT323");
  const monoFont = useCuratedFont("JetBrains Mono");

  const globalFrame = context.sceneStartFrame + frame;
  const photos = props.photoSlots
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));
  const safePhotos = photos.length > 0 ? photos : [""];

  const sortedCuts = [...props.cutFrames].sort((a, b) => a - b);
  let cutIdx = 0;
  for (let i = 0; i < sortedCuts.length; i++) {
    if (frame >= sortedCuts[i]) cutIdx = i;
  }
  const activePhotoUrl = safePhotos[cutIdx % safePhotos.length];
  const cutDt = Math.max(0, frame - (sortedCuts[cutIdx] ?? 0));

  const cur = evaluateHandheldPose(globalFrame, fps, context.beatFrames);
  const prev = evaluateHandheldPose(
    Math.max(0, globalFrame - 1),
    fps,
    context.beatFrames
  );

  const velX = Math.abs(cur.x - prev.x);
  const velY = Math.abs(cur.y - prev.y);
  const velScale = Math.abs(cur.scale - prev.scale) * 120;

  const inPeak = cur.dt <= 5 || cutDt <= 5;
  const peakFactor =
    cur.dt <= 5
      ? Math.exp(-cur.dt / 2.2)
      : cutDt <= 5
        ? Math.exp(-cutDt / 2.2)
        : 0;

  const blurX = inPeak ? Math.min(14, velX * 0.45 + velScale * 0.25) : 0;
  const blurY = inPeak ? Math.min(14, velY * 0.45 + velScale * 0.25) : 0;
  const hasBlur = blurX > 0.4 || blurY > 0.4;

  const intensity = Math.max(0, Math.min(1, props.trackingGlitchIntensity));
  const t = globalFrame / Math.max(1, fps);

  // Deterministic rolling VHS tracking bar + heightened tape jitter on cut/beat
  const trackingYPercent = ((frame * 0.85) % 118) - 9;
  const trackingBandHeight = 5 + intensity * 6;
  const trackingShiftPx =
    (Math.sin(frame * 1.35) * 14 + Math.cos(frame * 2.9) * 8) *
    (intensity * (0.45 + 1.15 * peakFactor));
  const chromaShiftPx = 2.2 * intensity + 5.5 * intensity * peakFactor;

  const brightness = 0.96 + 0.34 * peakFactor;
  const contrast = 1.08 + 0.14 * peakFactor;

  const transformStr = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0) scale(${cur.scale.toFixed(4)}) rotate(${cur.rot.toFixed(2)}deg)`;
  const minSide = Math.min(width, height);
  const padX = Math.round(width * 0.055);
  const padY = Math.round(height * 0.05);
  const bracketSize = Math.round(minSide * 0.048);
  const recOn = !props.showRecBlink || Math.floor(frame / 28) % 2 === 0;
  const zoomNormalized = Math.max(
    0,
    Math.min(1, (cur.scale - 1.0) / 0.16)
  );
  const hudShadow = "0 0 10px rgba(255,255,255,0.45), 2px 2px 0 rgba(0,0,0,0.85)";

  return (
    <AbsoluteFill style={{ backgroundColor: "#08090C", overflow: "hidden" }}>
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
                stdDeviation={`${blurX.toFixed(2)} ${blurY.toFixed(2)}`}
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* Primary VHS Footage inside 3x3 Mirrored MotionTile */}
      <AbsoluteFill
        style={{
          filter: `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(0.88) sepia(0.14)`,
          willChange: "filter",
        }}
      >
        <MotionTile
          transform={transformStr}
          filter={hasBlur ? `url(#${blurFilterId})` : undefined}
        >
          {activePhotoUrl ? (
            <Img
              src={activePhotoUrl}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                background: "linear-gradient(155deg, #1E2538, #0B0D14)",
              }}
            />
          )}
        </MotionTile>
      </AbsoluteFill>

      {/* Soft Analog RGB Chroma Fringe */}
      {chromaShiftPx > 0.3 && activePhotoUrl && (
        <>
          <AbsoluteFill
            style={{
              opacity: 0.22 + 0.22 * peakFactor,
              mixBlendMode: "screen",
              transform: `translate3d(${chromaShiftPx.toFixed(1)}px, 0, 0)`,
              filter: "hue-rotate(-18deg) saturate(2.1)",
              pointerEvents: "none",
              willChange: "transform",
            }}
          >
            <MotionTile transform={transformStr}>
              <Img
                src={activePhotoUrl}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </MotionTile>
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              opacity: 0.2 + 0.2 * peakFactor,
              mixBlendMode: "screen",
              transform: `translate3d(${(-chromaShiftPx).toFixed(1)}px, 0, 0)`,
              filter: "hue-rotate(170deg) saturate(2.1)",
              pointerEvents: "none",
              willChange: "transform",
            }}
          >
            <MotionTile transform={transformStr}>
              <Img
                src={activePhotoUrl}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </MotionTile>
          </AbsoluteFill>
        </>
      )}

      {/* Horizontal VHS Tracking Glitch Band (Deterministic) */}
      {intensity > 0.05 && activePhotoUrl && (
        <AbsoluteFill
          style={{
            clipPath: `inset(${Math.max(0, trackingYPercent).toFixed(1)}% 0% ${Math.max(0, 100 - trackingYPercent - trackingBandHeight).toFixed(1)}% 0%)`,
            transform: `translate3d(${trackingShiftPx.toFixed(1)}px, 0, 0)`,
            filter: `brightness(1.22) contrast(1.3) saturate(1.4)`,
            opacity: 0.85,
            pointerEvents: "none",
            willChange: "transform",
          }}
        >
          <MotionTile transform={transformStr}>
            <Img
              src={activePhotoUrl}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </MotionTile>
          {/* Thin static noise ribbon along bottom of tracking bar */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${Math.max(0, trackingYPercent + trackingBandHeight - 1.2).toFixed(1)}%`,
              height: 4,
              background:
                "repeating-linear-gradient(90deg, rgba(255,255,255,0.65) 0 12px, rgba(0,0,0,0.2) 12px 20px, rgba(92,225,255,0.5) 20px 28px)",
              opacity: 0.45 * intensity,
            }}
          />
        </AbsoluteFill>
      )}

      {/* Bottom Head-Switching Tape Tear */}
      {intensity > 0.1 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.round(10 + intensity * 12),
            background:
              "repeating-linear-gradient(90deg, rgba(255,255,255,0.28) 0 18px, rgba(10,10,14,0.8) 18px 34px)",
            transform: `translate3d(${(Math.sin(t * 28) * 16).toFixed(1)}px, 0, 0)`,
            opacity: 0.55 * intensity,
            pointerEvents: "none",
          }}
        />
      )}

      {/* CRT Scanlines + Lens Vignette */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(0,0,0,0.24) 0px, rgba(0,0,0,0.24) 2px, transparent 2px, transparent 5px)",
          opacity: 0.55,
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0) 48%, rgba(0,0,0,0.72) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Viewfinder Corner Brackets & Center Crosshair */}
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {[
          { top: padY, left: padX, bt: true, bl: true },
          { top: padY, right: padX, bt: true, br: true },
          { bottom: padY, left: padX, bb: true, bl: true },
          { bottom: padY, right: padX, bb: true, br: true },
        ].map((corner, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              top: corner.top,
              bottom: corner.bottom,
              left: corner.left,
              right: corner.right,
              width: bracketSize,
              height: bracketSize,
              borderTop: corner.bt ? "3px solid rgba(255,255,255,0.68)" : undefined,
              borderBottom: corner.bb ? "3px solid rgba(255,255,255,0.68)" : undefined,
              borderLeft: corner.bl ? "3px solid rgba(255,255,255,0.68)" : undefined,
              borderRight: corner.br ? "3px solid rgba(255,255,255,0.68)" : undefined,
              filter: "drop-shadow(0 0 6px rgba(255,255,255,0.3))",
            }}
          />
        ))}

        {/* Center Reticle */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 34,
            height: 34,
            transform: `translate3d(-50%, -50%, 0) scale(${(1 + 0.14 * cur.impact).toFixed(3)})`,
            opacity: 0.45,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: "50%",
              height: 2,
              backgroundColor: "#FFFFFF",
              transform: "translateY(-50%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: "50%",
              width: 2,
              backgroundColor: "#FFFFFF",
              transform: "translateX(-50%)",
            }}
          />
        </div>
      </AbsoluteFill>

      {/* Authentic Handycam HUD Overlay */}
      <AbsoluteFill
        style={{
          padding: `${padY + 18}px ${padX + 20}px`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          pointerEvents: "none",
          color: "#F3F5F8",
        }}
      >
        {/* Top Row: REC + Cam Label | Battery */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: Math.round(minSide * 0.02),
                  height: Math.round(minSide * 0.02),
                  borderRadius: "50%",
                  backgroundColor: "#FF2A2A",
                  opacity: recOn ? 1 : 0.12,
                  boxShadow: recOn ? "0 0 14px #FF2A2A" : "none",
                }}
              />
              <span
                style={{
                  fontFamily: vhsFont,
                  fontSize: Math.round(minSide * 0.048),
                  letterSpacing: "0.08em",
                  lineHeight: 1,
                  textShadow: hudShadow,
                }}
              >
                REC
              </span>
            </div>
            <span
              style={{
                fontFamily: monoFont,
                fontSize: Math.round(minSide * 0.021),
                letterSpacing: "0.1em",
                color: "rgba(243,245,248,0.82)",
                textShadow: hudShadow,
              }}
            >
              {props.camLabel}
            </span>
          </div>

          {/* Battery & Tape Status */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <div
                style={{
                  width: Math.round(minSide * 0.064),
                  height: Math.round(minSide * 0.03),
                  border: "2.5px solid #F3F5F8",
                  padding: 3,
                  display: "flex",
                  gap: 3,
                  boxShadow: "0 0 8px rgba(0,0,0,0.7)",
                }}
              >
                {[0, 1, 2, 3].map((seg) => (
                  <div
                    key={seg}
                    style={{
                      flex: 1,
                      backgroundColor:
                        seg < 3 ? "#F3F5F8" : "rgba(243,245,248,0.22)",
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  width: 5,
                  height: Math.round(minSide * 0.014),
                  backgroundColor: "#F3F5F8",
                }}
              />
            </div>
            <span
              style={{
                fontFamily: monoFont,
                fontSize: Math.round(minSide * 0.018),
                letterSpacing: "0.08em",
                color: "rgba(243,245,248,0.75)",
                textShadow: hudShadow,
              }}
            >
              PLAY ► HI-FI
            </span>
          </div>
        </div>

        {/* Bottom Row: Timecode + Zoom Bar | Date Stamp */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Zoom Indicator W [===|---] T */}
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                style={{
                  fontFamily: monoFont,
                  fontSize: Math.round(minSide * 0.019),
                  textShadow: hudShadow,
                }}
              >
                W
              </span>
              <div
                style={{
                  width: Math.round(minSide * 0.14),
                  height: 8,
                  border: "1.5px solid rgba(255,255,255,0.75)",
                  backgroundColor: "rgba(0,0,0,0.45)",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${Math.round(25 + zoomNormalized * 65)}%`,
                    backgroundColor: "#F3F5F8",
                  }}
                />
              </div>
              <span
                style={{
                  fontFamily: monoFont,
                  fontSize: Math.round(minSide * 0.019),
                  textShadow: hudShadow,
                }}
              >
                T
              </span>
            </div>

            <span
              style={{
                fontFamily: vhsFont,
                fontSize: Math.round(minSide * 0.048),
                letterSpacing: "0.06em",
                lineHeight: 1,
                textShadow: hudShadow,
              }}
            >
              {formatTimecode(globalFrame, fps)}
            </span>
          </div>

          <span
            style={{
              fontFamily: vhsFont,
              fontSize: Math.round(minSide * 0.048),
              letterSpacing: "0.07em",
              lineHeight: 1,
              color: "#FFE39A",
              textShadow:
                "0 0 12px rgba(255, 200, 87, 0.55), 2px 2px 0 rgba(0,0,0,0.9)",
            }}
          >
            {props.dateStamp}
          </span>
        </div>
      </AbsoluteFill>

      {/* Optional Timed Lyrics / Caption Overlay */}
      {props.words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: Math.round(height * 0.17),
            paddingLeft: Math.round(width * 0.08),
            paddingRight: Math.round(width * 0.08),
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={props.words}
            font={context.theme.fontHeading}
            fontSize={Math.round(minSide * 0.064)}
            textColor="#FFFFFF"
            accentColor={context.theme.accentColor}
            highlightStyle="glow"
            textStyle="editorial_shadow"
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
