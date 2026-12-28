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


def test_pack_a_seven_modules_validate_in_json_schema_and_pydantic(
    blueprint_json_schema: dict,
) -> None:
    """Validate all 7 Pack A scene modules in both JSON Schema and Pydantic v2."""
    cam = {
        "zoomFrom": 1.0,
        "zoomTo": 1.03,
        "shakePreset": "dreamy_float",
        "easing": "expoOut",
    }
    tr = {"type": "warm_sunlight_flare", "durationFrames": 14}

    payload = {
        "version": "1.0",
        "meta": {
            "title": "Pack A Storytelling Showcase",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 1260,
            "bpm": 110,
        },
        "theme": {
            "lightBackground": "#F5EFE6",
            "darkBackground": "#0D0E11",
            "primaryTextLight": "#F8F7F4",
            "primaryTextDark": "#181614",
            "accentColor": "#FF4D2D",
            "secondaryAccent": "#7B2FF7",
            "fontHeading": "Playfair Display",
            "fontBody": "Plus Jakarta Sans",
        },
        "editableSlots": {
            "photos": [
                {"slotId": "p1", "label": "Photo 1", "defaultUrl": "/defaults/negoro-angin/photo-main.jpg"},
                {"slotId": "p2", "label": "Photo 2", "defaultUrl": "/defaults/jedag-jedug/photo-1.png"},
            ],
            "texts": [
                {"slotId": "t_header", "label": "Header", "defaultValue": "Bestie"},
                {"slotId": "t_msg1", "label": "Msg 1", "defaultValue": "Sampai ketemu sore ini ya!"},
                {"slotId": "t_mast", "label": "Masthead", "defaultValue": "THE DAILY"},
                {"slotId": "t_date", "label": "Date", "defaultValue": "28 DEC 2026"},
                {"slotId": "t_head", "label": "Headline", "defaultValue": "Golden Memories"},
                {"slotId": "t_title", "label": "Title", "defaultValue": "Top Track 2026"},
                {"slotId": "t_sub", "label": "Subtitle", "defaultValue": "WRAPPED"},
                {"slotId": "t_stat", "label": "Stat", "defaultValue": "42,810"},
                {"slotId": "t_stat_lbl", "label": "Stat Label", "defaultValue": "minutes played"},
                {"slotId": "t_badge", "label": "Badge", "defaultValue": "25 DEC 2026"},
            ],
            "assets": [
                {"slotId": "sticker_1", "label": "Sticker", "role": "STICKER", "defaultUrl": "/defaults/assets/oneremo-logo.svg"},
            ],
            "audio": None,
        },
        "scenes": [
            {
                "id": "s1_chat",
                "module": "IOS_CHAT_NOTIFICATION",
                "startFrame": 0,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": tr,
                "props": {
                    "bgPhotoSlot": "p1",
                    "headerTitleSlot": "t_header",
                    "style": "imessage",
                    "messages": [
                        {"sender": "Alya", "text": "Hai!", "textSlotId": "t_msg1", "atFrame": 24, "isMe": False, "timeLabel": "09:41"},
                        {"sender": "Me", "text": "Siap!", "atFrame": 80, "isMe": True, "timeLabel": "09:42"},
                    ],
                },
            },
            {
                "id": "s2_film",
                "module": "FILM_STRIP_ROLL",
                "startFrame": 180,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "film_burn", "durationFrames": 14},
                "props": {
                    "photoSlots": ["p1", "p2"],
                    "orientation": "vertical",
                    "filmStockLabel": "KODAK PORTRA 400",
                    "stopDurationFrames": 54,
                    "words": [{"text": "Analog frame", "atFrame": 12, "animation": "blur_reveal"}],
                },
            },
            {
                "id": "s3_news",
                "module": "NEWSPAPER_MAGAZINE_COLLAGE",
                "startFrame": 360,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "paper_fold", "durationFrames": 14},
                "props": {
                    "mastheadSlot": "t_mast",
                    "issueDateSlot": "t_date",
                    "headlineSlot": "t_head",
                    "photoSlots": ["p1", "p2"],
                    "highlightColor": "#F4D35E",
                    "paperTone": "newsprint_warm",
                    "words": [{"text": "Special Issue", "atFrame": 20, "animation": "highlighter_sweep"}],
                },
            },
            {
                "id": "s4_notes",
                "module": "NOTES_STORY_TYPING",
                "startFrame": 540,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": tr,
                "props": {
                    "dateHeaderSlot": "t_date",
                    "titleSlot": "t_head",
                    "photoSlot": "p1",
                    "paperStyle": "lined_journal",
                    "lines": [
                        {"text": "Hari ini terasa tenang.", "startFrame": 10, "endFrame": 60, "emphasis": "underline_handdrawn"},
                        {"text": "Jangan lupa bersyukur.", "startFrame": 65, "endFrame": 120, "emphasis": "circle_handdrawn"},
                    ],
                },
            },
            {
                "id": "s5_wrapped",
                "module": "SPOTIFY_WRAPPED_CARD",
                "startFrame": 720,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "whip_spin", "durationFrames": 14},
                "props": {
                    "coverPhotoSlot": "p2",
                    "titleSlot": "t_title",
                    "subtitleSlot": "t_sub",
                    "statNumberSlot": "t_stat",
                    "statLabelSlot": "t_stat_lbl",
                    "gradientColors": ["#FF3B5C", "#7B2FF7", "#0E101A"],
                    "tiltDeg": -5,
                    "words": [{"text": "Top 0.5%", "atFrame": 30, "animation": "char_stagger_3d"}],
                },
            },
            {
                "id": "s6_celebration",
                "module": "CELEBRATION_GREETING_STAGE",
                "startFrame": 900,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": tr,
                "props": {
                    "badgeTopSlot": "t_badge",
                    "mainTitleSlot": "t_head",
                    "subtitleSlot": "t_sub",
                    "photoSlots": ["p1", "p2"],
                    "frameShape": "stamp_scallop",
                    "mood": "minimal_luxury",
                },
            },
            {
                "id": "s7_glass",
                "module": "GLASS_ALBUM_SHOWCASE",
                "startFrame": 1080,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "cut", "durationFrames": 0},
                "props": {
                    "photoSlot": "p1",
                    "titleSlot": "t_title",
                    "artistOrTagSlot": "t_sub",
                    "stickerAssetSlot": "sticker_1",
                    "showWaveform": True,
                    "words": [{"text": "Always on repeat", "atFrame": 18, "animation": "karaoke_fill"}],
                },
            },
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert [s.module for s in parsed.scenes] == [
        "IOS_CHAT_NOTIFICATION",
        "FILM_STRIP_ROLL",
        "NEWSPAPER_MAGAZINE_COLLAGE",
        "NOTES_STORY_TYPING",
        "SPOTIFY_WRAPPED_CARD",
        "CELEBRATION_GREETING_STAGE",
        "GLASS_ALBUM_SHOWCASE",
    ]


