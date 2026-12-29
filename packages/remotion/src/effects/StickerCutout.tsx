import React, { useId } from "react";

export interface DuotoneEchoConfig {
  color: string;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}

export interface StickerCutoutProps {
  children: React.ReactNode;
  /** Thickness of the die-cut white sticker border in px (default 10) */
  borderWidth?: number;
  /** Color of the die-cut sticker border (default "#FFFFFF") */
  borderColor?: string;
  /** Enable realistic paper drop-shadow behind the cutout (default true) */
  dropShadow?: boolean;
  /** Optional solid-color silhouette echo behind the subject */
  duotoneEcho?: DuotoneEchoConfig;
  /** Optional subtle crumpled paper sheen overlay (0..1, default 0) */
  paperCrumpleOverlay?: number;
  /** Extra CSS styles on the outer wrapper */
  style?: React.CSSProperties;
  className?: string;
}

/**
 * Wraps any transparent PNG cutout, SVG, or kinetic text element with an authentic
 * contour-following die-cut sticker border (`feMorphology dilate` + `feFlood` + `feDropShadow`),
 * optional solid-color `duotoneEcho` silhouette, and optional `paperCrumpleOverlay`.
 */
export const StickerCutout: React.FC<StickerCutoutProps> = ({
  children,
  borderWidth = 10,
  borderColor = "#FFFFFF",
  dropShadow = true,
  duotoneEcho,
  paperCrumpleOverlay = 0,
  style,
  className,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `sticker-cutout-${uid}`;

  const safeBorder = Math.max(0, Math.min(36, borderWidth));
  const echoX = duotoneEcho?.offsetX ?? -16;
  const echoY = duotoneEcho?.offsetY ?? 14;
  const echoOpacity = Math.max(0, Math.min(1, duotoneEcho?.opacity ?? 0.92));
  const crumple = Math.max(0, Math.min(1, paperCrumpleOverlay));

  return (
    <div
      className={className}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        willChange: "transform",
        ...style,
      }}
    >
      {/* Hidden SVG Filter Definition */}
      <svg
        width={0}
        height={0}
        style={{ position: "absolute", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id={filterId}
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
            colorInterpolationFilters="sRGB"
          >
            {/* Optional solid-color duotone silhouette echo behind sticker */}
            {duotoneEcho && (
              <>
                <feMorphology
                  in="SourceAlpha"
                  operator="dilate"
                  radius={Math.max(2, safeBorder * 0.65)}
                  result="ECHO_SHAPE"
                />
                <feFlood
                  floodColor={duotoneEcho.color}
                  floodOpacity={echoOpacity}
                  result="ECHO_COLOR"
                />
                <feComposite
                  in="ECHO_COLOR"
                  in2="ECHO_SHAPE"
                  operator="in"
                  result="ECHO_FILLED"
                />
                <feOffset
                  in="ECHO_FILLED"
                  dx={echoX}
                  dy={echoY}
                  result="ECHO_SHIFTED"
                />
              </>
            )}

            {/* Thick contour-following die-cut border */}
            <feMorphology
              in="SourceAlpha"
              operator="dilate"
              radius={safeBorder}
              result="DILATED_ALPHA"
            />
            <feGaussianBlur
              in="DILATED_ALPHA"
              stdDeviation={0.8}
              result="SMOOTH_ALPHA"
            />
            <feComponentTransfer in="SMOOTH_ALPHA" result="CRISP_ALPHA">
              <feFuncA type="table" tableValues="0 0 1 1" />
            </feComponentTransfer>
            <feFlood
              floodColor={borderColor}
              floodOpacity={1}
              result="BORDER_FILL"
            />
            <feComposite
              in="BORDER_FILL"
              in2="CRISP_ALPHA"
              operator="in"
              result="STICKER_OUTLINE"
            />

            {/* Paper lift drop shadow */}
            {dropShadow && (
              <feDropShadow
                in="STICKER_OUTLINE"
                dx={4}
                dy={10}
                stdDeviation={8}
                floodColor="#000000"
                floodOpacity={0.34}
                result="STICKER_SHADOWED"
              />
            )}

            {crumple > 0 && (
              <>
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.035"
                  numOctaves={2}
                  seed={17}
                  result="CRUMPLE_NOISE"
                />
                <feColorMatrix
                  in="CRUMPLE_NOISE"
                  type="matrix"
                  values={`0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${(crumple * 0.14).toFixed(3)} 0`}
                  result="CRUMPLE_SHEEN"
                />
                <feComposite
                  in="CRUMPLE_SHEEN"
                  in2="SourceAlpha"
                  operator="in"
                  result="CRUMPLE_MASKED"
                />
              </>
            )}

            <feMerge>
              {duotoneEcho && <feMergeNode in="ECHO_SHIFTED" />}
              <feMergeNode
                in={dropShadow ? "STICKER_SHADOWED" : "STICKER_OUTLINE"}
              />
              <feMergeNode in="SourceGraphic" />
              {crumple > 0 && <feMergeNode in="CRUMPLE_MASKED" />}
            </feMerge>
          </filter>
        </defs>
      </svg>

      {/* Contour-filtered sticker subject */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          filter: `url(#${filterId})`,
        }}
      >
        {children}
      </div>
    </div>
  );
};
