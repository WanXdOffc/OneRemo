import React from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import { PostmarkStamp, StarburstBadge } from "../effects/DoodleProps";
import { AutoFitText } from "../effects/KineticText";
import { MotionTile } from "../effects/MotionTile";
import {
  ProceduralBackground,
  type ProceduralBgStyle,
} from "../effects/ProceduralBackground";
import { StickerCutout } from "../effects/StickerCutout";
import { StopMotionWrapper } from "../effects/StopMotionWrapper";
import { WorldCamera, WorldNode } from "../effects/WorldCamera";
import {
  evaluateCameraKeyframes,
  evaluateLayerKeyframes,
} from "../effects/keyframeEngine";
import { computeBeatPhysics } from "../effects/physics";
import {
  CollageTextRenderer,
  isCollageTextStyle,
  RubberStampText,
} from "../typography/CollageTextStyles";
import { useCuratedFont } from "../typography/fonts";
import type {
  FreeformCanvasBackground,
  FreeformLayer,
  SceneFreeformMotionCanvas,
} from "../schema";
import {
  resolvePhotoOrCutout,
  type SceneRenderContext,
} from "../utils/slots";

const PROCEDURAL_BG_TYPES: ReadonlySet<string> = new Set<ProceduralBgStyle>([
  "notebook_lined",
  "blueprint_grid",
  "comic_sunburst",
  "halftone_radial",
  "crumpled_kraft",
]);