def test_pack_b_seven_modules_validate_in_json_schema_and_pydantic(
    blueprint_json_schema: dict,
) -> None:
    """Validate all 7 Pack B scene modules and enums in both JSON Schema and Pydantic v2."""
    from typing import get_args
    from app.schemas.blueprint import (
        AudioVisualizerType,
        BentoLayout,
        CarouselArrangement,
        JjChoreography,
        KineticGridMood,
    )

    defs = blueprint_json_schema["$defs"]
    assert (
        list(get_args(JjChoreography))
        == defs["SceneJjMulticamVelocity"]["properties"]["props"]["properties"]["choreography"]["enum"]
    )
    assert (
        list(get_args(BentoLayout))
        == defs["SceneSplitScreenBentoBeat"]["properties"]["props"]["properties"]["layout"]["enum"]
    )
    assert (
        list(get_args(CarouselArrangement))
        == defs["SceneThreeDCardCarousel"]["properties"]["props"]["properties"]["arrangement"]["enum"]
    )
    assert (
        list(get_args(KineticGridMood))
        == defs["SceneKinetic3DGridStage"]["properties"]["props"]["properties"]["gridMood"]["enum"]
    )
    assert (
        list(get_args(AudioVisualizerType))
        == defs["SceneAudioSpectrumStage"]["properties"]["props"]["properties"]["visualizerType"]["enum"]
    )
    assert len(blueprint_json_schema["properties"]["scenes"]["items"]["oneOf"]) == 27

    cam = {
        "zoomFrom": 1.0,
        "zoomTo": 1.04,
        "shakePreset": "alight_bounce",
        "easing": "expoOut",
    }
    tr = {"type": "whip_zoom", "durationFrames": 12}

    payload = {
        "version": "1.0",
        "meta": {
            "title": "Pack B 7-Module Viral Motion Test",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 1260,
            "bpm": 132,
            "beatFrames": [0, 27, 54, 81, 108, 135, 162, 189],
        },
        "theme": {
            "lightBackground": "#F3EFE6",
            "darkBackground": "#07080A",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#0D0E12",
            "accentColor": "#E6FF2A",
            "secondaryAccent": "#FF2438",
            "fontHeading": "Anton",
            "fontBody": "JetBrains Mono",
        },
        "editableSlots": {
            "photos": [
                {"slotId": "p1", "label": "Photo 1", "defaultUrl": "/defaults/jedag-jedug/photo-1.png"},
                {"slotId": "p2", "label": "Photo 2", "defaultUrl": "/defaults/jedag-jedug/photo-2.png"},
                {"slotId": "p3", "label": "Photo 3", "defaultUrl": "/defaults/jedag-jedug/photo-3.png"},
                {"slotId": "p4", "label": "Photo 4", "defaultUrl": "/defaults/negoro-angin/photo-main.jpg"},
            ],
            "texts": [
                {"slotId": "t_track", "label": "Track Title", "defaultValue": "MIDNIGHT VELOCITY"},
            ],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "b1_jj_multicam",
                "module": "JJ_MULTICAM_VELOCITY",
                "startFrame": 0,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": tr,
                "props": {
                    "photoSlots": ["p1", "p2", "p3"],
                    "cutFrames": [0, 60, 120],
                    "choreography": "alight_4step",
                    "flashIntensity": 0.6,
                    "rgbSplitOnBeat": True,
                    "blurIntensity": 0.75,
                    "words": [{"text": "DROP IT", "atFrame": 10, "animation": "tilt_slam", "highlight": True}],
                },
            },
            {
                "id": "b2_bento_beat",
                "module": "SPLIT_SCREEN_BENTO_BEAT",
                "startFrame": 180,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "whip_pan_left", "durationFrames": 12},
                "props": {
                    "photoSlots": ["p1", "p2", "p3", "p4"],
                    "layout": "bento_4",
                    "animateOnBeat": True,
                    "gapPx": 12,
                    "words": [{"text": "BENTO BEAT", "atFrame": 20, "animation": "spring_pop"}],
                },
            },
            {
                "id": "b3_carousel_3d",
                "module": "THREE_D_CARD_CAROUSEL",
                "startFrame": 360,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "whip_spin", "durationFrames": 14},
                "props": {
                    "photoSlots": ["p1", "p2", "p3", "p4"],
                    "arrangement": "curved_arc",
                    "switchEveryFrames": 45,
                    "words": [{"text": "GALLERY 3D", "atFrame": 15, "animation": "slide_mask_up"}],
                },
            },
            {
                "id": "b4_kinetic_grid",
                "module": "KINETIC_3D_GRID_STAGE",
                "startFrame": 540,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "glitch_tear", "durationFrames": 12},
                "props": {
                    "gridMood": "aggressive_red",
                    "showFloorGrid": True,
                    "showRedTiles3D": True,
                    "marqueeText": "SYSTEM OVERDRIVE • 60FPS",
                    "hudCode": "04 / 08",
                    "rgbGlitchFrames": [30, 90, 140],
                    "words": [{"text": "UNSTOPPABLE", "atFrame": 10, "animation": "rgb_glitch_in", "highlight": True}],
                },
            },
            {
                "id": "b5_vhs_cam",
                "module": "VHS_RETRO_CAMCORDER",
                "startFrame": 720,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": {"zoomFrom": 1.0, "zoomTo": 1.02, "shakePreset": "subtle_handheld", "easing": "easeOut"},
                "transitionOut": {"type": "film_burn", "durationFrames": 14},
                "props": {
                    "photoSlots": ["p1", "p2"],
                    "cutFrames": [0, 90],
                    "dateStamp": "DEC 28 2026",
                    "camLabel": "SP · 60FPS",
                    "showRecBlink": True,
                    "trackingGlitchIntensity": 0.5,
                    "words": [{"text": "TAPE 01", "atFrame": 24, "animation": "typewriter"}],
                },
            },
            {
                "id": "b6_manga_panel",
                "module": "MANGA_HALFTONE_PANEL",
                "startFrame": 900,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "shutter_slice", "durationFrames": 12},
                "props": {
                    "photoSlots": ["p1", "p2", "p3"],
                    "panelAngleDeg": -6,
                    "accentColor": "#FF2438",
                    "showSpeedlines": True,
                    "words": [{"text": "IMPACT!", "atFrame": 12, "animation": "tilt_slam", "highlight": True}],
                },
            },
            {
                "id": "b7_audio_spectrum",
                "module": "AUDIO_SPECTRUM_STAGE",
                "startFrame": 1080,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": {"zoomFrom": 1.0, "zoomTo": 1.03, "shakePreset": "dreamy_float", "easing": "expoOut"},
                "transitionOut": {"type": "cut", "durationFrames": 0},
                "props": {
                    "centerPhotoSlot": "p4",
                    "titleSlot": "t_track",
                    "visualizerType": "circular_radar",
                    "accentColor": "#E6FF2A",
                    "words": [{"text": "NOW PLAYING", "atFrame": 20, "animation": "fade_tracking_expand"}],
                },
            },
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert [s.module for s in parsed.scenes] == [
        "JJ_MULTICAM_VELOCITY",
        "SPLIT_SCREEN_BENTO_BEAT",
        "THREE_D_CARD_CAROUSEL",
        "KINETIC_3D_GRID_STAGE",
        "VHS_RETRO_CAMCORDER",
        "MANGA_HALFTONE_PANEL",
        "AUDIO_SPECTRUM_STAGE",
    ]


