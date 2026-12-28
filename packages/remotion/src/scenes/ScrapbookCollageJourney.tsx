import React, { useId, useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useCuratedFont } from "../effects/KineticText";
import type { SceneScrapbookCollageJourney } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

const EASING_EDITORIAL = Easing.bezier(0.22, 1, 0.36, 1);

const CANVAS_SIZE = 2200;

interface PaperPalette {
  bg: string;
  vignette: string;
  swatchA: string;
  swatchB: string;
  gridDot: string;
  tapeBg: string;
  grainOpacity: number;
}

const PAPER_PALETTES: Record<
  SceneScrapbookCollageJourney["props"]["paperStyle"],
  PaperPalette
> = {
  warm_cream: {
    bg: "#EFE7D8",
    vignette: "rgba(96, 74, 48, 0.22)",
    swatchA: "#E5D8C3",
    swatchB: "#F7F1E5",
    gridDot: "rgba(70, 56, 42, 0.10)",
    tapeBg: "rgba(232, 214, 178, 0.72)",
    grainOpacity: 0.22,
  },
  linen_beige: {
    bg: "#E9E2D4",
    vignette: "rgba(74, 62, 48, 0.20)",
    swatchA: "#DDD3C0",
    swatchB: "#F4EFE6",
    gridDot: "rgba(62, 52, 40, 0.11)",
    tapeBg: "rgba(220, 206, 180, 0.70)",
    grainOpacity: 0.26,
  },
  vintage_kraft: {
    bg: "#D5BFA0",
    vignette: "rgba(78, 52, 26, 0.28)",
    swatchA: "#C5AB87",
    swatchB: "#EAE0CF",
    gridDot: "rgba(68, 44, 22, 0.12)",
    tapeBg: "rgba(244, 234, 214, 0.65)",
    grainOpacity: 0.3,
  },
  charcoal_paper: {
    bg: "#1F1D1B",
    vignette: "rgba(0, 0, 0, 0.45)",
    swatchA: "#2B2724",
    swatchB: "#36312D",
    gridDot: "rgba(240, 232, 218, 0.08)",
    tapeBg: "rgba(218, 202, 174, 0.35)",
    grainOpacity: 0.22,
  },
};

interface StopNode {
  x: number;
  y: number;
  tiltDeg: number;
  camRotateDeg: number;
  atFrame: number;
  text: string;
  highlight: boolean;
}

function buildOrganicNodes(
  words: SceneScrapbookCollageJourney["props"]["words"],
  wordSlotIds: string[] | undefined,
  textSlots: Record<string, string>
): StopNode[] {
  const count = Math.max(1, words.length);
  // Distribute stops along a flowing serpentine scrapbook path inside [380..1820]
  return words.map((w, idx) => {
    const t = count === 1 ? 0.5 : idx / (count - 1);
    const colWave = Math.sin(idx * 1.45 + 0.5) * 340 + (idx % 2 === 0 ? -120 : 140);
    const x = Math.round(CANVAS_SIZE / 2 + colWave);
    const y = Math.round(380 + t * 1440 + Math.cos(idx * 1.9) * 55);
    const tiltDeg =
      w.tiltDeg !== 0
        ? w.tiltDeg
        : idx % 3 === 0
          ? -3.5
          : idx % 3 === 1
            ? 2.8
            : -1.8;
    const camRotateDeg = Math.sin(idx * 1.15) * 3.2;

    const slotKey = wordSlotIds?.[idx];
    const resolvedText =
      (slotKey && textSlots[slotKey]) ? textSlots[slotKey] : w.text;

    return {
      x,
      y,
      tiltDeg,
      camRotateDeg,
      atFrame: w.atFrame,
      text: resolvedText,
      highlight: Boolean(w.highlight),
    };
  });
}

