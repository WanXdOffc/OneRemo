from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

import jsonschema
import pytest

from app.schemas.blueprint import MotionTemplateBlueprint
from app.services.catalog_registry import PHOTO_BLOCKED_MODULES, PURE_TYPOGRAPHY_MODULES
from app.services.gemini_ai import (
    _select_golden_example_for_style,
    bind_user_assets_and_sanitize,
    is_zero_photo_mode,
)
from app.services.lyrics_aligner import align_audio_lyrics
from app.services.recipe_memory import recipe_uses_photo_modules

REPO_ROOT = Path(__file__).resolve().parents[3]
SCHEMA_PATH = REPO_ROOT / "shared" / "blueprint.schema.json"
SAMPLE_MP3 = REPO_ROOT / "packages" / "remotion" / "public" / "defaults" / "lirik-video" / "audio.mp3"


def _make_world_camera_blueprint() -> dict[str, Any]:
    return {
        "version": "1.0",
        "meta": {
            "title": "World Camera 3D Pure Lyrics",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 240,
            "bpm": 124,
        },
        "theme": {
            "lightBackground": "#F8FAFC",
            "darkBackground": "#070913",
            "primaryTextLight": "#F8FAFC",
            "primaryTextDark": "#0B0D14",
            "accentColor": "#E6FF2A",
            "secondaryAccent": "#38BDF8",
            "fontHeading": "Syne",
            "fontBody": "Space Grotesk",
        },
        "artDirection": {
            "paletteLock": {
                "background": "#070913",
                "primaryText": "#F8FAFC",
                "accent": "#E6FF2A",
                "secondaryAccent": "#38BDF8",
            },
            "mood": "world_camera_3d",
        },
        "editableSlots": {
            "photos": [],
            "texts": [],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "world_scene_1",
                "module": "FREEFORM_MOTION_CANVAS",
                "startFrame": 0,
                "durationInFrames": 240,
                "backgroundTheme": "dark",
                "camera": {
                    "zoomFrom": 1.0,
                    "zoomTo": 1.0,
                    "shakePreset": "none",
                    "easing": "linear",
                },
                "transitionOut": {"type": "cut", "durationFrames": 0},
                "props": {
                    "canvasBackground": {
                        "type": "radial_gradient",
                        "colors": ["#141D3B", "#070913"],
                    },
                    "perspectivePx": 1200,
                    "worldSpaceMode": True,
                    "motionBlurIntensity": 1.2,
                    "driftIntensity": 0.8,
                    "cameraKeyframes": [
                        {"frame": 0, "x": 0, "y": 0, "z": 0, "zoom": 1.0, "rotateZ": 0},
                        {
                            "frame": 60,
                            "x": 960,
                            "y": -420,
                            "z": 40,
                            "zoom": 1.12,
                            "rotateZ": -5,
                            "easing": [0.85, 0, 0.15, 1],
                        },
                    ],
                    "layers": [
                        {
                            "id": "bg_orb",
                            "type": "gradient_orb",
                            "zIndex": 1,
                            "zPx": -480,
                            "depthBlurPx": 22,
                            "startFrame": 0,
                            "endFrame": 240,
                            "style": {"widthPct": 110, "heightPct": 60, "color": "#38BDF8"},
                            "keyframes": [{"frame": 0, "xPct": 50, "yPct": 50, "opacity": 0.5}],
                        },
                        {
                            "id": "lyric_1",
                            "type": "text",
                            "zIndex": 10,
                            "zPx": 0,
                            "depthBlurPx": 0,
                            "startFrame": 0,
                            "endFrame": 120,
                            "content": "Malam ini terasa berbeda",
                            "style": {
                                "fontFamily": "Syne",
                                "fontSize": 92,
                                "color": "#FFFFFF",
                                "textAnimation": "char_spring_bounce",
                            },
                            "keyframes": [{"frame": 0, "xPct": 50, "yPct": 50, "opacity": 1}],
                        },
                    ],
                },
            }
        ],
    }


def test_world_camera_schema_and_auto_text_slot_registration() -> None:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    bp_dict = _make_world_camera_blueprint()

    jsonschema.validate(instance=bp_dict, schema=schema)
    parsed = MotionTemplateBlueprint.model_validate(bp_dict)
    assert parsed.scenes[0].props.worldSpaceMode is True
    assert parsed.scenes[0].props.layers[0].zPx == -480
    assert parsed.scenes[0].props.layers[0].depthBlurPx == 22
    assert parsed.artDirection is not None
    assert parsed.artDirection.paletteLock is not None

    # Sanitizer automatically registers Freeform text layers into editableSlots.texts
    sanitized = bind_user_assets_and_sanitize(bp_dict, user_assets=[], zero_photo=True)
    assert len(sanitized.editableSlots.texts) == 1
    assert sanitized.editableSlots.texts[0].defaultValue == "Malam ini terasa berbeda"
    assert sanitized.scenes[0].props.layers[1].textSlotId == sanitized.editableSlots.texts[0].slotId


