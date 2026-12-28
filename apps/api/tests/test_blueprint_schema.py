import asyncio
import json
from pathlib import Path

import jsonschema
import pytest
from pydantic import ValidationError

from app.main import app
from app.schemas.blueprint import MotionTemplateBlueprint
from app.services.storage import LocalStorageProvider

REPO_ROOT = Path(__file__).resolve().parents[3]
SCHEMA_PATH = REPO_ROOT / "shared" / "blueprint.schema.json"
GOLDEN_PATH = REPO_ROOT / "shared" / "examples" / "negoro-angin.golden.json"


@pytest.fixture(scope="module")
def blueprint_json_schema() -> dict:
    return json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def golden_blueprint() -> dict:
    return json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))


def _make_code_editor_blueprint(props_override: dict | None = None) -> dict:
    props = {
        "fileName": "render.ts",
        "language": "typescript",
        "codeSnippet": "export const fps = 60;\nconsole.log('OneRemo');",
        "theme": "dracula",
        "typingSpeed": 30,
        "highlightLines": [1, 2],
        "showTerminalOutput": True,
        "terminalText": "$ pnpm dev:worker\nListening on queue remotion-render",
        "tiltDeg": -5,
    }
    if props_override is not None:
        props.update(props_override)

    return {
        "version": "1.0",
        "meta": {
            "title": "Code Showcase",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 300,
        },
        "theme": {
            "lightBackground": "#F8F7F4",
            "darkBackground": "#0D0E11",
            "primaryTextLight": "#F4F5F7",
            "primaryTextDark": "#141413",
            "accentColor": "#FF4D2D",
            "secondaryAccent": "#1F6FEB",
            "fontHeading": "Space Grotesk",
            "fontBody": "JetBrains Mono",
        },
        "editableSlots": {
            "photos": [],
            "texts": [],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "scene_code_1",
                "module": "CODE_EDITOR_WINDOW",
                "startFrame": 0,
                "durationInFrames": 300,
                "backgroundTheme": "dark",
                "camera": {
                    "zoomFrom": 1.0,
                    "zoomTo": 1.05,
                    "shakePreset": "none",
                    "easing": "easeOut",
                },
                "transitionOut": {
                    "type": "cut",
                    "durationFrames": 0,
                },
                "props": props,
            }
        ],
    }


