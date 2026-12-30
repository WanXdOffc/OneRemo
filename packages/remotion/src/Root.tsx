import React from "react";
import { Composition, Folder, type CalculateMetadataFunction } from "remotion";
import jedagJedugRaw from "../../../shared/examples/jedag-jedug.golden.json";
import jjTimurRaw from "../../../shared/examples/jj-timur-su-panas.golden.json";
import lirikVideoRaw from "../../../shared/examples/lirik-video.golden.json";
import lirikVscodeRaw from "../../../shared/examples/lirik-vscode.golden.json";
import negoroAnginRaw from "../../../shared/examples/negoro-angin.golden.json";
import scrapbookPolaroidRaw from "../../../shared/examples/scrapbook-polaroid-motion.golden.json";
import pastelMographRaw from "../../../shared/examples/pastel-mograph-cutout.golden.json";
import multiappSocialRaw from "../../../shared/examples/multiapp-social-story.golden.json";
import polaroidIgOrbitRaw from "../../../shared/examples/polaroid-ig-orbit-reel.golden.json";
import volumetricCloudHeavenRaw from "../../../shared/examples/volumetric-cloud-heaven.golden.json";
import paparazziWorldRaw from "../../../shared/examples/paparazzi-3d-world-journey.golden.json";
import mauveDoodleJjRaw from "../../../shared/examples/mauve-doodle-sticker-jj.golden.json";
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
const pastelMographBlueprint = MotionTemplateBlueprintSchema.parse(
  pastelMographRaw
);
const multiappSocialBlueprint = MotionTemplateBlueprintSchema.parse(
  multiappSocialRaw
);
const polaroidIgOrbitBlueprint = MotionTemplateBlueprintSchema.parse(
  polaroidIgOrbitRaw
);
const volumetricCloudHeavenBlueprint = MotionTemplateBlueprintSchema.parse(
  volumetricCloudHeavenRaw
);
const paparazziWorldBlueprint = MotionTemplateBlueprintSchema.parse(
  paparazziWorldRaw
);
const mauveDoodleJjBlueprint = MotionTemplateBlueprintSchema.parse(
  mauveDoodleJjRaw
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
        id="PastelMographCutout"
        component={MasterComposition}
        durationInFrames={pastelMographBlueprint.meta.durationInFrames}
        fps={pastelMographBlueprint.meta.fps}
        width={pastelMographBlueprint.meta.width}
        height={pastelMographBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: pastelMographBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="MultiappSocialStory"
        component={MasterComposition}
        durationInFrames={multiappSocialBlueprint.meta.durationInFrames}
        fps={multiappSocialBlueprint.meta.fps}
        width={multiappSocialBlueprint.meta.width}
        height={multiappSocialBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: multiappSocialBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="PolaroidIgOrbitReel"
        component={MasterComposition}
        durationInFrames={polaroidIgOrbitBlueprint.meta.durationInFrames}
        fps={polaroidIgOrbitBlueprint.meta.fps}
        width={polaroidIgOrbitBlueprint.meta.width}
        height={polaroidIgOrbitBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: polaroidIgOrbitBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="VolumetricCloudHeaven"
        component={MasterComposition}
        durationInFrames={volumetricCloudHeavenBlueprint.meta.durationInFrames}
        fps={volumetricCloudHeavenBlueprint.meta.fps}
        width={volumetricCloudHeavenBlueprint.meta.width}
        height={volumetricCloudHeavenBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: volumetricCloudHeavenBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="Paparazzi3DWorldJourney"
        component={MasterComposition}
        durationInFrames={paparazziWorldBlueprint.meta.durationInFrames}
        fps={paparazziWorldBlueprint.meta.fps}
        width={paparazziWorldBlueprint.meta.width}
        height={paparazziWorldBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: paparazziWorldBlueprint,
        } satisfies MasterCompositionProps}
      />

      <Composition
        id="MauveDoodleStickerJj"
        component={MasterComposition}
        durationInFrames={mauveDoodleJjBlueprint.meta.durationInFrames}
        fps={mauveDoodleJjBlueprint.meta.fps}
        width={mauveDoodleJjBlueprint.meta.width}
        height={mauveDoodleJjBlueprint.meta.height}
        calculateMetadata={calculateBlueprintMetadata}
        defaultProps={{
          blueprint: mauveDoodleJjBlueprint,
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