def test_zero_photo_guard_blocks_all_12_photo_modules_and_filters_recipes() -> None:
    assert len(PHOTO_BLOCKED_MODULES) == 12
    assert "FREEFORM_MOTION_CANVAS" in PURE_TYPOGRAPHY_MODULES
    assert is_zero_photo_mode([], None) is True
    assert is_zero_photo_mode([{"role": "HERO_PHOTO"}], "buatkan lirik saja kinetic typography") is True
    assert is_zero_photo_mode([{"role": "HERO_PHOTO"}], "buatkan kolase foto") is False

    # Build a blueprint illegally containing blocked photo modules when photo_count == 0
    illegal_bp = {
        "version": "1.0",
        "meta": {
            "title": "Zero Photo Test",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 360,
        },
        "theme": {
            "lightBackground": "#F8F2E4",
            "darkBackground": "#0B0D14",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#141210",
            "accentColor": "#E6FF2A",
            "secondaryAccent": "#38BDF8",
            "fontHeading": "Syne",
            "fontBody": "DM Sans",
        },
        "editableSlots": {
            "photos": [{"slotId": "p1", "label": "P1", "defaultUrl": "/defaults/negoro-angin/photo-main.jpg"}],
            "texts": [],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "s1_notebook",
                "module": "NOTEBOOK_STAMP_COLLAGE",
                "startFrame": 0,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": {"zoomFrom": 1.0, "zoomTo": 1.03, "shakePreset": "none", "easing": "expoOut"},
                "transitionOut": {"type": "paper_rip_wipe", "durationFrames": 14},
                "props": {
                    "photoSlot": "p1",
                    "stampText": "MILIKKU?",
                    "words": [{"text": "Apakah ini nyata", "atFrame": 12, "endFrame": 150}],
                },
            },
            {
                "id": "s2_velocity",
                "module": "PHOTO_VELOCITY_CUT",
                "startFrame": 180,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": {"zoomFrom": 1.0, "zoomTo": 1.04, "shakePreset": "none", "easing": "expoOut"},
                "transitionOut": {"type": "cut", "durationFrames": 0},
                "props": {
                    "photoSlots": ["p1"],
                    "cutFrames": [0, 60, 120],
                },
            },
        ],
    }

    assert recipe_uses_photo_modules(illegal_bp) is True

    # Sanitizer hard-blocks all photo modules when user_assets has 0 HERO_PHOTO
    sanitized = bind_user_assets_and_sanitize(illegal_bp, user_assets=[])
    for sc in sanitized.scenes:
        assert sc.module not in PHOTO_BLOCKED_MODULES
        assert sc.module == "FREEFORM_MOTION_CANVAS"
        assert sc.props.worldSpaceMode is True
    assert sanitized.artDirection is not None
    assert sanitized.artDirection.paletteLock is not None
    assert recipe_uses_photo_modules(sanitized.model_dump(mode="json")) is False

    # Golden example selector in zero_photo mode must never pick scrapbook or jedag-jedug
    golden = _select_golden_example_for_style(None, "kolase scrapbook", None, zero_photo=True)
    assert golden and golden[0][0] == "lirik-video.golden.json"


def test_vocal_onset_lock_prevents_lyrics_during_instrumental_intro() -> None:
    bp_dict = _make_world_camera_blueprint()
    # Aligned vocals do not start until 2.5s (frame 150)
    aligned = [
        {"word": "Malam", "startSec": 2.5, "endSec": 2.9, "startFrame": 150, "endFrame": 174},
        {"word": "ini", "startSec": 2.95, "endSec": 3.2, "startFrame": 177, "endFrame": 192},
    ]
    sanitized = bind_user_assets_and_sanitize(
        bp_dict,
        user_assets=[],
        zero_photo=True,
        aligned_words=aligned,
    )
    lyric_layer = sanitized.scenes[0].props.layers[1]
    assert lyric_layer.startFrame >= 150
    assert lyric_layer.keyframes[0].frame >= 150


def test_lyrics_aligner_on_local_mp3_and_safe_fallback() -> None:
    # 1. Missing file safe fallback (never raises)
    missing = asyncio.run(align_audio_lyrics(REPO_ROOT / "nonexistent_track.mp3", fps=60))
    assert missing.aligned_words == []
    assert missing.error is not None

    # 2. Real local MP3 execution with faster-whisper (CPU int8, base)
    assert SAMPLE_MP3.is_file(), f"Missing sample mp3: {SAMPLE_MP3}"
    result = asyncio.run(align_audio_lyrics(SAMPLE_MP3, fps=60, timeout_sec=45.0))
    assert isinstance(result.aligned_words, list)
    assert result.took_sec >= 0.0
    for w in result.aligned_words:
        assert w.start_frame >= 0
        assert w.end_frame > w.start_frame
        assert w.end_sec > w.start_sec
        d = w.to_dict()
        assert set(d.keys()) == {"word", "startSec", "endSec", "startFrame", "endFrame"}
