import React, { useId } from "react";
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { EASING_EXPO_OUT } from "./physics";

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

function resolveAssetSrc(url: string): string {
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return url;
  }
  return staticFile(url.startsWith("/") ? url.slice(1) : url);
}

// =============================================================================
// 1. PencilScribbleAction — Real-time animated pencil drawing zig-zag scribble
// =============================================================================

export interface PencilScribbleActionProps {
  /** Frame when drawing begins (relative to current Sequence) */
  startFrame?: number;
  /** Duration in frames to draw the full zig-zag path */
  durationFrames?: number;
  /** Cross-out over a word/stamp or zig-zag underline beneath it */
  mode?: "cross_out" | "underline_zigzag";
  width?: number;
  height?: number;
  strokeColor?: string;
  strokeWidth?: number;
  /** Optional custom pencil PNG/SVG asset URL (falls back to built-in vector pencil) */
  pencilAssetUrl?: string;
  pencilScale?: number;
  style?: React.CSSProperties;
}

interface Point2D {
  x: number;
  y: number;
}

function buildScribblePoints(
  mode: "cross_out" | "underline_zigzag",
  w: number,
  h: number
): Point2D[] {
  if (mode === "underline_zigzag") {
    const baseY = h * 0.72;
    const amp = Math.max(8, h * 0.14);
    return [
      { x: w * 0.04, y: baseY + amp * 0.4 },
      { x: w * 0.22, y: baseY - amp * 0.7 },
      { x: w * 0.42, y: baseY + amp * 0.65 },
      { x: w * 0.64, y: baseY - amp * 0.6 },
      { x: w * 0.84, y: baseY + amp * 0.55 },
      { x: w * 0.97, y: baseY - amp * 0.35 },
      { x: w * 0.14, y: baseY + amp * 0.95 },
      { x: w * 0.92, y: baseY + amp * 0.75 },
    ];
  }
  // Aggressive diagonal back-and-forth cross-out over a word/stamp
  return [
    { x: w * 0.04, y: h * 0.76 },
    { x: w * 0.26, y: h * 0.16 },
    { x: w * 0.36, y: h * 0.84 },
    { x: w * 0.58, y: h * 0.14 },
    { x: w * 0.68, y: h * 0.86 },
    { x: w * 0.92, y: h * 0.18 },
    { x: w * 0.96, y: h * 0.72 },
  ];
}

function samplePolylineAtProgress(
  points: Point2D[],
  progress: number
): { x: number; y: number; totalLen: number; pathD: string } {
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y
    );
    segLens.push(d);
    totalLen += d;
  }

  const pathD = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const targetDist = Math.max(0, Math.min(1, progress)) * totalLen;
  let accum = 0;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (accum + len >= targetDist || i === segLens.length - 1) {
      const localT = len > 0.001 ? Math.max(0, Math.min(1, (targetDist - accum) / len)) : 1;
      const p0 = points[i];
      const p1 = points[i + 1];
      return {
        x: p0.x + (p1.x - p0.x) * localT,
        y: p0.y + (p1.y - p0.y) * localT,
        totalLen,
        pathD,
      };
    }
    accum += len;
  }

  const last = points[points.length - 1];
  return { x: last.x, y: last.y, totalLen, pathD };
}