def test_catalog_registry_and_ai_director_sync(blueprint_json_schema: dict) -> None:
    """Verify catalog_registry.py is 100% synced with JSON Schema & Pydantic v2."""
    from app.services.catalog_registry import (
        ALL_COLOR_GRADES,
        ALL_CURATED_FONTS,
        ALL_SCENE_MODULES,
        ALL_SHAKE_PRESETS,
        ALL_TEXT_ANIMATIONS,
        ALL_TRANSITIONS,
        SCENE_MODULE_REGISTRY,
        build_director_catalog_prompt,
        build_style_rulebook_prompt,
        get_catalog_stats,
        normalize_color_grade,
        normalize_curated_font,
        normalize_shake_preset,
        normalize_transition_type,
    )

    stats = get_catalog_stats()
    assert stats["scene_modules"] == 27
    assert stats["curated_fonts"] == 32
    assert stats["transitions"] == 15
    assert stats["text_animations"] == 14
    assert stats["text_styles"] == 6
    assert stats["shake_presets"] == 9
    assert stats["post_fx_sliders"] == 6
    assert stats["color_grades"] == 9

    # Every Pydantic scene module must have rich metadata registered in SCENE_MODULE_REGISTRY
    assert set(ALL_SCENE_MODULES) == set(SCENE_MODULE_REGISTRY.keys())
    assert len(blueprint_json_schema["properties"]["scenes"]["items"]["oneOf"]) == len(
        ALL_SCENE_MODULES
    )
    assert list(ALL_CURATED_FONTS) == blueprint_json_schema["$defs"]["CuratedFont"]["enum"]
    assert list(ALL_TRANSITIONS) == blueprint_json_schema["$defs"]["TransitionType"]["enum"]
    assert list(ALL_TEXT_ANIMATIONS) == blueprint_json_schema["$defs"]["TextAnimationPreset"]["enum"]
    assert list(ALL_SHAKE_PRESETS) == blueprint_json_schema["$defs"]["ShakePreset"]["enum"]
    assert list(ALL_COLOR_GRADES) == blueprint_json_schema["$defs"]["ColorGradePreset"]["enum"]

    # Prompt builders include all 26 modules & rulebook sections
    catalog_prompt = build_director_catalog_prompt()
    for mod in ALL_SCENE_MODULES:
        assert mod in catalog_prompt
    rulebook = build_style_rulebook_prompt()
    assert "STYLE-TO-BUILDING-BLOCKS" in rulebook
    assert "IOS_CHAT_NOTIFICATION" in rulebook
    assert "JJ_MULTICAM_VELOCITY" in rulebook

    # Deterministic normalizers
    assert normalize_curated_font("playfair display") == "Playfair Display"
    assert normalize_curated_font("NonExistentFont", "Syne") == "Syne"
    assert normalize_transition_type("warm-sunlight-flare") == "warm_sunlight_flare"
    assert normalize_shake_preset("alight-bounce") == "alight_bounce"
    assert normalize_color_grade("WARM_KODAK") == "warm_kodak"


