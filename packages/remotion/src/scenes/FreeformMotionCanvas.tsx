import React from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import { MotionTile } from "../effects/MotionTile";
import {
  evaluateCameraKeyframes,
  evaluateLayerKeyframes,
} from "../effects/keyframeEngine";
import { computeBeatPhysics } from "../effects/physics";
import { useCuratedFont } from "../typography/fonts";
import type {
  FreeformCanvasBackground,
  FreeformLayer,
  SceneFreeformMotionCanvas,
} from "../schema";
import type { SceneRenderContext } from "../utils/slots";

function buildCanvasBackground(bg: FreeformCanvasBackground): string {
  const colors = bg.colors.length > 0 ? bg.colors : ["#07080A"];
  if (bg.type === "solid" || colors.length === 1) {
    return colors[0];
  }
  if (bg.type === "radial_gradient") {
    return `radial-gradient(circle at 50% 45%, ${colors.join(", ")})`;
  }
  const angle = Number.isFinite(bg.angleDeg) ? bg.angleDeg : 135;
  return `linear-gradient(${angle}deg, ${colors.join(", ")})`;
}

const FreeformLayerRenderer: React.FC<{
  layer: FreeformLayer;
  frame: number;
  globalFrame: number;
  fps: number;
  width: number;
  height: number;
  context: SceneRenderContext;
}> = ({ layer, frame, globalFrame, fps, width, height, context }) => {
  // Always load curated font unconditionally to respect React hook ordering
  const resolvedFont = useCuratedFont(
    layer.style.fontFamily ?? context.theme.fontHeading
  );

  const state = evaluateLayerKeyframes(layer.keyframes, frame);
  const style = layer.style ?? {};

  // Optional beatReaction using Alight Motion exponential decay against meta.beatFrames
  let beatScaleDelta = 0;
  let beatYKick = 0;
  let beatRotateDelta = 0;
  let beatBlurDelta = 0;
  let beatFlashDelta = 0;

  if (layer.beatReaction?.enabled) {
    const beat = computeBeatPhysics(globalFrame, fps, context.beatFrames);
    const decay = Math.max(1, layer.beatReaction.decayFrames ?? 4.5);
    const impact = beat.dt <= Math.max(28, decay * 6) ? Math.exp(-beat.dt / decay) : 0;
    const peakDecay = Math.max(1.4, decay * 0.52);
    const peakImpact = beat.dt <= 6 ? Math.exp(-beat.dt / peakDecay) : 0;
    const dir = beat.beatIndex % 2 === 0 ? 1 : -1;

    beatScaleDelta = (layer.beatReaction.scaleBoost ?? 0.1) * impact;
    beatYKick = (layer.beatReaction.yKickPx ?? 0) * impact;
    beatRotateDelta = (layer.beatReaction.rotateKickDeg ?? 0) * impact * dir;
    beatBlurDelta = (layer.beatReaction.blurKickPx ?? 0) * peakImpact;
    beatFlashDelta = (layer.beatReaction.flashBoost ?? 0) * peakImpact;
  }

  const finalOpacity = Math.max(0, Math.min(1, state.opacity));
  if (finalOpacity <= 0.001) {
    return null;
  }

  const finalScaleX = Math.max(0, state.scale * state.scaleX + beatScaleDelta);
  const finalScaleY = Math.max(0, state.scale * state.scaleY + beatScaleDelta);
  const finalRotate = state.rotate + beatRotateDelta;
  const finalBlur = Math.max(0, state.blurPx + beatBlurDelta);
  const finalBrightness = Math.max(0, state.brightness + beatFlashDelta);

  const clipTop = Math.max(0, Math.min(100, state.clipInsetTopPct));
  const clipBottom = Math.max(0, Math.min(100, state.clipInsetBottomPct));
  const hasClip = clipTop > 0.01 || clipBottom > 0.01;

  const filterParts: string[] = [];
  if (finalBlur > 0.05) {
    filterParts.push(`blur(${finalBlur.toFixed(2)}px)`);
  }
  if (Math.abs(finalBrightness - 1) > 0.01) {
    filterParts.push(`brightness(${finalBrightness.toFixed(3)})`);
  }

  const txPx = (state.xPct / 100) * width;
  const tyPx = (state.yPct / 100) * height + beatYKick;

  const widthPct = style.widthPct ?? (layer.type === "text" ? 86 : 60);
  const heightPct =
    style.heightPct ??
    (layer.type === "text" ? undefined : layer.type === "svg_path" ? 100 : 40);

  const wrapperStyle: React.CSSProperties = {
    position: "absolute",
    left: 0,
    top: 0,
    width: `${widthPct}%`,
    height: heightPct !== undefined ? `${heightPct}%` : undefined,
    zIndex: layer.zIndex,
    opacity: finalOpacity,
    transform: `translate3d(${txPx.toFixed(1)}px, ${tyPx.toFixed(1)}px, 0) translate3d(-50%, -50%, 0) rotateX(${state.rotateX.toFixed(2)}deg) rotateY(${state.rotateY.toFixed(2)}deg) rotate(${finalRotate.toFixed(2)}deg) skewX(${state.skewX.toFixed(2)}deg) scale(${finalScaleX.toFixed(4)}, ${finalScaleY.toFixed(4)})`,
    transformStyle: "preserve-3d",
    willChange: "transform, opacity",
    filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
    clipPath: hasClip
      ? `inset(${clipTop.toFixed(2)}% 0% ${clipBottom.toFixed(2)}% 0%)`
      : undefined,
    mixBlendMode: style.blendMode ?? "normal",
    pointerEvents: "none",
  };

  // Resolve bound slots (auto-editable in Studio!)
  const resolvedPhotoUrl =
    (layer.photoSlotId ? context.slots.photos[layer.photoSlotId] : undefined) ??
    (layer.assetSlotId ? context.slots.assets[layer.assetSlotId] : undefined) ??
    (layer.type === "image" ? layer.content : undefined);

  const resolvedText =
    (layer.textSlotId ? context.slots.texts[layer.textSlotId] : undefined) ??
    layer.content ??
    "";

  if (layer.type === "image") {
    const innerImg = resolvedPhotoUrl ? (
      <Img
        src={resolvedPhotoUrl}
        style={{
          width: "100%",
          height: "100%",
          objectFit: style.objectFit ?? "cover",
          display: "block",
        }}
      />
    ) : (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: `linear-gradient(135deg, ${context.theme.accentColor}, #14161F)`,
        }}
      />
    );

    if (style.useMotionTile) {
      // MotionTile 3x3 mirrored grid wraps the media so beat kicks / zoom-outs never expose black edges
      const tileTransform = `translate3d(${(txPx - width / 2).toFixed(1)}px, ${(tyPx - height / 2).toFixed(1)}px, 0) rotateX(${state.rotateX.toFixed(2)}deg) rotateY(${state.rotateY.toFixed(2)}deg) rotate(${finalRotate.toFixed(2)}deg) skewX(${state.skewX.toFixed(2)}deg) scale(${finalScaleX.toFixed(4)}, ${finalScaleY.toFixed(4)})`;
      return (
        <div
          style={{
            position: "absolute",
            left: `${50 - widthPct / 2}%`,
            top: `${50 - (heightPct ?? 100) / 2}%`,
            width: `${widthPct}%`,
            height: `${heightPct ?? 100}%`,
            zIndex: layer.zIndex,
            opacity: finalOpacity,
            borderRadius: style.borderRadius ?? 0,
            overflow: "hidden",
            border:
              style.borderWidth && style.borderColor
                ? `${style.borderWidth}px solid ${style.borderColor}`
                : undefined,
            boxShadow: style.boxShadow,
            filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
            clipPath: hasClip
              ? `inset(${clipTop.toFixed(2)}% 0% ${clipBottom.toFixed(2)}% 0%)`
              : undefined,
            mixBlendMode: style.blendMode ?? "normal",
            pointerEvents: "none",
          }}
        >
          <MotionTile transform={tileTransform}>{innerImg}</MotionTile>
        </div>
      );
    }

    return (
      <div
        style={{
          ...wrapperStyle,
          borderRadius: style.borderRadius ?? 0,
          overflow: "hidden",
          border:
            style.borderWidth && style.borderColor
              ? `${style.borderWidth}px solid ${style.borderColor}`
              : undefined,
          boxShadow: style.boxShadow,
          backgroundColor: style.backgroundColor,
        }}
      >
        {innerImg}
      </div>
    );
  }

  if (layer.type === "text") {
    return (
      <div
        style={{
          ...wrapperStyle,
          fontFamily: resolvedFont,
          fontSize: style.fontSize ?? Math.round(Math.min(width, height) * 0.068),
          fontWeight: style.fontWeight ?? 700,
          color: style.color ?? context.foregroundColor,
          textAlign: style.textAlign ?? "center",
          letterSpacing: `${state.letterSpacingPx.toFixed(2)}px`,
          lineHeight: 1.12,
          textShadow: style.textShadow,
          backgroundColor: style.backgroundColor,
          borderRadius: style.borderRadius,
          border:
            style.borderWidth && style.borderColor
              ? `${style.borderWidth}px solid ${style.borderColor}`
              : undefined,
          padding: style.backgroundColor ? "14px 24px" : undefined,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {resolvedText}
      </div>
    );
  }

  if (layer.type === "svg_path") {
    const progress = Math.max(0, Math.min(1, state.strokeProgress));
    const pathD = layer.content?.trim() || "M 80 500 Q 500 220 920 500";
    const strokeColor = style.color ?? style.borderColor ?? context.theme.accentColor;
    const strokeWidth = style.borderWidth ?? 6;
    return (
      <div style={wrapperStyle}>
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          style={{ overflow: "visible", display: "block" }}
        >
          <path
            d={pathD}
            fill={style.backgroundColor ?? "none"}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - progress}
            style={{
              filter: style.boxShadow
                ? undefined
                : `drop-shadow(0 0 10px ${strokeColor}66)`,
            }}
          />
        </svg>
      </div>
    );
  }

  if (layer.type === "glass_card") {
    const blur = style.backdropBlurPx ?? 20;
    return (
      <div
        style={{
          ...wrapperStyle,
          borderRadius: style.borderRadius ?? 28,
          backgroundColor: style.backgroundColor ?? "rgba(255, 255, 255, 0.08)",
          backdropFilter: `blur(${blur}px)`,
          WebkitBackdropFilter: `blur(${blur}px)`,
          border: `${style.borderWidth ?? 1.5}px solid ${
            style.borderColor ?? "rgba(255, 255, 255, 0.22)"
          }`,
          boxShadow:
            style.boxShadow ??
            "0 24px 60px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems:
            style.textAlign === "left"
              ? "flex-start"
              : style.textAlign === "right"
                ? "flex-end"
                : "center",
          padding: "28px 34px",
          color: style.color ?? "#FFFFFF",
          fontFamily: resolvedFont,
          fontSize: style.fontSize ?? 32,
          fontWeight: style.fontWeight ?? 600,
          textAlign: style.textAlign ?? "center",
          textShadow: style.textShadow,
          overflow: "hidden",
        }}
      >
        {resolvedText}
      </div>
    );
  }

  if (layer.type === "gradient_orb") {
    const orbCore = style.color ?? style.backgroundColor ?? context.theme.accentColor;
    const orbOuter = style.backgroundColor ?? "transparent";
    return (
      <div
        style={{
          ...wrapperStyle,
          borderRadius: style.borderRadius ?? 9999,
          background: `radial-gradient(circle at 50% 50%, ${orbCore} 0%, ${orbCore}66 38%, ${orbOuter === orbCore ? "transparent" : orbOuter} 74%, transparent 100%)`,
          boxShadow: style.boxShadow,
        }}
      />
    );
  }

  // Default: "shape"
  return (
    <div
      style={{
        ...wrapperStyle,
        borderRadius: style.borderRadius ?? 0,
        backgroundColor: style.backgroundColor ?? style.color ?? context.theme.accentColor,
        border:
          style.borderWidth && style.borderColor
            ? `${style.borderWidth}px solid ${style.borderColor}`
            : undefined,
        boxShadow: style.boxShadow,
      }}
    />
  );
};

