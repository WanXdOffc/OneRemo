import React from "react";
import { Composition } from "remotion";
import { MasterComposition, type MasterCompositionProps } from "./MasterComposition";
import type { MotionTemplateBlueprint } from "./schema";

const defaultBlueprint: MotionTemplateBlueprint = {
  version: "1.0",
  meta: {
    title: "OneRemo Starter",
    width: 1080,
    height: 1920,
    fps: 60,
    durationInFrames: 180,
  },
  theme: {
    lightBackground: "#FAF8FA",
    darkBackground: "#0A0A0D",
    primaryTextLight: "#FFFFFF",
    primaryTextDark: "#111111",
    accentColor: "#FF4D2D",
    secondaryAccent: "#1F6FEB",
    fontHeading: "Space Grotesk",
    fontBody: "Plus Jakarta Sans",
  },
  editableSlots: {
    photos: [],
    texts: [],
    assets: [],
  },
  scenes: [
    {
      id: "scene_1_intro",
      module: "KINETIC_TYPO_SOLO",
      startFrame: 0,
      durationInFrames: 180,
      backgroundTheme: "dark",
      camera: {
        zoomFrom: 1.0,
        zoomTo: 1.08,
        panX: 0,
        panY: 0,
        rotateDeg: 0,
        shakePreset: "none",
        easing: "easeOut",
      },
      transitionOut: {
        type: "cut",
        durationFrames: 0,
      },
      props: {
        layout: "center_stack",
        words: [
          {
            text: "OneRemo",
            atFrame: 0,
            highlight: true,
            tiltDeg: 0,
            animation: "spring_pop",
            showWaveform: false,
          },
        ],
      },
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="MasterComposition"
      component={MasterComposition}
      durationInFrames={defaultBlueprint.meta.durationInFrames}
      fps={defaultBlueprint.meta.fps}
      width={defaultBlueprint.meta.width}
      height={defaultBlueprint.meta.height}
      defaultProps={{ blueprint: defaultBlueprint } satisfies MasterCompositionProps}
    />
  );
};