def test_freeform_motion_canvas_validates_in_json_schema_and_pydantic(
    blueprint_json_schema: dict,
) -> None:
    """Validate FREEFORM_MOTION_CANVAS (3D camera, custom bezier, 6 layer types, beatReaction)."""
    payload = {
        "version": "1.0",
        "meta": {
            "title": "Freeform Motion Canvas Test",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 270,
            "bpm": 120,
            "beatFrames": [0, 30, 60, 90, 120, 150, 180, 210, 240],
        },
        "theme": {
            "lightBackground": "#F6F1E7",
            "darkBackground": "#07080D",
            "primaryTextLight": "#FAF7F2",
            "primaryTextDark": "#121318",
            "accentColor": "#E6FF2A",
            "secondaryAccent": "#F4B860",
            "fontHeading": "Cormorant Garamond",
            "fontBody": "JetBrains Mono",
        },
        "editableSlots": {
            "photos": [
                {
                    "slotId": "photo_1",
                    "label": "Hero Photo",
                    "defaultUrl": "/defaults/negoro-angin/photo-main.jpg",
                    "aspectHint": "portrait",
                }
            ],
            "texts": [
                {
                    "slotId": "hero_headline",
                    "label": "Headline",
                    "defaultValue": "Boundless Motion Craft",
                },
                {
                    "slotId": "card_label",
                    "label": "Card Label",
                    "defaultValue": "FREEFORM 60FPS",
                },
            ],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "freeform_1",
                "module": "FREEFORM_MOTION_CANVAS",
                "startFrame": 0,
                "durationInFrames": 270,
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
                        "colors": ["#1B1F2E", "#050609"],
                        "angleDeg": 135,
                    },
                    "perspectivePx": 1200,
                    "cameraKeyframes": [
                        {"frame": 0, "scale": 1.05, "rotateY": -4, "easing": "expoOut"},
                        {"frame": 135, "scale": 1.0, "rotateY": 2.5, "easing": [0.16, 1, 0.3, 1]},
                    ],
                    "layers": [
                        {
                            "id": "l_img",
                            "type": "image",
                            "zIndex": 1,
                            "startFrame": 0,
                            "endFrame": 270,
                            "photoSlotId": "photo_1",
                            "style": {
                                "widthPct": 100,
                                "heightPct": 100,
                                "useMotionTile": True,
                                "objectFit": "cover",
                            },
                            "keyframes": [
                                {"frame": 0, "xPct": 50, "yPct": 50, "scale": 1.04, "opacity": 0.8},
                                {"frame": 135, "scale": 1.1, "easing": [0.16, 1, 0.3, 1]},
                            ],
                            "beatReaction": {
                                "enabled": True,
                                "scaleBoost": 0.12,
                                "yKickPx": -16,
                                "rotateKickDeg": 2.8,
                                "blurKickPx": 4,
                                "flashBoost": 0.32,
                                "decayFrames": 4.5,
                            },
                        },
                        {
                            "id": "l_orb",
                            "type": "gradient_orb",
                            "zIndex": 2,
                            "startFrame": 0,
                            "endFrame": 270,
                            "style": {"widthPct": 60, "heightPct": 40, "color": "#F4B860", "blendMode": "screen"},
                            "keyframes": [{"frame": 0, "xPct": 30, "yPct": 30, "opacity": 0.4}],
                        },
                        {
                            "id": "l_svg",
                            "type": "svg_path",
                            "zIndex": 3,
                            "startFrame": 10,
                            "endFrame": 270,
                            "content": "M 60 720 C 260 520, 420 820, 960 440",
                            "style": {"widthPct": 100, "heightPct": 100, "color": "#E6FF2A", "borderWidth": 6},
                            "keyframes": [
                                {"frame": 10, "strokeProgress": 0},
                                {"frame": 120, "strokeProgress": 1, "easing": [0.16, 1, 0.3, 1]},
                            ],
                        },
                        {
                            "id": "l_card",
                            "type": "glass_card",
                            "zIndex": 4,
                            "startFrame": 20,
                            "endFrame": 270,
                            "textSlotId": "card_label",
                            "style": {
                                "widthPct": 78,
                                "heightPct": 9,
                                "borderRadius": 20,
                                "backdropBlurPx": 22,
                                "fontFamily": "JetBrains Mono",
                                "fontSize": 22,
                                "color": "#E6FF2A",
                            },
                            "keyframes": [
                                {"frame": 20, "xPct": 50, "yPct": 86, "opacity": 0},
                                {"frame": 60, "xPct": 50, "yPct": 78, "opacity": 1, "easing": "springSnappy"},
                            ],
                        },
                        {
                            "id": "l_txt",
                            "type": "text",
                            "zIndex": 5,
                            "startFrame": 18,
                            "endFrame": 270,
                            "textSlotId": "hero_headline",
                            "style": {
                                "widthPct": 86,
                                "fontFamily": "Cormorant Garamond",
                                "fontSize": 104,
                                "fontWeight": 700,
                                "color": "#FAF7F2",
                                "textAlign": "center",
                            },
                            "keyframes": [
                                {"frame": 18, "xPct": 50, "yPct": 56, "opacity": 0, "clipInsetBottomPct": 100},
                                {
                                    "frame": 78,
                                    "xPct": 50,
                                    "yPct": 48,
                                    "opacity": 1,
                                    "clipInsetBottomPct": 0,
                                    "letterSpacingPx": 4,
                                    "easing": [0.16, 1, 0.3, 1],
                                },
                            ],
                        },
                    ],
                },
            }
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert parsed.scenes[0].module == "FREEFORM_MOTION_CANVAS"
    assert len(parsed.scenes[0].props.layers) == 5
    assert parsed.scenes[0].props.cameraKeyframes[1].easing == (0.16, 1.0, 0.3, 1.0)