function isProceduralBg(
  type: FreeformCanvasBackground["type"]
): type is ProceduralBgStyle {
  return PROCEDURAL_BG_TYPES.has(type);
}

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
  worldSpaceMode: boolean;
  context: SceneRenderContext;
}> = ({
  layer,
  frame,
  globalFrame,
  fps,
  width,
  height,
  worldSpaceMode,
  context,
}) => {
  // Always load curated font unconditionally to respect React hook ordering
  const resolvedFont = useCuratedFont(
    layer.style.fontFamily ?? context.theme.fontHeading
  );

  const state = evaluateLayerKeyframes(layer.keyframes, frame);
  const style = layer.style ?? {};
  const layerLocalFrame = Math.max(0, frame - layer.startFrame);
  const minDim = Math.min(width, height);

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

  const layerZPx = layer.zPx ?? style.zPx ?? 0;
  const layerDepthBlurPx = Math.max(0, layer.depthBlurPx ?? style.depthBlurPx ?? 0);

  const finalScaleX = Math.max(0, state.scale * state.scaleX + beatScaleDelta);
  const finalScaleY = Math.max(0, state.scale * state.scaleY + beatScaleDelta);
  const finalRotate = state.rotate + beatRotateDelta;
  const finalBlur = Math.max(
    0,
    state.blurPx + beatBlurDelta + (worldSpaceMode ? 0 : layerDepthBlurPx)
  );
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
    (layer.type === "text" ||
    layer.type === "starburst" ||
    layer.type === "stamp_badge"
      ? undefined
      : layer.type === "svg_path"
        ? 100
        : 40);

  const pixelWidth = Math.round((widthPct / 100) * width);
  const pixelHeight =
    heightPct !== undefined ? Math.round((heightPct / 100) * height) : undefined;

  const wrapperStyle: React.CSSProperties = worldSpaceMode
    ? {
        position: "relative",
        width: "100%",
        height: pixelHeight !== undefined ? "100%" : undefined,
        transform: `skewX(${state.skewX.toFixed(2)}deg) scale(${finalScaleX.toFixed(4)}, ${finalScaleY.toFixed(4)})`,
        transformStyle: "preserve-3d",
        willChange: "transform, opacity",
        filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
        clipPath: hasClip
          ? `inset(${clipTop.toFixed(2)}% 0% ${clipBottom.toFixed(2)}% 0%)`
          : undefined,
        mixBlendMode: style.blendMode ?? "normal",
        pointerEvents: "none",
      }
    : {
        position: "absolute",
        left: 0,
        top: 0,
        width: `${widthPct}%`,
        height: heightPct !== undefined ? `${heightPct}%` : undefined,
        zIndex: layer.zIndex,
        opacity: finalOpacity,
        transform: `translate3d(${txPx.toFixed(1)}px, ${tyPx.toFixed(1)}px, ${layerZPx.toFixed(1)}px) translate3d(-50%, -50%, 0) rotateX(${state.rotateX.toFixed(2)}deg) rotateY(${state.rotateY.toFixed(2)}deg) rotate(${finalRotate.toFixed(2)}deg) skewX(${state.skewX.toFixed(2)}deg) scale(${finalScaleX.toFixed(4)}, ${finalScaleY.toFixed(4)})`,
        transformStyle: "preserve-3d",
        willChange: "transform, opacity",
        filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
        clipPath: hasClip
          ? `inset(${clipTop.toFixed(2)}% 0% ${clipBottom.toFixed(2)}% 0%)`
          : undefined,
        mixBlendMode: style.blendMode ?? "normal",
        pointerEvents: "none",
      };

  const wrapForSpace = (nodeContent: React.ReactNode): React.ReactNode => {
    if (!worldSpaceMode) {
      return nodeContent;
    }
    const worldX = ((state.xPct - 50) / 100) * width;
    const worldY = ((state.yPct - 50) / 100) * height + beatYKick;
    return (
      <WorldNode
        x={worldX}
        y={worldY}
        z={layerZPx}
        rotateX={state.rotateX}
        rotateY={state.rotateY}
        rotateZ={finalRotate}
        depthBlur={layerDepthBlurPx}
        opacity={finalOpacity}
        width={pixelWidth}
        height={pixelHeight}
        zIndex={layer.zIndex}
      >
        {nodeContent}
      </WorldNode>
    );
  };

  // Resolve bound slots (auto-editable in Studio, with automatic cutout support!)
  const photoResolution = layer.photoSlotId
    ? resolvePhotoOrCutout(context.slots, layer.photoSlotId)
    : { src: undefined, isCutout: false };
  const resolvedPhotoUrl =
    (style.useCutout
      ? photoResolution.src
      : layer.photoSlotId
        ? context.slots.photos[layer.photoSlotId]
        : undefined) ??
    photoResolution.src ??
    (layer.assetSlotId ? context.slots.assets[layer.assetSlotId] : undefined) ??
    (layer.type === "image" ? layer.content : undefined);
  const isTrueCutout = Boolean(style.useCutout && photoResolution.isCutout);

  const resolvedText =
    (layer.textSlotId ? context.slots.texts[layer.textSlotId] : undefined) ??
    layer.content ??
    "";

  if (layer.type === "image") {
    const useSticker = Boolean(
      style.stickerOutline || style.useCutout || style.duotoneEchoColor
    );

    const innerImg = resolvedPhotoUrl ? (
      <Img
        src={resolvedPhotoUrl}
        style={{
          width: "100%",
          height: "100%",
          objectFit: style.objectFit ?? (isTrueCutout ? "contain" : "cover"),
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

    if (useSticker && !style.useMotionTile) {
      const t = frame / Math.max(1, fps);
      const echoCfg = style.duotoneEchoColor
        ? {
            color: style.duotoneEchoColor,
            offsetX: -18 + Math.sin(t * 2.0) * 8,
            offsetY: 14 + Math.cos(t * 1.7) * 6,
            opacity: 0.92,
          }
        : undefined;

      return wrapForSpace(
        <div
          style={{
            ...wrapperStyle,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <StickerCutout
            borderWidth={12}
            borderColor={style.borderColor ?? "#FFFFFF"}
            dropShadow
            duotoneEcho={echoCfg}
            style={{ width: "100%", height: "100%" }}
          >
            {isTrueCutout ? (
              innerImg
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: style.borderRadius ?? 28,
                  overflow: "hidden",
                  border: style.borderWidth
                    ? `${style.borderWidth}px solid ${style.borderColor ?? "#141210"}`
                    : "4px solid #141210",
                }}
              >
                {innerImg}
              </div>
            )}
          </StickerCutout>
        </div>
      );
    }

    if (style.useMotionTile && !worldSpaceMode) {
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

    return wrapForSpace(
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

  if (layer.type === "starburst") {
    const badgeSize = Math.round((widthPct / 100) * minDim);
    return wrapForSpace(
      <div
        style={{
          ...wrapperStyle,
          width: badgeSize,
          height: badgeSize,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <StarburstBadge
          size={badgeSize}
          points={16}
          innerRatio={0.62}
          fillColor={style.backgroundColor ?? style.color ?? "#FFD447"}
          outerOutlineColor="#FFFFFF"
          inkOutlineColor={style.borderColor ?? "#121318"}
          startFrame={layer.startFrame}
          spinDegPerSec={12}
          label={resolvedText || undefined}
          labelColor={style.color ?? "#121318"}
          fontFamily={resolvedFont}
          fontSize={style.fontSize}
        />
      </div>
    );
  }

  if (layer.type === "stamp_badge") {
    const labelText = resolvedText || "STAMP";
    const stampColor = style.color ?? style.borderColor ?? "#C92A2A";
    const isCircularPostmark =
      style.borderRadius !== undefined && style.borderRadius >= 500;

    return wrapForSpace(
      <div
        style={{
          ...wrapperStyle,
          width: "auto",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {isCircularPostmark ? (
          <PostmarkStamp
            topText={labelText}
            centerText="2026"
            bottomText="AIR MAIL"
            inkColor={stampColor}
            size={Math.round((widthPct / 100) * minDim * 0.65)}
            startFrame={layer.startFrame}
            tiltDeg={0}
            fontFamily={resolvedFont}
          />
        ) : (
          <RubberStampText
            text={labelText}
            localFrame={layerLocalFrame}
            fps={fps}
            fontFamily={resolvedFont}
            fontSize={style.fontSize ?? Math.round(minDim * 0.062)}
            fontWeight={style.fontWeight ?? 900}
            stampColor={stampColor}
            tiltDeg={0}
            opacity={1}
          />
        )}
      </div>
    );
  }

  if (layer.type === "text") {
    const fontSize = style.fontSize ?? Math.round(minDim * 0.068);
    if (style.textAnimation) {
      return wrapForSpace(
        <div
          style={{
            ...wrapperStyle,
            display: "flex",
            alignItems: "center",
            justifyContent:
              style.textAlign === "left"
                ? "flex-start"
                : style.textAlign === "right"
                  ? "flex-end"
                  : "center",
          }}
        >
          <AutoFitText
            text={resolvedText}
            maxWidth={pixelWidth}
            maxFontSize={fontSize}
            minFontSize={Math.max(18, Math.round(fontSize * 0.45))}
            font={layer.style.fontFamily ?? context.theme.fontHeading}
            fontWeight={style.fontWeight ?? 800}
            textColor={style.color ?? context.foregroundColor}
            accentColor={style.backgroundColor ?? context.theme.accentColor}
            animation={style.textAnimation}
            textStyle={style.textStyle ?? "solid"}
            atFrame={layer.startFrame}
            endFrame={layer.endFrame}
            align={style.textAlign ?? "center"}
            letterSpacing={`${state.letterSpacingPx.toFixed(2)}px`}
          />
        </div>
      );
    }

    if (style.textStyle && isCollageTextStyle(style.textStyle)) {
      return wrapForSpace(
        <div
          style={{
            ...wrapperStyle,
            display: "flex",
            alignItems: "center",
            justifyContent:
              style.textAlign === "left"
                ? "flex-start"
                : style.textAlign === "right"
                  ? "flex-end"
                  : "center",
          }}
        >
          <CollageTextRenderer
            stylePreset={style.textStyle}
            text={resolvedText}
            localFrame={layerLocalFrame}
            fps={fps}
            fontFamily={resolvedFont}
            fontSize={fontSize}
            fontWeight={style.fontWeight ?? 800}
            textColor={style.color ?? context.foregroundColor}
            accentColor={style.backgroundColor ?? context.theme.accentColor}
            fillColor={style.backgroundColor ?? style.color}
            strokeColor={style.borderColor}
            bubbleTail={style.bubbleTail ?? "bottom"}
            tiltDeg={0}
            letterSpacing={`${state.letterSpacingPx.toFixed(2)}px`}
            opacity={1}
          />
        </div>
      );
    }

    return wrapForSpace(
      <div
        style={{
          ...wrapperStyle,
          fontFamily: resolvedFont,
          fontSize,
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
    return wrapForSpace(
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
    return wrapForSpace(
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
    return wrapForSpace(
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
  return wrapForSpace(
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

  const useWorldSpace = Boolean(props.worldSpaceMode);
  const cam = useWorldSpace
    ? null
    : evaluateCameraKeyframes(props.cameraKeyframes, frame);
  const useProcedural = isProceduralBg(props.canvasBackground.type);
  const bgCss = useProcedural ? undefined : buildCanvasBackground(props.canvasBackground);

  const orderedLayers = [...props.layers]
    .map((layer, idx) => ({ layer, idx }))
    .sort((a, b) =>
      a.layer.zIndex !== b.layer.zIndex
        ? a.layer.zIndex - b.layer.zIndex
        : a.idx - b.idx
    );

  const cameraTransform = cam
    ? `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, ${cam.z.toFixed(1)}px) scale(${cam.scale.toFixed(4)}) rotateX(${cam.rotateX.toFixed(2)}deg) rotateY(${cam.rotateY.toFixed(2)}deg) rotate(${cam.rotate.toFixed(2)}deg)`
    : undefined;

  const hiddenSet = new Set(context.hiddenLayerIds ?? []);

  const renderedLayers = orderedLayers.map(({ layer }) => {
    if (hiddenSet.has(layer.id)) {
      return null;
    }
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
        worldSpaceMode={useWorldSpace}
        context={context}
      />
    );
  });

  const stage = (
    <AbsoluteFill
      style={{
        background: bgCss,
        overflow: "hidden",
        perspective: useWorldSpace ? undefined : `${Math.round(props.perspectivePx)}px`,
        perspectiveOrigin: useWorldSpace ? undefined : "50% 50%",
      }}
    >
      {useProcedural && isProceduralBg(props.canvasBackground.type) && (
        <ProceduralBackground
          bgStyle={props.canvasBackground.type}
          primaryColor={props.canvasBackground.colors[0]}
          secondaryColor={props.canvasBackground.colors[1]}
          accentColor={props.canvasBackground.colors[2]}
          rayCount={props.canvasBackground.rayCount}
          spinDegPerSec={props.canvasBackground.spinDegPerSec}
          grainOpacity={props.canvasBackground.grainOpacity}
        />
      )}

      {useWorldSpace ? (
        <WorldCamera
          cameraKeyframes={props.cameraKeyframes}
          perspectivePx={props.perspectivePx}
          motionBlurIntensity={props.motionBlurIntensity ?? 1}
          driftIntensity={props.driftIntensity ?? 1}
        >
          {renderedLayers}
        </WorldCamera>
      ) : (
        <AbsoluteFill
          style={{
            transform: cameraTransform,
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
          {renderedLayers}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );

  if (props.stopMotionFps && props.stopMotionFps < fps) {
    return (
      <StopMotionWrapper
        posterizeFps={props.stopMotionFps}
        lineBoilIntensity={0.26}
        tactileWobble={0.18}
      >
        {stage}
      </StopMotionWrapper>
    );
  }

  return stage;
};
