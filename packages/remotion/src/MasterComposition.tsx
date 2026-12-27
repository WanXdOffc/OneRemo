import React from "react";
import { AbsoluteFill } from "remotion";
import type { MotionTemplateBlueprint } from "./schema";

export type MasterCompositionProps = {
  blueprint: MotionTemplateBlueprint;
};

export const MasterComposition: React.FC<MasterCompositionProps> = ({
  blueprint,
}) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: blueprint.theme.darkBackground,
        color: blueprint.theme.primaryTextLight,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: blueprint.theme.fontHeading,
      }}
    >
      <div style={{ textAlign: "center", padding: 48 }}>
        <div style={{ fontSize: 56, fontWeight: 700 }}>
          {blueprint.meta.title}
        </div>
        <div style={{ fontSize: 28, marginTop: 16, opacity: 0.75 }}>
          {blueprint.scenes.length} scenes ready
        </div>
      </div>
    </AbsoluteFill>
  );
};