function buildSmoothPath(nodes: StopNode[]): { d: string; approxLength: number } {
  if (nodes.length === 0) return { d: "", approxLength: 1 };
  if (nodes.length === 1) {
    const n = nodes[0];
    return {
      d: `M ${n.x - 160} ${n.y - 60} Q ${n.x - 60} ${n.y - 90} ${n.x} ${n.y}`,
      approxLength: 220,
    };
  }

  let d = `M ${nodes[0].x} ${nodes[0].y}`;
  let totalLen = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const midY = (a.y + b.y) / 2;
    const ctrlOffset = i % 2 === 0 ? 130 : -130;
    const cx1 = a.x + ctrlOffset;
    const cy1 = midY;
    const cx2 = b.x - ctrlOffset;
    const cy2 = midY;
    d += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${b.x} ${b.y}`;
    totalLen += Math.hypot(b.x - a.x, b.y - a.y) * 1.28;
  }
  return { d, approxLength: Math.max(100, totalLen) };
}

export const ScrapbookCollageJourney: React.FC<{
  props: SceneScrapbookCollageJourney["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const rawId = useId();
  const grainId = `paper-grain-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const palette = PAPER_PALETTES[props.paperStyle] ?? PAPER_PALETTES.warm_cream;
  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const sceneDur = Math.max(30, context.sceneDurationInFrames);

  const nodes = useMemo(
    () => buildOrganicNodes(props.words, props.wordSlotIds, context.slots.texts),
    [props.words, props.wordSlotIds, context.slots.texts]
  );

  const { d: pathD, approxLength } = useMemo(
    () => buildSmoothPath(nodes),
    [nodes]
  );

  // Determine smooth camera focus gliding from node i -> node i+1 following atFrame
  const zoomOutStart = props.showZoomOutFinale
    ? Math.max(
        nodes[nodes.length - 1].atFrame + 24,
        Math.round(sceneDur * 0.8)
      )
    : sceneDur + 60;

  // Compute interpolated camera target in canvas coordinates
  let camX = nodes[0].x;
  let camY = nodes[0].y;
  let camRot = nodes[0].camRotateDeg;
  let pathProgress = nodes.length === 1 ? 1 : 0;

  if (nodes.length > 1) {
    let segIdx = 0;
    for (let i = 0; i < nodes.length - 1; i++) {
      if (frame >= nodes[i].atFrame) {
        segIdx = i;
      }
    }
    const cur = nodes[segIdx];
    const nxt = nodes[segIdx + 1];
    // Move camera smoothly over ~24 frames leading into / starting at next stop
    const glideDuration = Math.min(
      28,
      Math.max(14, Math.round((nxt.atFrame - cur.atFrame) * 0.55))
    );
    const glideStart = Math.max(cur.atFrame + 6, nxt.atFrame - Math.round(glideDuration * 0.35));
    const u = interpolate(frame, [glideStart, glideStart + glideDuration], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: EASING_EDITORIAL,
    });

    camX = interpolate(u, [0, 1], [cur.x, nxt.x]);
    camY = interpolate(u, [0, 1], [cur.y, nxt.y]);
    camRot = interpolate(u, [0, 1], [cur.camRotateDeg, nxt.camRotateDeg]);

    const segBase = segIdx / (nodes.length - 1);
    const segStep = 1 / (nodes.length - 1);
    pathProgress = Math.min(1, Math.max(0.05, segBase + u * segStep));
  }

  // Smooth zoom-out finale revealing the whole collage board
  const finaleProgress = props.showZoomOutFinale
    ? interpolate(frame, [zoomOutStart, sceneDur - 4], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: EASING_EDITORIAL,
      })
    : 0;

  const baseScale = width >= height ? 1.16 : 1.08;
  const finaleScale = Math.min(width / 1780, height / 1780);
  const camScale = interpolate(finaleProgress, [0, 1], [baseScale, finaleScale]);

  const finalTargetX = interpolate(finaleProgress, [0, 1], [camX, CANVAS_SIZE / 2]);
  const finalTargetY = interpolate(finaleProgress, [0, 1], [camY, CANVAS_SIZE / 2]);
  const finalRot = interpolate(finaleProgress, [0, 1], [camRot, 0]);

  // Subtle organic camera breathing (sinusoidal, zero random jitter)
  const driftX = Math.sin(frame / 42) * 8 * (1 - finaleProgress * 0.6);
  const driftY = Math.cos(frame / 50) * 6 * (1 - finaleProgress * 0.6);

  // Translate virtual 2200x2200 canvas so (finalTargetX, finalTargetY) lands at screen center
  const offsetX = width / 2 - finalTargetX + driftX;
  const offsetY = height / 2 - finalTargetY + driftY;

  const dashOffset = Math.max(0, approxLength * (1 - pathProgress));

  // Resolve optional mini collage photos & stickers
  const photoUrls = (props.photoSlots ?? [])
    .map((slotId) => context.slots.photos[slotId])
    .filter((u): u is string => Boolean(u));
  const stickerUrls = (props.stickerAssetSlots ?? [])
    .map((slotId) => context.slots.assets[slotId])
    .filter((u): u is string => Boolean(u));

  // Soft moving sunlight wash
  const lightShiftX = Math.sin(frame / 75) * 90;

  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg, overflow: "hidden" }}>
      {/* Tactile SVG Paper Grain Filter */}
      <svg
        width={0}
        height={0}
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <filter id={grainId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.72"
              numOctaves={3}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Virtual 2200x2200 Scrapbook Canvas */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: CANVAS_SIZE,
          height: CANVAS_SIZE,
          transformOrigin: `${finalTargetX.toFixed(1)}px ${finalTargetY.toFixed(1)}px`,
          transform: `translate3d(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px, 0) scale(${camScale.toFixed(4)}) rotate(${finalRot.toFixed(2)}deg)`,
          willChange: "transform",
          backgroundImage: `radial-gradient(${palette.gridDot} 1.6px, transparent 1.6px)`,
          backgroundSize: "34px 34px",
        }}
      >
        {/* Background Vintage Collage Paper Cutouts & Ruled Note Swatches */}
        {nodes.map((node, i) => {
          const isEven = i % 2 === 0;
          const swatchW = isEven ? 340 : 290;
          const swatchH = isEven ? 185 : 215;
          const sx = node.x + (isEven ? -230 : 120);
          const sy = node.y + (isEven ? -110 : -75);
          const rot = isEven ? -5.5 : 4.8;

          return (
            <div
              key={`swatch-${i}`}
              style={{
                position: "absolute",
                left: sx,
                top: sy,
                width: swatchW,
                height: swatchH,
                backgroundColor: isEven ? palette.swatchA : palette.swatchB,
                transform: `rotate(${rot}deg)`,
                boxShadow: "0 10px 26px rgba(32, 22, 12, 0.11)",
                border: "1px solid rgba(60, 48, 36, 0.08)",
                overflow: "hidden",
                padding: 18,
              }}
            >
              {/* Faint editorial notebook / newsprint lines */}
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  backgroundImage:
                    "repeating-linear-gradient(to bottom, transparent, transparent 20px, rgba(64,52,40,0.09) 21px)",
                  opacity: 0.75,
                }}
              />
              {/* Washi masking tape strip */}
              <div
                style={{
                  position: "absolute",
                  top: -10,
                  left: "34%",
                  width: 82,
                  height: 22,
                  backgroundColor: palette.tapeBg,
                  transform: `rotate(${isEven ? 3 : -4}deg)`,
                  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
                }}
              />
            </div>
          );
        })}

        {/* Animated Continuous Hand-Drawn SVG Connector Path */}
        <svg
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
          style={{ position: "absolute", inset: 0, overflow: "visible" }}
        >
          <path
            d={pathD}
            fill="none"
            stroke={props.lineColor}
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={approxLength}
            strokeDashoffset={dashOffset}
            opacity={0.78}
          />
          {nodes.map((node, i) => {
            const dotAppear = spring({
              frame: Math.max(0, frame - Math.max(0, node.atFrame - 6)),
              fps,
              config: { damping: 14, stiffness: 170, mass: 0.55 },
            });
            return (
              <circle
                key={`dot-${i}`}
                cx={node.x}
                cy={node.y}
                r={7 * dotAppear}
                fill={props.lineColor}
                opacity={0.85}
              />
            );
          })}
        </svg>

        {/* Optional Mini Pinned Scrapbook Photos Beside Stops */}
        {photoUrls.map((url, pIdx) => {
          const anchor = nodes[pIdx % nodes.length];
          const side = pIdx % 2 === 0 ? 1 : -1;
          const px = anchor.x + side * 265;
          const py = anchor.y - 105 + (pIdx % 3) * 28;
          const appear = spring({
            frame: Math.max(0, frame - Math.max(0, anchor.atFrame - 4)),
            fps,
            config: { damping: 15, stiffness: 150, mass: 0.7 },
          });
          const photoTilt = side * 6.5;

          return (
            <div
              key={`scrap-photo-${pIdx}`}
              style={{
                position: "absolute",
                left: px - 105,
                top: py - 125,
                width: 210,
                padding: "12px 12px 34px 12px",
                backgroundColor: "#FCF9F2",
                boxShadow: "0 18px 38px rgba(34, 24, 14, 0.22)",
                transform: `scale(${(0.76 + appear * 0.24).toFixed(4)}) rotate(${photoTilt}deg)`,
                opacity: appear,
                willChange: "transform, opacity",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: -12,
                  left: "50%",
                  width: 72,
                  height: 22,
                  marginLeft: -36,
                  backgroundColor: palette.tapeBg,
                  transform: `rotate(${-side * 4}deg)`,
                }}
              />
              <div
                style={{
                  width: "100%",
                  height: 195,
                  overflow: "hidden",
                  backgroundColor: "#DDD6C8",
                }}
              >
                <Img
                  src={url}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              </div>
            </div>
          );
        })}

        {/* Optional User Stickers */}
        {stickerUrls.map((url, sIdx) => {
          const anchor = nodes[(sIdx * 2 + 1) % nodes.length];
          const sx = anchor.x + (sIdx % 2 === 0 ? -240 : 210);
          const sy = anchor.y + 92;
          const appear = spring({
            frame: Math.max(0, frame - anchor.atFrame),
            fps,
            config: { damping: 13, stiffness: 165, mass: 0.6 },
          });
          return (
            <Img
              key={`sticker-${sIdx}`}
              src={url}
              style={{
                position: "absolute",
                left: sx - 55,
                top: sy - 55,
                width: 110,
                height: 110,
                objectFit: "contain",
                opacity: appear,
                transform: `scale(${(0.6 + appear * 0.4).toFixed(3)}) rotate(${sIdx % 2 === 0 ? -9 : 8}deg)`,
                filter: "drop-shadow(0 8px 16px rgba(20,14,8,0.22))",
              }}
            />
          );
        })}

        {/* Lyric / Text Pill Tags at Each Stop */}
        {nodes.map((node, idx) => {
          const localFrame = frame - node.atFrame;
          const pop = spring({
            frame: Math.max(0, localFrame),
            fps,
            config: { damping: 14, stiffness: 165, mass: 0.62 },
          });
          const visible = localFrame >= -4;
          const yLift = interpolate(pop, [0, 1], [28, 0]);
          const scale = interpolate(pop, [0, 1], [0.82, 1]);
          const isHighlight = node.highlight;

          return (
            <div
              key={`stop-${idx}`}
              style={{
                position: "absolute",
                left: node.x,
                top: node.y,
                transform: `translate3d(-50%, -50%, 0) translate3d(0, ${yLift.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${node.tiltDeg}deg)`,
                opacity: visible ? pop : 0,
                willChange: "transform, opacity",
              }}
            >
              <div
                style={{
                  padding: isHighlight ? "20px 38px" : "16px 32px",
                  borderRadius: 999,
                  backgroundColor: isHighlight
                    ? context.theme.accentColor
                    : props.pillBgColor,
                  color: isHighlight ? "#FFFFFF" : props.pillTextColor,
                  border: isHighlight
                    ? "1px solid rgba(255,255,255,0.25)"
                    : "1px solid rgba(58, 46, 34, 0.14)",
                  boxShadow:
                    "0 14px 32px rgba(34, 24, 14, 0.18), 0 2px 6px rgba(34, 24, 14, 0.08)",
                  fontFamily: isHighlight ? headingFont : bodyFont,
                  fontSize: isHighlight ? 46 : 38,
                  fontWeight: isHighlight ? 700 : 600,
                  letterSpacing: "-0.02em",
                  whiteSpace: "nowrap",
                  lineHeight: 1.15,
                }}
              >
                {node.text}
              </div>
            </div>
          );
        })}
      </div>

      {/* Subtle Paper Grain Texture Layer */}
      <AbsoluteFill
        style={{
          filter: `url(#${grainId})`,
          opacity: palette.grainOpacity,
          mixBlendMode: "multiply",
          pointerEvents: "none",
        }}
      />

      {/* Warm Soft Daylight Gradient + Edge Vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at ${52 + lightShiftX / 15}% 28%, rgba(255,248,232,0.32) 0%, rgba(255,248,232,0) 58%), radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 52%, ${palette.vignette} 100%)`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
