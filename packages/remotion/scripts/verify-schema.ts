import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MotionTemplateBlueprintSchema } from "../src/schema";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const examplesDir = path.join(repoRoot, "shared", "examples");

const goldenFiles = [
  "negoro-angin.golden.json",
  "jedag-jedug.golden.json",
  "jj-timur-su-panas.golden.json",
  "lirik-vscode.golden.json",
  "lirik-video.golden.json",
];

// 1. Validate all 4 Golden JSON blueprints
for (const file of goldenFiles) {
  const fullPath = path.join(examplesDir, file);
  const raw = JSON.parse(fs.readFileSync(fullPath, "utf-8"));
  const parsed = MotionTemplateBlueprintSchema.parse(raw);
  console.log(
    `  [PASS] ${file} -> "${parsed.meta.title}" (${parsed.meta.width}x${parsed.meta.height}, ${parsed.scenes.length} scenes, ${parsed.meta.durationInFrames}f @ ${parsed.meta.fps}fps)`
  );
}

// 2. Validate CODE_EDITOR_WINDOW defaults & strict rejections
const vscodeRaw = JSON.parse(
  fs.readFileSync(path.join(examplesDir, "lirik-vscode.golden.json"), "utf-8")
);
const minimalCodeScene = {
  ...vscodeRaw,
  scenes: [
    {
      ...vscodeRaw.scenes[0],
      props: {
        fileName: "main.py",
        language: "python",
        codeSnippet: "print('hello')",
      },
    },
  ],
};
const parsedMin = MotionTemplateBlueprintSchema.parse(minimalCodeScene);
const minScene = parsedMin.scenes[0];
if (
  minScene.module !== "CODE_EDITOR_WINDOW" ||
  minScene.props.theme !== "dark" ||
  minScene.props.typingSpeed !== 24 ||
  minScene.props.highlightLines.length !== 0 ||
  minScene.props.showTerminalOutput !== false ||
  minScene.props.terminalText !== "" ||
  minScene.props.tiltDeg !== 0 ||
  minScene.props.cameraMode !== "window"
) {
  throw new Error("CODE_EDITOR_WINDOW default values mismatch");
}

const invalidThemeResult = MotionTemplateBlueprintSchema.safeParse({
  ...vscodeRaw,
  scenes: [
    {
      ...vscodeRaw.scenes[0],
      props: {
        ...vscodeRaw.scenes[0].props,
        theme: "solarized",
      },
    },
  ],
});
if (invalidThemeResult.success) {
  throw new Error("Expected invalid CODE_EDITOR_WINDOW theme to fail validation");
}

console.log("OK: Zod schema validated all 4 golden blueprints & strict checks.");