export const FreeformMotionCanvas: React.FC<{
  props: SceneFreeformMotionCanvas["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const globalFrame = context.sceneStartFrame + frame;

  const cam = evaluateCameraKeyframes(props.cameraKeyframes, frame);
  const bgCss = buildCanvasBackground(props.canvasBackground);

  const orderedLayers = [...props.layers]
    .map((layer, idx) => ({ layer, idx }))
    .sort((a, b) =>
      a.layer.zIndex !== b.layer.zIndex
        ? a.layer.zIndex - b.layer.zIndex
        : a.idx - b.idx
    );

  const cameraTransform = `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, ${cam.z.toFixed(1)}px) scale(${cam.scale.toFixed(4)}) rotateX(${cam.rotateX.toFixed(2)}deg) rotateY(${cam.rotateY.toFixed(2)}deg) rotate(${cam.rotate.toFixed(2)}deg)`;

  return (
    <AbsoluteFill
      style={{
        background: bgCss,
        overflow: "hidden",
        perspective: `${Math.round(props.perspectivePx)}px`,
        perspectiveOrigin: "50% 50%",
      }}
    >
      <AbsoluteFill
        style={{
          transform: cameraTransform,
          transformStyle: "preserve-3d",
          willChange: "transform",
        }}
      >
        {orderedLayers.map(({ layer }) => {
          if (frame < layer.startFrame || frame > layer.endFrame) {
            return null;
          }
          return (
            <FreeformLayerRenderer
              key={layer.id}
              layer={layer}
              frame={frame}
              globalFrame={globalFrame}
              fps={fps}
              width={width}
              height={height}
              context={context}
            />
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
