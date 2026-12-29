import React, { createContext, useContext, useId } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

export type PosterizeFps = 60 | 24 | 15 | 12 | 8;

/**
 * Pure deterministic Posterize Time frame stepper (zero Math.random).
 * Example: at 60fps composition with `posterizeFps=15`, frames snap every 4 frames (0, 4, 8, ...).
 */
export function posterizeFrame(
  frame: number,
  sourceFps: number,
  posterizeFps: PosterizeFps = 15
): number {
  if (posterizeFps >= sourceFps || posterizeFps <= 0) {
    return frame;
  }
  const step = Math.max(1, Math.round(sourceFps / posterizeFps));
  return Math.floor(Math.max(0, frame) / step) * step;
}

const StopMotionFrameContext = createContext<number | null>(null);

/**
 * Hook for child components inside `<StopMotionWrapper>` to read the posterized
 * stop-motion frame cleanly while falling back to `useCurrentFrame()` outside.
 */
export function usePosterizedFrame(overrideFps?: PosterizeFps): number {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ctxFrame = useContext(StopMotionFrameContext);
  if (overrideFps !== undefined) {
    return posterizeFrame(rawFrame, fps, overrideFps);
  }
  return ctxFrame !== null ? ctxFrame : rawFrame;
}

export interface StopMotionWrapperProps {
  children: React.ReactNode;
  /** Target posterized frame rate feel (default 15fps = steps every 4 frames at 60fps) */
  posterizeFps?: PosterizeFps;
  /** Subtle SVG turbulence line-boil displacement intensity 0..1 (default 0.35) */
  lineBoilIntensity?: number;
  /** Subtle tactile paper step-jitter rotation/shift 0..1 (default 0.25) */
  tactileWobble?: number;
  /** Whether to render as AbsoluteFill (default true) */
  fill?: boolean;
  style?: React.CSSProperties;
}

/**
 * Stop-Motion / Posterize Time + SVG Line Boil wrapper.
 * Steps deterministic `feTurbulence` + `feDisplacementMap` boil and micro paper shift
 * every `round(fps / posterizeFps)` frames (e.g. every 4 frames at 15fps) for an authentic
 * hand-crafted paper-collage stop-motion look with zero Math.random().
 */
export const StopMotionWrapper: React.FC<StopMotionWrapperProps> = ({
  children,
  posterizeFps = 15,
  lineBoilIntensity = 0.35,
  tactileWobble = 0.25,
  fill = true,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const boilFilterId = `stopmotion-boil-${uid}`;

  const safeBoil = Math.max(0, Math.min(1, lineBoilIntensity));
  const safeWobble = Math.max(0, Math.min(1, tactileWobble));

  if (posterizeFps >= fps && safeBoil <= 0) {
    return <>{children}</>;
  }

  const stepFrames =
    posterizeFps >= fps
      ? 4
      : Math.max(1, Math.round(fps / Math.max(1, posterizeFps)));
  const steppedTick = Math.floor(Math.max(0, frame) / stepFrames);
  const steppedFrame = steppedTick * stepFrames;

  // Deterministic cyclic seed (updates every `stepFrames`, e.g. 4 frames at 15fps)
  const boilSeed = (steppedTick % 64) + 1;
  const displacementScale = safeBoil * 2.8;

  // Ultra-subtle deterministic paper shift snapped on stop-motion ticks
  const wobbleX = safeWobble > 0 ? Math.sin(steppedTick * 2.3) * 1.4 * safeWobble : 0;
  const wobbleY = safeWobble > 0 ? Math.cos(steppedTick * 1.9) * 1.2 * safeWobble : 0;
  const wobbleRot = safeWobble > 0 ? Math.sin(steppedTick * 1.7) * 0.42 * safeWobble : 0;

  const content = (
    <StopMotionFrameContext.Provider value={steppedFrame}>
      {safeBoil > 0 && (
        <svg
          width={0}
          height={0}
          style={{ position: "absolute", pointerEvents: "none" }}
        >
          <defs>
            <filter id={boilFilterId} x="-4%" y="-4%" width="108%" height="108%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.018 0.022"
                numOctaves={2}
                seed={boilSeed}
                result="BOIL_NOISE"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="BOIL_NOISE"
                scale={displacementScale}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      )}

      <div
        style={{
          position: fill ? "absolute" : "relative",
          inset: fill ? 0 : undefined,
          width: fill ? "100%" : undefined,
          height: fill ? "100%" : undefined,
          filter: safeBoil > 0 ? `url(#${boilFilterId})` : undefined,
          transform:
            safeWobble > 0
              ? `translate3d(${wobbleX.toFixed(2)}px, ${wobbleY.toFixed(2)}px, 0) rotate(${wobbleRot.toFixed(2)}deg)`
              : undefined,
          willChange: "transform",
          ...style,
        }}
      >
        {children}
      </div>
    </StopMotionFrameContext.Provider>
  );

  if (fill) {
    return <AbsoluteFill style={{ overflow: "hidden" }}>{content}</AbsoluteFill>;
  }
  return content;
};
