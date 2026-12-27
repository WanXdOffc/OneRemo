import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MotionTemplateBlueprintSchema } from "../src/schema";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const goldenPath = path.join(
  repoRoot,
  "shared",
  "examples",
  "negoro-angin.golden.json"
);

// 1. Validate golden example
const goldenRaw = JSON.parse(fs.readFileSync(goldenPath, "utf-8"));
const goldenParsed = MotionTemplateBlueprintSchema.parse(goldenRaw);
if (goldenParsed.scenes.length !== 6) {
  throw new Error(`Expected 6 scenes in golden blueprint, got ${goldenParsed.scenes.length}`);
}

// 2. Validate CODE_EDITOR_WINDOW (full + defaults)
const codeEditorBlueprint = {
  version: "1.0" as const,
  meta: {
    title: "Code Showcase",
    width: 1080 as const,
    height: 1920 as const,
    fps: 60 as const,
    durationInFrames: 300,
  },
  theme: {
    lightBackground: "#F8F7F4",
    darkBackground: "#0D0E11",
    primaryTextLight: "#F4F5F7",
    primaryTextDark: "#141413",
    accentColor: "#FF4D2D",
    secondaryAccent: "#1F6FEB",
    fontHeading: "Space Grotesk" as const,
    fontBody: "JetBrains Mono" as const,
  },
  editableSlots: {
    photos: [],
    texts: [],
    assets: [],
    audio: null,
  },
  scenes: [
    {
      id: "scene_code_full",
      module: "CODE_EDITOR_WINDOW" as const,
      startFrame: 0,
      durationInFrames: 180,
      backgroundTheme: "dark" as const,
      camera: {
        zoomFrom: 1.0,
        zoomTo: 1.05,
        shakePreset: "none" as const,
        easing: "easeOut" as const,
      },
      transitionOut: {
        type: "cut" as const,
        durationFrames: 0,
      },
      props: {
        fileName: "render.ts",
        language: "typescript",
        codeSnippet: "export const fps = 60;\nconsole.log('OneRemo');",
        theme: "dracula" as const,
        typingSpeed: 30,
        highlightLines: [1, 2],
        showTerminalOutput: true,
        terminalText: "$ pnpm dev:worker",
        tiltDeg: -5,
      },
    },
    {
      id: "scene_code_defaults",
      module: "CODE_EDITOR_WINDOW" as const,
      startFrame: 180,
      durationInFrames: 120,
      backgroundTheme: "dark" as const,
      camera: {
        zoomFrom: 1.0,
        zoomTo: 1.0,
        shakePreset: "none" as const,
        easing: "linear" as const,
      },
      transitionOut: {
        type: "cut" as const,
        durationFrames: 0,
      },
      props: {
        fileName: "main.py",
        language: "python",
        codeSnippet: "print('hello')",
      },
    },
  ],
};

const parsedCode = MotionTemplateBlueprintSchema.parse(codeEditorBlueprint);
const defaultScene = parsedCode.scenes[1];
if (
  defaultScene.module !== "CODE_EDITOR_WINDOW" ||
  defaultScene.props.theme !== "dark" ||
  defaultScene.props.typingSpeed !== 24 ||
  defaultScene.props.highlightLines.length !== 0 ||
  defaultScene.props.showTerminalOutput !== false ||
  defaultScene.props.terminalText !== "" ||
  defaultScene.props.tiltDeg !== 0
) {
  throw new Error("CODE_EDITOR_WINDOW default values mismatch");
}

// 3. Ensure invalid theme & unknown prop are rejected
const invalidThemeResult = MotionTemplateBlueprintSchema.safeParse({
  ...codeEditorBlueprint,
  scenes: [
    {
      ...codeEditorBlueprint.scenes[0],
      props: {
        ...codeEditorBlueprint.scenes[0].props,
        theme: "solarized",
      },
    },
  ],
});
if (invalidThemeResult.success) {
  throw new Error("Expected invalid CODE_EDITOR_WINDOW theme to fail validation");
}

const extraFieldResult = MotionTemplateBlueprintSchema.safeParse({
  ...codeEditorBlueprint,
  scenes: [
    {
      ...codeEditorBlueprint.scenes[0],
      props: {
        ...codeEditorBlueprint.scenes[0].props,
        unknownField: true,
      },
    },
  ],
});
if (extraFieldResult.success) {
  throw new Error("Expected extra field on CODE_EDITOR_WINDOW props to fail validation");
}

console.log("OK: Zod schema validated golden blueprint & CODE_EDITOR_WINDOW fixtures.");
