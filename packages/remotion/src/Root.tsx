import React from "react";
import { Composition, Folder, type CalculateMetadataFunction } from "remotion";
import jedagJedugRaw from "../../../shared/examples/jedag-jedug.golden.json";
import jjTimurRaw from "../../../shared/examples/jj-timur-su-panas.golden.json";
import lirikVideoRaw from "../../../shared/examples/lirik-video.golden.json";
import lirikVscodeRaw from "../../../shared/examples/lirik-vscode.golden.json";
import negoroAnginRaw from "../../../shared/examples/negoro-angin.golden.json";
import scrapbookPolaroidRaw from "../../../shared/examples/scrapbook-polaroid-motion.golden.json";
import { SCENE_MODULES_LAB } from "./lab/sceneModulesLab";
import {
  MasterComposition,
  type MasterCompositionProps,
} from "./MasterComposition";
import { MotionTemplateBlueprintSchema } from "./schema";

const negoroAnginBlueprint = MotionTemplateBlueprintSchema.parse(negoroAnginRaw);
const jedagJedugBlueprint = MotionTemplateBlueprintSchema.parse(jedagJedugRaw);
const jjTimurBlueprint = MotionTemplateBlueprintSchema.parse(jjTimurRaw);
const lirikVscodeBlueprint = MotionTemplateBlueprintSchema.parse(lirikVscodeRaw);
const lirikVideoBlueprint = MotionTemplateBlueprintSchema.parse(lirikVideoRaw);
const scrapbookPolaroidBlueprint = MotionTemplateBlueprintSchema.parse(
  scrapbookPolaroidRaw
);

const calculateBlueprintMetadata: CalculateMetadataFunction<
  MasterCompositionProps
> = ({ props }) => {
  return {
    durationInFrames: props.blueprint.meta.durationInFrames,
    fps: props.blueprint.meta.fps,
    width: props.blueprint.meta.width,
    height: props.blueprint.meta.height,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="NegoroAngin"
        component={MasterComposition}
        durationInFrames={negoroAnginBlueprint.meta.durationInFrames}
        fps={negoroAnginBlueprint.meta.fps}
        width={negoroAnginBlueprint.meta.width}
        height={negoroAnginBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: negoroAnginBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="JedagJedug"
        component={MasterComposition}
        durationInFrames={jedagJedugBlueprint.meta.durationInFrames}
        fps={jedagJedugBlueprint.meta.fps}
        width={jedagJedugBlueprint.meta.width}
        height={jedagJedugBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: jedagJedugBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="JJTimurSuPanas"
        component={MasterComposition}
        durationInFrames={jjTimurBlueprint.meta.durationInFrames}
        fps={jjTimurBlueprint.meta.fps}
        width={jjTimurBlueprint.meta.width}
        height={jjTimurBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: jjTimurBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="LirikVSCode"
        component={MasterComposition}
        durationInFrames={lirikVscodeBlueprint.meta.durationInFrames}
        fps={lirikVscodeBlueprint.meta.fps}
        width={lirikVscodeBlueprint.meta.width}
        height={lirikVscodeBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: lirikVscodeBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="LirikVideo"
        component={MasterComposition}
        durationInFrames={lirikVideoBlueprint.meta.durationInFrames}
        fps={lirikVideoBlueprint.meta.fps}
        width={lirikVideoBlueprint.meta.width}
        height={lirikVideoBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: lirikVideoBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="ScrapbookPolaroidMotion"
        component={MasterComposition}
        durationInFrames={scrapbookPolaroidBlueprint.meta.durationInFrames}
        fps={scrapbookPolaroidBlueprint.meta.fps}
        width={scrapbookPolaroidBlueprint.meta.width}
        height={scrapbookPolaroidBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: scrapbookPolaroidBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="MasterComposition"
        component={MasterComposition}
        durationInFrames={negoroAnginBlueprint.meta.durationInFrames}
        fps={negoroAnginBlueprint.meta.fps}
        width={negoroAnginBlueprint.meta.width}
        height={negoroAnginBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: negoroAnginBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Folder name="Scene-Modules-Lab">
        {SCENE_MODULES_LAB.map((entry) => (
          <Composition
            key={entry.id}
            id={entry.id}
            component={MasterComposition}
            durationInFrames={entry.blueprint.meta.durationInFrames}
            fps={entry.blueprint.meta.fps}
            width={entry.blueprint.meta.width}
            height={entry.blueprint.meta.height}
            calculateMetadata={calculateBlueprintMetadata}
            defaultProps={{
              blueprint: entry.blueprint,
            } satisfies MasterCompositionProps}
          />
        ))}
      </Folder>
    </>
  );
};