def test_golden_example_validates_in_json_schema_and_pydantic(
    blueprint_json_schema: dict, golden_blueprint: dict
) -> None:
    jsonschema.validate(instance=golden_blueprint, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(golden_blueprint)
    assert parsed.version == "1.0"
    assert parsed.meta.title == "Negoro Angin — Motion Lyrics"
    assert len(parsed.scenes) == 6


@pytest.mark.parametrize(
    "filename",
    [
        "negoro-angin.golden.json",
        "jedag-jedug.golden.json",
        "jj-timur-su-panas.golden.json",
        "lirik-vscode.golden.json",
        "lirik-video.golden.json",
        "scrapbook-polaroid-motion.golden.json",
    ],
)
def test_all_golden_examples_validate(
    blueprint_json_schema: dict, filename: str
) -> None:
    payload = json.loads(
        (REPO_ROOT / "shared" / "examples" / filename).read_text(encoding="utf-8")
    )
    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert parsed.version == "1.0"
    assert len(parsed.scenes) >= 1


def test_code_editor_window_full_and_defaults(blueprint_json_schema: dict) -> None:
    full_payload = _make_code_editor_blueprint()
    jsonschema.validate(instance=full_payload, schema=blueprint_json_schema)
    parsed_full = MotionTemplateBlueprint.model_validate(full_payload)
    scene = parsed_full.scenes[0]
    assert scene.module == "CODE_EDITOR_WINDOW"
    assert scene.props.theme == "dracula"
    assert scene.props.highlightLines == [1, 2]
    assert scene.props.showTerminalOutput is True

    minimal_payload = _make_code_editor_blueprint()
    minimal_payload["scenes"][0]["props"] = {
        "fileName": "main.py",
        "language": "python",
        "codeSnippet": "print('hello')",
    }
    jsonschema.validate(instance=minimal_payload, schema=blueprint_json_schema)
    parsed_min = MotionTemplateBlueprint.model_validate(minimal_payload)
    min_scene = parsed_min.scenes[0]
    assert min_scene.module == "CODE_EDITOR_WINDOW"
    assert min_scene.props.theme == "dark"
    assert min_scene.props.typingSpeed == 24
    assert min_scene.props.highlightLines == []
    assert min_scene.props.showTerminalOutput is False
    assert min_scene.props.terminalText == ""
    assert min_scene.props.tiltDeg == 0


def test_invalid_code_editor_props_rejected_by_both(blueprint_json_schema: dict) -> None:
    bad_theme = _make_code_editor_blueprint({"theme": "solarized"})
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(instance=bad_theme, schema=blueprint_json_schema)
    with pytest.raises(ValidationError):
        MotionTemplateBlueprint.model_validate(bad_theme)

    bad_extra = _make_code_editor_blueprint({"unknownField": True})
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(instance=bad_extra, schema=blueprint_json_schema)
    with pytest.raises(ValidationError):
        MotionTemplateBlueprint.model_validate(bad_extra)

    bad_line = _make_code_editor_blueprint({"highlightLines": [0]})
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(instance=bad_line, schema=blueprint_json_schema)
    with pytest.raises(ValidationError):
        MotionTemplateBlueprint.model_validate(bad_line)


def test_local_storage_provider_and_app_mount(tmp_path: Path) -> None:
    provider = LocalStorageProvider(
        base_dir=tmp_path,
        public_base_url="http://localhost:8000/storage",
    )
    stored = asyncio.run(provider.save_bytes("uploads/hello.txt", b"oneremo"))
    assert stored.storage_key == "uploads/hello.txt"
    assert stored.public_url == "http://localhost:8000/storage/uploads/hello.txt"
    assert (tmp_path / "uploads" / "hello.txt").read_bytes() == b"oneremo"

    asyncio.run(provider.delete("uploads/hello.txt"))
    assert not (tmp_path / "uploads" / "hello.txt").exists()

    route_paths = {getattr(route, "path", None) for route in app.routes}
    assert "/health" in route_paths
    assert "/storage" in route_paths


def test_expanded_core_visual_engine_schema_sync(
    blueprint_json_schema: dict,
) -> None:
    """Verify all 32 fonts, 14 text animations, 6 text styles, 15 transitions, 9 shakes, globalFx & colorGrade."""
    from typing import get_args
    from app.schemas.blueprint import (
        ColorGradePreset,
        CuratedFont,
        GoboShadowPreset,
        LightLeakPreset,
        ParticlesPreset,
        ShakePreset,
        TextAnimationPreset,
        TextStylePreset,
        TransitionType,
    )

    defs = blueprint_json_schema["$defs"]
    assert list(get_args(CuratedFont)) == defs["CuratedFont"]["enum"]
    assert len(defs["CuratedFont"]["enum"]) == 32
    assert list(get_args(TextAnimationPreset)) == defs["TextAnimationPreset"]["enum"]
    assert len(defs["TextAnimationPreset"]["enum"]) == 14
    assert list(get_args(TextStylePreset)) == defs["TextStylePreset"]["enum"]
    assert len(defs["TextStylePreset"]["enum"]) == 6
    assert list(get_args(TransitionType)) == defs["TransitionType"]["enum"]
    assert len(defs["TransitionType"]["enum"]) == 15
    assert list(get_args(ShakePreset)) == defs["ShakePreset"]["enum"]
    assert len(defs["ShakePreset"]["enum"]) == 9
    assert list(get_args(LightLeakPreset)) == defs["LightLeakPreset"]["enum"]
    assert list(get_args(GoboShadowPreset)) == defs["GoboShadowPreset"]["enum"]
    assert list(get_args(ParticlesPreset)) == defs["ParticlesPreset"]["enum"]
    assert list(get_args(ColorGradePreset)) == defs["ColorGradePreset"]["enum"]

    payload = {
        "version": "1.0",
        "meta": {
            "title": "Core Visual Engine Showcase",
            "width": 1080,
            "height": 1080,
            "fps": 60,
            "durationInFrames": 360,
            "bpm": 120,
        },
        "theme": {
            "lightBackground": "#F5EFE6",
            "darkBackground": "#0E1015",
            "primaryTextLight": "#F8F7F4",
            "primaryTextDark": "#1B1815",
            "accentColor": "#FF4D2D",
            "secondaryAccent": "#4ECDC4",
            "fontHeading": "Cormorant Garamond",
            "fontBody": "Caveat",
        },
        "editableSlots": {
            "photos": [],
            "texts": [],
            "assets": [],
            "audio": None,
        },
        "globalFx": {
            "filmGrain": 0.35,
            "vignette": 0.4,
            "scanlines": 0.1,
            "chromaticEdge": 0.2,
            "halftoneDots": 0.15,
            "paperTexture": 0.25,
            "lightLeak": "warm_amber",
            "goboShadow": "leaf_dapple",
            "particles": "floating_dust",
        },
        "colorGrade": "warm_kodak",
        "scenes": [
            {
                "id": "scene_fx_1",
                "module": "KINETIC_TYPO_SOLO",
                "startFrame": 0,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": {
                    "zoomFrom": 1.0,
                    "zoomTo": 1.06,
                    "shakePreset": "alight_bounce",
                    "easing": "expoOut",
                },
                "transitionOut": {
                    "type": "film_burn",
                    "durationFrames": 16,
                },
                "props": {
                    "words": [
                        {
                            "text": "Cinema Engine",
                            "atFrame": 0,
                            "endFrame": 120,
                            "highlight": True,
                            "animation": "char_stagger_3d",
                            "textStyle": "neon_bloom",
                        },
                        {
                            "text": "Karaoke Fill",
                            "atFrame": 40,
                            "endFrame": 170,
                            "animation": "karaoke_fill",
                            "textStyle": "glass_badge",
                        },
                    ],
                },
            },
            {
                "id": "scene_fx_2",
                "module": "SUNLIT_MINIMAL_TYPO",
                "startFrame": 180,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": {
                    "zoomFrom": 1.02,
                    "zoomTo": 1.0,
                    "shakePreset": "dreamy_float",
                    "easing": "easeOut",
                },
                "transitionOut": {
                    "type": "paper_fold",
                    "durationFrames": 14,
                },
                "props": {
                    "words": [
                        {
                            "text": "Golden hour",
                            "atFrame": 10,
                            "animation": "fade_tracking_expand",
                            "textStyle": "editorial_shadow",
                        }
                    ],
                },
            },
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert parsed.colorGrade == "warm_kodak"
    assert parsed.globalFx is not None
    assert parsed.globalFx.lightLeak == "warm_amber"
    assert parsed.globalFx.goboShadow == "leaf_dapple"
    assert parsed.globalFx.particles == "floating_dust"
