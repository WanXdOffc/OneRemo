import React from "react";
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
import { EASING_EXPO_OUT } from "../effects/physics";
import type { SceneDeviceCameraIntro } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface DeviceCameraIntroProps {
  props: SceneDeviceCameraIntro["props"];
  context: SceneRenderContext;
}

export const DeviceCameraIntro: React.FC<DeviceCameraIntroProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { theme, slots, sceneDurationInFrames, backgroundColor, foregroundColor } =
    context;

  const deviceImg = slots.assets[props.deviceAssetSlot];

  const introSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  // Aggressive zoom-in straight into the upper-left sapphire camera lens:
  // scale 1.0 -> 4.5 with Easing.in(Easing.exp) carrying right through the 14f overlap into Scene 2!
  const diveStart = Math.round(sceneDurationInFrames * 0.42);
  const lensZoom = props.zoomIntoLensAtEnd
    ? interpolate(frame, [diveStart, sceneDurationInFrames + 12], [1.0, 4.5], {
        easing: Easing.in(Easing.exp),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;

  const deviceFade = props.zoomIntoLensAtEnd
    ? interpolate(
        frame,
        [sceneDurationInFrames - 18, sceneDurationInFrames + 10],
        [1, 0],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }
      )
    : 1;

  const deviceRiseY = interpolate(introSpring, [0, 1], [180, 0]);
  const glintProgress = interpolate(
    frame % Math.max(45, Math.round(fps * 1.4)),
    [0, 36],
    [-220, 340],
    {
      easing: EASING_EXPO_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
  const glintOpacity = props.lensGlint
    ? interpolate(Math.sin((frame / fps) * 4.2), [-1, 1], [0.3, 0.95])
    : 0;

  // Move typography smoothly via translate3d from above camera bump -> center dark canvas
  const textOffsetY = interpolate(
    frame,
    [diveStart, Math.round(sceneDurationInFrames * 0.72)],
    [330, 860],
    {
      easing: EASING_EXPO_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "flex-start",
      }}
    >
      {/* Oversized Titanium iPhone Pro Triple-Camera Bump rising from bottom half */}
      <div
        style={{
          position: "absolute",
          top: 560,
          width: 980,
          height: 980,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: deviceFade,
          transform: `translate3d(0, ${deviceRiseY.toFixed(1)}px, 0) scale(${lensZoom.toFixed(4)}) rotate(-6deg)`,
          transformOrigin: "33% 34%",
          willChange: "transform, opacity",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 920,
            height: 920,
            borderRadius: 168,
            background:
              "linear-gradient(150deg, #E2E4EA 0%, #BFC3CE 42%, #8F94A2 100%)",
            padding: 36,
            boxShadow:
              "0 -20px 100px rgba(255,255,255,0.12), inset 0 4px 12px rgba(255,255,255,0.75)",
            overflow: "hidden",
          }}
        >
          {deviceImg ? (
            <Img
              src={deviceImg}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                borderRadius: 136,
              }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: 136,
                background: "linear-gradient(145deg, #D0D3DC, #9FA4B2)",
              }}
            />
          )}

          {props.lensGlint && (
            <div
              style={{
                position: "absolute",
                inset: -80,
                background: `linear-gradient(125deg, transparent 38%, rgba(255,255,255,${(glintOpacity * 0.42).toFixed(2)}) 50%, transparent 62%)`,
                transform: `translateX(${glintProgress.toFixed(1)}px)`,
                pointerEvents: "none",
              }}
            />
          )}
        </div>
      </div>

      {/* Editorial Kinetic Words */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 64,
          right: 64,
          zIndex: 10,
          display: "flex",
          justifyContent: "center",
          transform: `translate3d(0, ${textOffsetY.toFixed(1)}px, 0)`,
          willChange: "transform",
        }}
      >
        <ActiveWordsRenderer
          words={props.words}
          font={theme.fontHeading}
          fontSize={124}
          fontWeight={800}
          textColor={foregroundColor}
          accentColor={theme.accentColor}
          highlightStyle="text"
        />
      </div>
    </AbsoluteFill>
  );
};
