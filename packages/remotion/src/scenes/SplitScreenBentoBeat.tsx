import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ActiveWordsRenderer } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import { computeBeatPhysics, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneSplitScreenBentoBeat } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export const SplitScreenBentoBeat: React.FC<{
  props: SceneSplitScreenBentoBeat["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const globalFrame = context.sceneStartFrame + frame;
  const beat = computeBeatPhysics(globalFrame, fps, context.beatFrames);
  const beatImpact = props.animateOnBeat && beat.dt <= 24 ? Math.exp(-beat.dt / 4.2) : 0;
  const beatSpring = props.animateOnBeat
    ? spring({
        frame: Math.min(30, beat.dt),
        fps,
        config: SPRING_ELASTIC_CONFIG,
      })
    : 1;

  const photos = props.photoSlots
    .slice(0, 4)
    .map((id) => context.slots.photos[id])
    .filter((u): u is string => Boolean(u));
  const safePhotos = photos.length >= 2 ? photos : [photos[0] ?? "", photos[0] ?? ""];

  const activeIdx = props.animateOnBeat
    ? beat.beatIndex % safePhotos.length
    : 0;
  const gap = Math.max(0, props.gapPx);
  const pad = Math.max(8, gap);
  const minSide = Math.min(width, height);

  // Elastic split ratio driven smoothly by beatSpring + beatImpact
  const surge = props.animateOnBeat ? 0.24 * beatImpact + 0.08 * beatSpring : 0;
  const firstGrow = activeIdx % 2 === 0 ? 1 + surge : 1 - surge * 0.55;
  const secondGrow = activeIdx % 2 === 1 ? 1 + surge : 1 - surge * 0.55;
  const row1Grow = activeIdx < 2 ? 1 + surge * 0.85 : 1 - surge * 0.45;
  const row2Grow = activeIdx >= 2 ? 1 + surge * 0.85 : 1 - surge * 0.45;

  const renderPanel = (url: string, idx: number, extraStyle?: React.CSSProperties) => {
    const isActive = idx === activeIdx;
    const cellScale = isActive
      ? 1.03 + 0.14 * beatImpact
      : 1.01 + 0.03 * Math.sin(frame / 28 + idx);
    const cellFlash = isActive && beat.dt <= 5 ? 1 + 0.32 * Math.exp(-beat.dt / 2.2) : 1;
    const enter = spring({
      frame: Math.max(0, frame - idx * 4),
      fps,
      config: SPRING_ELASTIC_CONFIG,
    });

    return (
      <div
        key={idx}
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 16,
          backgroundColor: "#111319",
          border: isActive
            ? `2px solid ${context.theme.accentColor}CC`
            : "1px solid rgba(255,255,255,0.12)",
          boxShadow: isActive
            ? `0 18px 46px rgba(0,0,0,0.55), 0 0 24px ${context.theme.accentColor}33`
            : "0 12px 30px rgba(0,0,0,0.4)",
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.92, 1]).toFixed(4)})`,
          filter: `brightness(${cellFlash.toFixed(3)})`,
          willChange: "transform, filter",
          ...extraStyle,
        }}
      >
        <MotionTile
          transform={`scale(${cellScale.toFixed(4)}) rotate(${(isActive ? beat.swing * 1.8 : 0).toFixed(2)}deg)`}
        >
          {url ? (
            <Img
              src={url}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                background: `linear-gradient(135deg, ${context.theme.accentColor}55, #141720)`,
              }}
            />
          )}
        </MotionTile>
      </div>
    );
  };

  let gridStyle: React.CSSProperties;
  let items: React.ReactNode[];

  if (props.layout === "split_vertical_2") {
    gridStyle = {
      display: "grid",
      gridTemplateColumns: `${firstGrow.toFixed(3)}fr ${secondGrow.toFixed(3)}fr`,
      gap,
    };
    items = [renderPanel(safePhotos[0], 0), renderPanel(safePhotos[1], 1)];
  } else if (props.layout === "split_horizontal_2") {
    gridStyle = {
      display: "grid",
      gridTemplateRows: `${firstGrow.toFixed(3)}fr ${secondGrow.toFixed(3)}fr`,
      gap,
    };
    items = [renderPanel(safePhotos[0], 0), renderPanel(safePhotos[1], 1)];
  } else if (props.layout === "trio_asym") {
    const p2 = safePhotos[2] ?? safePhotos[0];
    gridStyle = {
      display: "grid",
      gridTemplateColumns: `${firstGrow.toFixed(3)}fr ${secondGrow.toFixed(3)}fr`,
      gridTemplateRows: `${row1Grow.toFixed(3)}fr ${row2Grow.toFixed(3)}fr`,
      gap,
    };
    items = [
      renderPanel(safePhotos[0], 0, { gridRow: "span 2" }),
      renderPanel(safePhotos[1], 1),
      renderPanel(p2, 2),
    ];
  } else {
    // bento_4
    const p2 = safePhotos[2] ?? safePhotos[0];
    const p3 = safePhotos[3] ?? safePhotos[1];
    gridStyle = {
      display: "grid",
      gridTemplateColumns: `${firstGrow.toFixed(3)}fr ${secondGrow.toFixed(3)}fr`,
      gridTemplateRows: `${row1Grow.toFixed(3)}fr ${row2Grow.toFixed(3)}fr`,
      gap,
    };
    items = [
      renderPanel(safePhotos[0], 0),
      renderPanel(safePhotos[1], 1),
      renderPanel(p2, 2),
      renderPanel(p3, 3),
    ];
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#07080B",
        padding: pad,
        overflow: "hidden",
      }}
    >
      <div style={{ width: "100%", height: "100%", ...gridStyle }}>{items}</div>

      {props.words.length > 0 && (
        <div
          style={{
            position: "absolute",
            left: "7%",
            right: "7%",
            top: "50%",
            transform: "translate3d(0, -50%, 0)",
            zIndex: 20,
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={props.words}
            font={context.theme.fontHeading}
            fontSize={Math.round(minSide * 0.072)}
            textColor="#FFFFFF"
            accentColor={context.theme.accentColor}
            highlightStyle="pill"
            textStyle="editorial_shadow"
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