export const PencilScribbleAction: React.FC<PencilScribbleActionProps> = ({
  startFrame = 0,
  durationFrames = 26,
  mode = "cross_out",
  width = 420,
  height = 140,
  strokeColor = "#E63946",
  strokeWidth = 10,
  pencilAssetUrl,
  pencilScale = 1,
  style,
}) => {
  const frame = useCurrentFrame();
  const localFrame = frame - startFrame;
  const enterLead = 8;

  if (localFrame < -enterLead) {
    return null;
  }

  const points = buildScribblePoints(mode, width, height);
  const drawProgress = interpolate(localFrame, [0, durationFrames], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const { x: tipX, y: tipY, totalLen, pathD } = samplePolylineAtProgress(
    points,
    drawProgress
  );

  // Pencil swoops in smoothly before frame 0 and lifts away after finishing
  const pencilEnter = interpolate(localFrame, [-enterLead, 0], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pencilExit = interpolate(
    localFrame,
    [durationFrames + 4, durationFrames + 16],
    [0, 1],
    {
      easing: EASING_EXPO_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const pencilOpacity = pencilEnter * (1 - pencilExit);
  const isUnderline = mode === "underline_zigzag";
  // For underline mode, tilt pencil body DOWN-RIGHT (+24deg) so it never covers text above the baseline
  const basePencilAngle = isUnderline ? 24 : -32;
  const liftOffsetX = (1 - pencilEnter) * 90 + pencilExit * 110;
  const liftOffsetY =
    (isUnderline ? 1 : -1) * ((1 - pencilEnter) * 56 + pencilExit * 72);
  const wristRockDeg =
    localFrame >= 0 && localFrame <= durationFrames
      ? Math.sin(drawProgress * Math.PI * 10) * 5.5
      : 0;

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        pointerEvents: "none",
        ...style,
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ overflow: "visible", display: "block" }}
      >
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={totalLen}
          strokeDashoffset={totalLen * (1 - drawProgress)}
          opacity={0.94}
        />
      </svg>

      {pencilOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            left: tipX,
            top: tipY,
            transform: `translate3d(${liftOffsetX.toFixed(1)}px, ${liftOffsetY.toFixed(1)}px, 0) rotate(${(basePencilAngle + wristRockDeg).toFixed(2)}deg) scale(${pencilScale.toFixed(3)})`,
            transformOrigin: "0px 0px",
            opacity: pencilOpacity,
            filter: "drop-shadow(6px 12px 10px rgba(0, 0, 0, 0.34))",
            willChange: "transform, opacity",
          }}
        >
          {pencilAssetUrl ? (
            <Img
              src={resolveAssetSrc(pencilAssetUrl)}
              style={{
                width: 148,
                height: "auto",
                transform: "translate3d(-8px, -132px, 0)",
                display: "block",
              }}
            />
          ) : (
            /* Crisp built-in editorial wooden pencil with graphite tip anchored at (0, 0) */
            <svg
              width={160}
              height={46}
              viewBox="0 0 160 46"
              style={{
                overflow: "visible",
                transform: "translate3d(0px, -23px, 0)",
                display: "block",
              }}
            >
              {/* Wood sharpened cone */}
              <polygon
                points="0,23 30,9 30,37"
                fill="#F2D0A4"
                stroke="#181512"
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
              {/* Graphite tip */}
              <polygon points="0,23 11,17.8 11,28.2" fill="#232226" />
              {/* Main hexagonal yellow body */}
              <rect
                x={30}
                y={9}
                width={94}
                height={28}
                fill="#FFCA3A"
                stroke="#181512"
                strokeWidth={2.5}
              />
              <rect x={30} y={17} width={94} height={10} fill="#F4B41A" />
              {/* Silver metal ferrule */}
              <rect
                x={124}
                y={9}
                width={15}
                height={28}
                fill="#D4D8DF"
                stroke="#181512"
                strokeWidth={2.5}
              />
              <line x1={129} y1={10} x2={129} y2={36} stroke="#8B929E" strokeWidth={2} />
              <line x1={134} y1={10} x2={134} y2={36} stroke="#8B929E" strokeWidth={2} />
              {/* Pink rubber eraser */}
              <path
                d="M 139 9 L 152 9 Q 158 9 158 15 L 158 31 Q 158 37 152 37 L 139 37 Z"
                fill="#F28482"
                stroke="#181512"
                strokeWidth={2.5}
              />
            </svg>
          )}
        </div>
      )}
    </div>
  );
};

// =============================================================================
// 2. StarburstBadge — Spiky comic starburst with double B&W outline + spring spin
// =============================================================================

export interface StarburstBadgeProps {
  size?: number;
  points?: number;
  innerRatio?: number;
  fillColor?: string;
  outerOutlineColor?: string;
  inkOutlineColor?: string;
  startFrame?: number;
  spinDegPerSec?: number;
  label?: string;
  labelColor?: string;
  fontFamily?: string;
  fontSize?: number;
  style?: React.CSSProperties;
}

