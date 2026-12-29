import assert from "node:assert/strict";
import {
  applyLyricsOffsetAndSlotsToScene,
  computeZeroDriftSceneSchedule,
} from "../src/MasterComposition";
import { computeWorldCameraVelocityBlur } from "../src/effects/WorldCamera";
import { computeAutoFitFontSize } from "../src/effects/KineticText";
import { SCENE_MODULES_LAB } from "../src/lab/sceneModulesLab";
import { MotionTemplateBlueprintSchema, type Scene } from "../src/schema";

// ============================================================================
// 1. Verify Zero-Drift Timeline across 10 contiguous scenes with 14f overlaps
// ============================================================================
const tenScenes: Scene[] = Array.from({ length: 10 }, (_, idx) => {
  const startFrame = idx * 120;
  return {
    id: `scene_${idx + 1}`,
    module: "KINETIC_TYPO_SOLO",
    startFrame,
    durationInFrames: 120,
    backgroundTheme: idx % 2 === 0 ? "dark" : "light",
    camera: {
      zoomFrom: 1.0,
      zoomTo: 1.04,
      panX: 0,
      panY: 0,
      rotateDeg: 0,
      shakePreset: "none",
      easing: "expoOut",
    },
    transitionOut: {
      type: idx < 9 ? "whip_pan_left" : "cut",
      durationFrames: idx < 9 ? 14 : 0,
    },
    props: {
      layout: "center_stack",
      visualStyle: "editorial",
      tickerText: "",
      hudLabel: "",
      echoSubtitle: "",
      showBottomWaveform: false,
      words: [
        {
          text: `Lyric ${idx + 1}`,
          textSlotId: `slot_${idx + 1}`,
          atFrame: 15,
          endFrame: 95,
          highlight: false,
          tiltDeg: 0,
          animation: "char_spring_bounce",
          textStyle: "solid",
          showWaveform: false,
        },
      ],
    },
  };
});

const totalDuration = 1200; // 10 scenes * 120f = 20.00s @ 60fps
const schedule = computeZeroDriftSceneSchedule(tenScenes, totalDuration);

assert.equal(schedule.length, 10, "Should schedule all 10 scenes");
for (let i = 0; i < 10; i++) {
  const entry = schedule[i];
  const expectedStart = i * 120;
  assert.equal(
    entry.from,
    expectedStart,
    `Scene ${i + 1} drifted! Expected exact startFrame ${expectedStart}, got ${entry.from}`
  );
  if (i < 9) {
    assert.equal(entry.overlapOut, 14, `Scene ${i + 1} should extend by 14 overlap frames`);
    assert.equal(entry.mountedDuration, 134, `Scene ${i + 1} mountedDuration should be 120 + 14 = 134`);
  } else {
    assert.equal(entry.overlapOut, 0, "Final scene must have 0 trailing overlap");
    assert.equal(entry.mountedDuration, 120, "Final scene must end cleanly at totalDuration");
    assert.equal(entry.from + entry.mountedDuration, totalDuration, "Total visual timeline must equal audio length (0 drift)");
  }
  if (i > 0) {
    assert.equal(
      entry.transitionIn?.durationFrames,
      14,
      `Scene ${i + 1} transitionIn must symmetrically match prev overlapOut`
    );
  }
}
console.log("[PASS] Zero-Drift Timeline: 10 scenes x 14f overlap => 0 frame drift (00:00 -> 20:00 exact)");

// ============================================================================
// 2. Verify Real-Time Lyrics Sync Offset (+250ms = +15f) & textSlotId override
// ============================================================================
const shiftedScene = applyLyricsOffsetAndSlotsToScene(tenScenes[0], 15, {
  slot_1: "Lirik Diedit Live",
});
assert.equal(shiftedScene.module, "KINETIC_TYPO_SOLO");
assert.equal(shiftedScene.props.words[0].atFrame, 30, "15f + 15f offset = 30f");
assert.equal(shiftedScene.props.words[0].endFrame, 110, "95f + 15f offset = 110f");
assert.equal(shiftedScene.props.words[0].text, "Lirik Diedit Live", "textSlotId override applied");
console.log("[PASS] Lyrics Sync Offset & live textSlotId resolution verified");

// ============================================================================
// 3. Verify WorldCameraLyricsLab Velocity-Mapped Directional Motion Blur
// ============================================================================
const labEntry = SCENE_MODULES_LAB.find((e) => e.id === "WorldCameraLyricsLab");
assert.ok(labEntry, "WorldCameraLyricsLab must exist in SCENE_MODULES_LAB");
MotionTemplateBlueprintSchema.parse(labEntry.blueprint);

const wcScene = labEntry.blueprint.scenes[0];
assert.equal(wcScene.module, "FREEFORM_MOTION_CANVAS");
assert.equal(wcScene.props.worldSpaceMode, true);

const stationaryBlur = computeWorldCameraVelocityBlur(wcScene.props.cameraKeyframes, 24, 1.25);
assert.equal(stationaryBlur.blurX, 0, "Stationary lyric frame must have 0px horizontal blur");
assert.equal(stationaryBlur.blurY, 0, "Stationary lyric frame must have 0px vertical blur");

const horizontalWhipBlur = computeWorldCameraVelocityBlur(wcScene.props.cameraKeyframes, 53, 1.25);
assert.ok(
  horizontalWhipBlur.blurX > 10 && horizontalWhipBlur.blurX > horizontalWhipBlur.blurY,
  `Horizontal whip-pan at f=53 should elongate blurX (${horizontalWhipBlur.blurX}) > blurY (${horizontalWhipBlur.blurY})`
);

const verticalWhipBlur = computeWorldCameraVelocityBlur(wcScene.props.cameraKeyframes, 113, 1.25);
assert.ok(
  verticalWhipBlur.blurY > 10 && verticalWhipBlur.blurY > verticalWhipBlur.blurX,
  `Vertical whip-drop at f=113 should elongate blurY (${verticalWhipBlur.blurY}) > blurX (${verticalWhipBlur.blurX})`
);

// Verify AutoFitText deterministic sizing
const fitShort = computeAutoFitFontSize("HI", 800, 110, 24, 2);
const fitLong = computeAutoFitFontSize("SUPERLONGUNBREAKABLEWORD", 600, 110, 24, 2);
assert.equal(fitShort, 110);
assert.ok(fitLong < 60 && fitLong >= 24, `Long word should auto-shrink deterministically (got ${fitLong})`);

console.log(
  `[PASS] WorldCamera Velocity Motion Blur verified: stationary=(0,0), whip-pan-X=(${horizontalWhipBlur.blurX}, ${horizontalWhipBlur.blurY}), whip-drop-Y=(${verticalWhipBlur.blurX}, ${verticalWhipBlur.blurY})`
);