export function buildStarburstPolygonPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerRatio: number,
  spikes: number
): string {
  const totalVertices = Math.max(12, spikes * 2);
  const coords: string[] = [];
  for (let i = 0; i < totalVertices; i++) {
    const angle = (i / totalVertices) * Math.PI * 2 - Math.PI / 2;
    const isOuter = i % 2 === 0;
    // Deterministic comic-book spike asymmetry (zero Math.random())
    const variance = isOuter
      ? 1 + 0.08 * Math.sin(i * 1.9 + 0.4)
      : innerRatio + 0.04 * Math.cos(i * 2.3);
    const r = outerR * variance;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return coords.join(" ");
}

export const StarburstBadge: React.FC<StarburstBadgeProps> = ({
  size = 380,
  points = 16,
  innerRatio = 0.62,
  fillColor = "#FFD447",
  outerOutlineColor = "#FFFFFF",
  inkOutlineColor = "#121318",
  startFrame = 0,
  spinDegPerSec = 14,
  label,
  labelColor = "#121318",
  fontFamily = "sans-serif",
  fontSize,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const localFrame = frame - startFrame;

  if (localFrame < 0) {
    return null;
  }

  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 10, stiffness: 195, mass: 0.56 },
  });
  const scale = interpolate(pop, [0, 1], [0.15, 1]);
  const opacity = interpolate(pop, [0, 0.35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const spinDeg = (localFrame / Math.max(1, fps)) * spinDegPerSec;

  const half = size / 2;
  const poly = buildStarburstPolygonPoints(
    half,
    half,
    half * 0.84,
    innerRatio,
    points
  );
  const inkW = Math.max(4, Math.round(size * 0.02));
  const whiteW = Math.max(12, Math.round(size * 0.055));

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        transform: `translate3d(0, 0, 0) scale(${scale.toFixed(4)})`,
        opacity,
        willChange: "transform, opacity",
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{
          overflow: "visible",
          transform: `rotate(${spinDeg.toFixed(2)}deg)`,
          filter: `drop-shadow(6px 9px 0px ${inkOutlineColor})`,
          willChange: "transform",
        }}
      >
        {/* Thick white comic sticker outer rim */}
        <polygon
          points={poly}
          fill={outerOutlineColor}
          stroke={outerOutlineColor}
          strokeWidth={whiteW}
          strokeLinejoin="round"
        />
        {/* Crisp black comic ink outline + solid vibrant fill */}
        <polygon
          points={poly}
          fill={fillColor}
          stroke={inkOutlineColor}
          strokeWidth={inkW}
          strokeLinejoin="round"
        />
      </svg>

      {label && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: size * 0.22,
            color: labelColor,
            fontFamily,
            fontSize: fontSize ?? Math.round(size * 0.14),
            fontWeight: 900,
            lineHeight: 1.02,
            transform: "rotate(-6deg)",
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

// =============================================================================
// 3. PostmarkStamp — Circular postal stamp with wavy translucent blue ink lines
// =============================================================================

export interface PostmarkStampProps {
  topText?: string;
  centerText?: string;
  bottomText?: string;
  inkColor?: string;
  size?: number;
  startFrame?: number;
  tiltDeg?: number;
  fontFamily?: string;
  style?: React.CSSProperties;
}

export const PostmarkStamp: React.FC<PostmarkStampProps> = ({
  topText = "POS · UNTUKMU",
  centerText = "28 DEC 26",
  bottomText = "EXPRESS AIR",
  inkColor = "#255AA8",
  size = 240,
  startFrame = 0,
  tiltDeg = -11,
  fontFamily = "monospace",
  style,
}) => {
  const frame = useCurrentFrame();
  const uid = sanitizeId(useId());
  const localFrame = frame - startFrame;

  if (localFrame < 0) {
    return null;
  }

  // Crisp stamp slam impact
  const slam = interpolate(localFrame, [0, 6], [0, 1], {
    easing: EASING_EXPO_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scale = interpolate(slam, [0, 1], [2.05, 1.0]);
  const opacity = interpolate(localFrame, [0, 3], [0, 0.82], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 4-frame micro shake on impact
  let shakeX = 0;
  let shakeY = 0;
  if (localFrame >= 5 && localFrame <= 9) {
    const dt = localFrame - 5;
    const decay = Math.exp(-dt / 1.7);
    shakeX = Math.sin(dt * 3.4) * 6 * decay;
    shakeY = Math.cos(dt * 3.8) * 5 * decay;
  }

  const totalW = Math.round(size * 1.95);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rOuter = size * 0.44;
  const rInner = size * 0.29;
  const rText = size * 0.365;
  const topArcId = `postmark-top-${uid}`;
  const botArcId = `postmark-bot-${uid}`;
  const grungeId = `postmark-grunge-${uid}`;

  return (
    <div
      style={{
        display: "inline-block",
        transform: `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${tiltDeg.toFixed(2)}deg)`,
        opacity: opacity * 1.08,
        willChange: "transform, opacity",
        ...style,
      }}
    >
      <svg
        width={totalW}
        height={size}
        viewBox={`0 0 ${totalW} ${size}`}
        style={{ overflow: "visible", display: "block" }}
      >
        <defs>
          <path
            id={topArcId}
            d={`M ${cx - rText} ${cy} A ${rText} ${rText} 0 1 1 ${cx + rText} ${cy}`}
          />
          <path
            id={botArcId}
            d={`M ${cx + rText} ${cy} A ${rText} ${rText} 0 1 1 ${cx - rText} ${cy}`}
          />
          <filter id={grungeId} x="-8%" y="-8%" width="116%" height="116%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.18"
              numOctaves={2}
              seed={19}
              result="noise"
            />
            <feColorMatrix
              in="noise"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.8 -1.85"
              result="holes"
            />
            <feComposite in="SourceGraphic" in2="holes" operator="out" />
          </filter>
        </defs>

        <g filter={`url(#${grungeId})`}>
          {/* Outer & inner circular stamp rings */}
          <circle
            cx={cx}
            cy={cy}
            r={rOuter}
            fill="none"
            stroke={inkColor}
            strokeWidth={4.5}
          />
          <circle
            cx={cx}
            cy={cy}
            r={rOuter - 6}
            fill="none"
            stroke={inkColor}
            strokeWidth={1.6}
            strokeDasharray="6 4"
          />
          <circle
            cx={cx}
            cy={cy}
            r={rInner}
            fill="none"
            stroke={inkColor}
            strokeWidth={2.4}
          />

          {/* Curved postal text */}
          <text
            fill={inkColor}
            fontSize={Math.round(size * 0.088)}
            fontWeight={800}
            fontFamily={fontFamily}
            letterSpacing="0.14em"
          >
            <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
              {topText}
            </textPath>
          </text>
          <text
            fill={inkColor}
            fontSize={Math.round(size * 0.075)}
            fontWeight={700}
            fontFamily={fontFamily}
            letterSpacing="0.14em"
          >
            <textPath href={`#${botArcId}`} startOffset="50%" textAnchor="middle">
              {bottomText}
            </textPath>
          </text>

          {/* Center date band */}
          <line
            x1={cx - rInner + 6}
            y1={cy - size * 0.09}
            x2={cx + rInner - 6}
            y2={cy - size * 0.09}
            stroke={inkColor}
            strokeWidth={2}
          />
          <line
            x1={cx - rInner + 6}
            y1={cy + size * 0.09}
            x2={cx + rInner - 6}
            y2={cy + size * 0.09}
            stroke={inkColor}
            strokeWidth={2}
          />
          <text
            x={cx}
            y={cy + size * 0.03}
            textAnchor="middle"
            fill={inkColor}
            fontSize={Math.round(size * 0.092)}
            fontWeight={800}
            fontFamily={fontFamily}
            letterSpacing="0.06em"
          >
            {centerText}
          </text>

          {/* 5 wavy translucent cancellation ink lines extending right */}
          {[0, 1, 2, 3, 4].map((row) => {
            const y0 = cy - size * 0.24 + row * size * 0.12;
            const xStart = cx + rOuter + 10;
            const seg = (totalW - xStart - 8) / 4;
            const amp = size * 0.032;
            const d = [
              `M ${xStart.toFixed(1)} ${y0.toFixed(1)}`,
              `Q ${(xStart + seg * 0.5).toFixed(1)} ${(y0 - amp).toFixed(1)} ${(xStart + seg).toFixed(1)} ${y0.toFixed(1)}`,
              `T ${(xStart + seg * 2).toFixed(1)} ${y0.toFixed(1)}`,
              `T ${(xStart + seg * 3).toFixed(1)} ${y0.toFixed(1)}`,
              `T ${(xStart + seg * 4).toFixed(1)} ${y0.toFixed(1)}`,
            ].join(" ");
            return (
              <path
                key={row}
                d={d}
                fill="none"
                stroke={inkColor}
                strokeWidth={3.2}
                strokeLinecap="round"
                opacity={0.76}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
};

// =============================================================================
// 4. SwirlingPaperScraps — 3D Z-depth floating ruled notebook scraps
// =============================================================================

export interface SwirlingPaperScrapsProps {
  items?: string[];
  count?: number;
  paperColor?: string;
  inkColor?: string;
  accentColor?: string;
  fontFamily?: string;
  depthBlur?: boolean;
  style?: React.CSSProperties;
}

export const SwirlingPaperScraps: React.FC<SwirlingPaperScrapsProps> = ({
  items = ["UNTUKMU", "MILIKKU?", "DEC 28", "BERKORBAN", "AIRMAIL", "CATATAN"],
  count = 8,
  paperColor = "#FAF4E4",
  inkColor = "#1C1A17",
  accentColor = "#C92A2A",
  fontFamily = "monospace",
  depthBlur = true,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / Math.max(1, fps);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        perspective: 1100,
        transformStyle: "preserve-3d",
        overflow: "hidden",
        pointerEvents: "none",
        ...style,
      }}
    >
      {Array.from({ length: count }).map((_, idx) => {
        // Deterministic golden-ratio phase spacing (zero Math.random())
        const phi = idx * 2.3999632;
        const speed = 0.24 + (idx % 3) * 0.08;
        const orbitRadiusX = width * (0.28 + (idx % 4) * 0.09);
        const orbitRadiusY = height * (0.26 + ((idx + 1) % 3) * 0.11);

        const x =
          width * 0.5 +
          Math.cos(t * speed + phi) * orbitRadiusX -
          110;
        const y =
          height * 0.5 +
          Math.sin(t * speed * 0.85 + phi * 1.3) * orbitRadiusY -
          42;
        const z = Math.sin(t * 0.7 + idx * 1.45) * 260;

        const rotX = Math.sin(t * 1.1 + idx * 1.7) * 26;
        const rotY = Math.cos(t * 0.95 + idx * 1.2) * 32;
        const rotZ = ((idx % 2 === 0 ? 1 : -1) * (12 + idx * 7)) + Math.sin(t * 0.7 + idx) * 14;

        const label = items[idx % Math.max(1, items.length)] ?? "NOTE";
        const isStamped = idx % 2 === 1;
        const blurPx = depthBlur
          ? Math.max(0, Math.abs(z) > 130 ? ((Math.abs(z) - 130) / 130) * 3.2 : 0)
          : 0;
        const scrapOpacity = interpolate(z, [-260, -80, 120, 260], [0.42, 0.88, 0.92, 0.65], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 210 + (idx % 3) * 24,
              padding: "16px 20px",
              backgroundColor: paperColor,
              backgroundImage:
                "repeating-linear-gradient(180deg, transparent 0px, transparent 17px, rgba(78, 126, 198, 0.24) 17px, rgba(78, 126, 198, 0.24) 18.5px)",
              borderLeft: "3px solid rgba(215, 76, 76, 0.45)",
              boxShadow:
                "0 14px 28px rgba(15, 12, 8, 0.22), 0 2px 6px rgba(15, 12, 8, 0.14)",
              clipPath:
                "polygon(1% 3%, 98% 0%, 100% 34%, 98.5% 68%, 99.5% 98%, 2% 100%, 0% 62%, 1.5% 28%)",
              transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg)`,
              opacity: scrapOpacity,
              filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
              willChange: "transform, opacity",
            }}
          >
            <div
              style={{
                fontFamily,
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: "0.08em",
                color: isStamped ? accentColor : inkColor,
                border: isStamped ? `2px solid ${accentColor}` : "none",
                padding: isStamped ? "3px 8px" : "2px 0",
                display: "inline-block",
                borderRadius: 4,
              }}
            >
              {label}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// =============================================================================
// 5. PopFlowersCluster — Pop-art sunflowers/daisies blooming behind subject
// =============================================================================

export interface PopFlowersClusterProps {
  count?: number;
  variant?: "sunflower" | "daisy" | "mixed";
  size?: number;
  startFrame?: number;
  staggerFrames?: number;
  petalColors?: string[];
  centerColor?: string;
  outlineColor?: string;
  style?: React.CSSProperties;
}

const SinglePopFlower: React.FC<{
  flowerSize: number;
  petalColor: string;
  centerColor: string;
  outlineColor: string;
  petals: number;
}> = ({ flowerSize, petalColor, centerColor, outlineColor, petals }) => {
  const half = flowerSize / 2;
  const petalDist = flowerSize * 0.26;
  const petalRx = flowerSize * 0.14;
  const petalRy = flowerSize * 0.22;
  const centerR = flowerSize * 0.19;
  const ink = "#151418";

  return (
    <svg
      width={flowerSize}
      height={flowerSize}
      viewBox={`0 0 ${flowerSize} ${flowerSize}`}
      style={{
        overflow: "visible",
        filter: "drop-shadow(0 8px 14px rgba(15, 12, 8, 0.28))",
      }}
    >
      {/* Back thick white sticker contour layer */}
      <g>
        {Array.from({ length: petals }).map((_, i) => {
          const deg = (i / petals) * 360;
          return (
            <ellipse
              key={`w-${i}`}
              cx={half}
              cy={half - petalDist}
              rx={petalRx + 7}
              ry={petalRy + 7}
              fill={outlineColor}
              transform={`rotate(${deg} ${half} ${half})`}
            />
          );
        })}
      </g>

      {/* Petals with crisp comic ink stroke */}
      <g>
        {Array.from({ length: petals }).map((_, i) => {
          const deg = (i / petals) * 360;
          return (
            <ellipse
              key={`p-${i}`}
              cx={half}
              cy={half - petalDist}
              rx={petalRx}
              ry={petalRy}
              fill={petalColor}
              stroke={ink}
              strokeWidth={3.2}
              transform={`rotate(${deg} ${half} ${half})`}
            />
          );
        })}
      </g>

      {/* Center disc + dotted sunflower seed accents */}
      <circle
        cx={half}
        cy={half}
        r={centerR}
        fill={centerColor}
        stroke={ink}
        strokeWidth={3.5}
      />
      {[0, 1, 2, 3, 4, 5].map((d) => {
        const a = (d / 6) * Math.PI * 2;
        return (
          <circle
            key={`seed-${d}`}
            cx={half + Math.cos(a) * centerR * 0.5}
            cy={half + Math.sin(a) * centerR * 0.5}
            r={Math.max(2.2, flowerSize * 0.016)}
            fill="#151418"
            opacity={0.45}
          />
        );
      })}
    </svg>
  );
};

export const PopFlowersCluster: React.FC<PopFlowersClusterProps> = ({
  count = 6,
  variant = "mixed",
  size = 560,
  startFrame = 0,
  staggerFrames = 4,
  petalColors = ["#FFCA3A", "#FFF8F0", "#FF70A6", "#FFD166"],
  centerColor = "#5C3A21",
  outlineColor = "#FFFFFF",
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / Math.max(1, fps);

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        pointerEvents: "none",
        ...style,
      }}
    >
      {Array.from({ length: count }).map((_, idx) => {
        const localFrame = frame - (startFrame + idx * staggerFrames);
        if (localFrame < 0) return null;

        const bloom = spring({
          frame: localFrame,
          fps,
          config: { damping: 11, stiffness: 185, mass: 0.56 },
        });
        const scale = interpolate(bloom, [0, 1], [0.05, 1]);
        const opacity = interpolate(bloom, [0, 0.3], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

        const angle = (idx / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2 + 0.25;
        const radius = size * (0.31 + (idx % 2) * 0.06);
        const flowerSize = Math.round(size * (0.28 + (idx % 3) * 0.045));
        const cx = size * 0.5 + Math.cos(angle) * radius - flowerSize / 2;
        const cy = size * 0.5 + Math.sin(angle) * radius - flowerSize / 2;
        const swayDeg = Math.sin(t * 2.1 + idx * 1.4) * 9 + idx * 18;

        const isDaisy =
          variant === "daisy" || (variant === "mixed" && idx % 2 === 1);
        const pColor = isDaisy
          ? "#FFFDF8"
          : petalColors[idx % Math.max(1, petalColors.length)] ?? "#FFCA3A";
        const cColor = isDaisy ? "#FFB703" : centerColor;

        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: cx,
              top: cy,
              transform: `translate3d(0, 0, 0) scale(${scale.toFixed(4)}) rotate(${swayDeg.toFixed(2)}deg)`,
              opacity,
              willChange: "transform, opacity",
            }}
          >
            <SinglePopFlower
              flowerSize={flowerSize}
              petalColor={pColor}
              centerColor={cColor}
              outlineColor={outlineColor}
              petals={isDaisy ? 8 : 10}
            />
          </div>
        );
      })}
    </div>
  );
};
