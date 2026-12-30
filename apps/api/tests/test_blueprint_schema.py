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
        "pastel-mograph-cutout.golden.json",
        "multiapp-social-story.golden.json",
        "polaroid-ig-orbit-reel.golden.json",
        "volumetric-cloud-heaven.golden.json",
        "paparazzi-3d-world-journey.golden.json",
        "mauve-doodle-sticker-jj.golden.json",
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
    assert len(defs["CuratedFont"]["enum"]) == 64
    assert list(get_args(TextAnimationPreset)) == defs["TextAnimationPreset"]["enum"]
    assert len(defs["TextAnimationPreset"]["enum"]) == 16
    assert list(get_args(TextStylePreset)) == defs["TextStylePreset"]["enum"]
    assert len(defs["TextStylePreset"]["enum"]) == 12
    assert list(get_args(TransitionType)) == defs["TransitionType"]["enum"]
    assert len(defs["TransitionType"]["enum"]) == 26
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
    assert len(blueprint_json_schema["properties"]["scenes"]["items"]["oneOf"]) == 42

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
    assert stats["scene_modules"] == 42
    assert stats["curated_fonts"] == 64
    assert stats["transitions"] == 26
    assert stats["text_animations"] == 16
    assert stats["text_styles"] == 12
    assert stats["shake_presets"] == 9
    assert stats["post_fx_sliders"] == 10
    assert stats["color_grades"] == 9
    assert stats["border_frame_styles"] == 7
    assert stats["stop_motion_fps_options"] == 4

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


def test_mixed_media_fonts_global_fx_and_bg_removal_fallback(
    blueprint_json_schema: dict,
) -> None:
    """Validate +26 mixed-media/pop-art fonts, expanded globalFx options, and bg_removal RGBA cutout output."""
    from io import BytesIO
    from PIL import Image
    from app.services.bg_removal import _pillow_safe_fallback_png

    payload = {
        "version": "1.0",
        "meta": {
            "title": "Mixed Media Pop-Art Collage",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 240,
            "bpm": 122,
            "beatFrames": [0, 30, 60, 90, 120, 150, 180, 210],
        },
        "theme": {
            "lightBackground": "#F7F1E3",
            "darkBackground": "#0E1015",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#141210",
            "accentColor": "#FF542E",
            "secondaryAccent": "#FFD447",
            "fontHeading": "Shrikhand",
            "fontBody": "Special Elite",
        },
        "editableSlots": {"photos": [], "texts": [], "assets": [], "audio": None},
        "globalFx": {
            "stopMotionFps": 15,
            "paperFoldCrease": 0.45,
            "halftoneOverlay": 0.55,
            "chromaticBeatBoost": 0.6,
            "borderFrameStyle": "airmail_stripes",
            "paperTexture": 0.3,
        },
        "colorGrade": "warm_kodak",
        "scenes": [
            {
                "id": "pop_scene_1",
                "module": "KINETIC_TYPO_SOLO",
                "startFrame": 0,
                "durationInFrames": 240,
                "backgroundTheme": "light",
                "camera": {
                    "zoomFrom": 1.0,
                    "zoomTo": 1.04,
                    "shakePreset": "dreamy_float",
                    "easing": "expoOut",
                },
                "transitionOut": {"type": "paper_fold", "durationFrames": 14},
                "props": {
                    "words": [
                        {"text": "MIXED MEDIA", "atFrame": 0, "animation": "spring_pop"}
                    ]
                },
            }
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert parsed.theme.fontHeading == "Shrikhand"
    assert parsed.theme.fontBody == "Special Elite"
    assert parsed.globalFx is not None
    assert parsed.globalFx.stopMotionFps == 15
    assert parsed.globalFx.paperFoldCrease == 0.45
    assert parsed.globalFx.halftoneOverlay == 0.55
    assert parsed.globalFx.chromaticBeatBoost == 0.6
    assert parsed.globalFx.borderFrameStyle == "airmail_stripes"

    # Verify bg_removal safe fallback produces a valid RGBA PNG with transparent border pixels
    img = Image.new("RGB", (32, 32), color=(255, 255, 255))
    for y in range(10, 22):
        for x in range(10, 22):
            img.putpixel((x, y), (220, 40, 40))
    buf = BytesIO()
    img.save(buf, format="PNG")
    out_bytes = _pillow_safe_fallback_png(buf.getvalue())
    with Image.open(BytesIO(out_bytes)) as out_img:
        assert out_img.mode == "RGBA"
        assert out_img.getpixel((0, 0))[3] == 0
        assert out_img.getpixel((16, 16))[3] == 255


def test_collage_text_styles_and_seven_new_transitions_validate(
    blueprint_json_schema: dict,
) -> None:
    """Validate all 5 new CollageTextStyles and 7 new paper/comic transitions in JSON Schema & Pydantic v2."""
    from typing import get_args
    from app.schemas.blueprint import ComicBubbleTail

    defs = blueprint_json_schema["$defs"]
    assert list(get_args(ComicBubbleTail)) == defs["ComicBubbleTail"]["enum"]

    new_transitions = [
        "paper_rip_wipe",
        "origami_unfold",
        "envelope_slide_in",
        "starburst_explode",
        "whip_zoom_blur",
        "comic_wipe_diagonal",
        "camera_pan_slide",
    ]
    new_text_styles = [
        "rubber_stamp",
        "sticker_outline",
        "ransom_tape",
        "comic_bubble",
        "underline_scribble",
    ]

    cam = {
        "zoomFrom": 1.0,
        "zoomTo": 1.03,
        "shakePreset": "dreamy_float",
        "easing": "expoOut",
    }

    scenes = []
    for idx, tr_type in enumerate(new_transitions):
        style_name = new_text_styles[idx % len(new_text_styles)]
        word: dict = {
            "text": f"Word {idx + 1}",
            "atFrame": 6,
            "endFrame": 100,
            "tiltDeg": -3,
            "animation": "spring_pop",
            "textStyle": style_name,
            "fillColor": "#FFD447",
            "strokeColor": "#141210",
        }
        if style_name == "comic_bubble":
            word["bubbleTail"] = ["left", "right", "bottom"][idx % 3]
        scenes.append(
            {
                "id": f"collage_tr_{idx + 1}",
                "module": "KINETIC_TYPO_SOLO",
                "startFrame": idx * 120,
                "durationInFrames": 120,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": tr_type, "durationFrames": 14},
                "props": {"words": [word]},
            }
        )

    payload = {
        "version": "1.0",
        "meta": {
            "title": "Collage Typography & 7 Paper Transitions Verification",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": len(new_transitions) * 120,
            "bpm": 120,
        },
        "theme": {
            "lightBackground": "#F7F1E3",
            "darkBackground": "#101116",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#141210",
            "accentColor": "#FF4D2D",
            "secondaryAccent": "#FFD447",
            "fontHeading": "Fraunces",
            "fontBody": "Special Elite",
        },
        "editableSlots": {"photos": [], "texts": [], "assets": [], "audio": None},
        "scenes": scenes,
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert [s.transitionOut.type for s in parsed.scenes] == new_transitions
    assert {s.props.words[0].textStyle for s in parsed.scenes} == set(new_text_styles)


def test_pack_c_six_mixed_media_modules_validate_in_json_schema_and_pydantic(
    blueprint_json_schema: dict,
) -> None:
    """Validate all 6 Pack C Mixed-Media & Paper-Craft modules, 4:5 (1080x1350), and MediaSlot.cutoutUrl."""
    cam = {
        "zoomFrom": 1.0,
        "zoomTo": 1.03,
        "shakePreset": "none",
        "easing": "expoOut",
    }
    payload = {
        "version": "1.0",
        "meta": {
            "title": "Pack C Mixed-Media & Paper-Craft 6-Module Suite",
            "width": 1080,
            "height": 1350,
            "fps": 60,
            "durationInFrames": 1080,
            "bpm": 120,
            "beatFrames": [0, 30, 60, 90, 120, 150, 180],
        },
        "theme": {
            "lightBackground": "#F8F2E4",
            "darkBackground": "#144272",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#141210",
            "accentColor": "#FF4D2D",
            "secondaryAccent": "#FFD447",
            "fontHeading": "Fraunces",
            "fontBody": "Special Elite",
        },
        "editableSlots": {
            "photos": [
                {
                    "slotId": "p1",
                    "label": "Main Subject",
                    "defaultUrl": "/defaults/negoro-angin/photo-main.jpg",
                    "cutoutUrl": "/defaults/jedag-jedug/photo-1.png",
                },
                {
                    "slotId": "p2",
                    "label": "Partner Photo",
                    "defaultUrl": "/defaults/jedag-jedug/photo-2.png",
                },
                {
                    "slotId": "p3",
                    "label": "Extra Polaroid",
                    "defaultUrl": "/defaults/jedag-jedug/photo-3.png",
                },
            ],
            "texts": [
                {"slotId": "t_stamp", "label": "Stamp", "defaultValue": "MILIKKU?"},
                {"slotId": "t_wrong", "label": "Wrong", "defaultValue": "SALAH"},
                {"slotId": "t_right", "label": "Right", "defaultValue": "BENAR"},
            ],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "c1_notebook",
                "module": "NOTEBOOK_STAMP_COLLAGE",
                "startFrame": 0,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "paper_rip_wipe", "durationFrames": 14},
                "props": {
                    "photoSlot": "p1",
                    "stampTextSlot": "t_stamp",
                    "stampText": "MILIKKU?",
                    "stopMotionFps": 15,
                    "words": [
                        {"text": "kau", "atFrame": 18, "textStyle": "ransom_tape"},
                        {"text": "milikku?", "atFrame": 36, "textStyle": "sticker_outline"},
                    ],
                },
            },
            {
                "id": "c2_puzzle",
                "module": "PUZZLE_DUO_STAGE",
                "startFrame": 180,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "origami_unfold", "durationFrames": 14},
                "props": {
                    "photoSlotA": "p1",
                    "photoSlotB": "p2",
                    "lockAtFrame": 36,
                    "separateAtFrame": 110,
                    "words": [{"text": "DUO", "atFrame": 20, "textStyle": "sticker_outline"}],
                },
            },
            {
                "id": "c3_popart",
                "module": "POPART_SPEECH_STARBURST",
                "startFrame": 360,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "starburst_explode", "durationFrames": 14},
                "props": {
                    "photoSlot": "p1",
                    "revealAtFrame": 60,
                    "bubbles": [
                        {"text": "HEY!", "atFrame": 12, "side": "left"},
                        {"text": "LOOK!", "atFrame": 30, "side": "right"},
                    ],
                    "words": [{"text": "POP!", "atFrame": 72, "textStyle": "rubber_stamp"}],
                },
            },
            {
                "id": "c4_airmail",
                "module": "AIRMAIL_AIRPLANE_REVEAL",
                "startFrame": 540,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "envelope_slide_in", "durationFrames": 14},
                "props": {
                    "photoSlot": "p2",
                    "unfoldAtFrame": 48,
                    "showFlowers": True,
                    "crossOutStampText": "TOLAK",
                    "crossOutAtFrame": 100,
                },
            },
            {
                "id": "c5_vinyl",
                "module": "DUOTONE_VINYL_CUTOUT",
                "startFrame": 720,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "comic_wipe_diagonal", "durationFrames": 14},
                "props": {
                    "photoSlot": "p1",
                    "miniVinylCount": 2,
                    "spinRpm": 33,
                    "closingTapeText": "REPEAT",
                },
            },
            {
                "id": "c6_postage",
                "module": "POSTAGE_STAMP_LETTER_FINALE",
                "startFrame": 900,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "cut", "durationFrames": 0},
                "props": {
                    "mode": "combined",
                    "switchToLetterAtFrame": 72,
                    "mainPhotoSlot": "p1",
                    "polaroidPhotoSlots": ["p2", "p3"],
                    "wrongStampSlot": "t_wrong",
                    "rightStampSlot": "t_right",
                    "stampFlipAtFrame": 120,
                },
            },
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert parsed.meta.height == 1350
    assert parsed.editableSlots.photos[0].cutoutUrl == "/defaults/jedag-jedug/photo-1.png"
    assert [s.module for s in parsed.scenes] == [
        "NOTEBOOK_STAMP_COLLAGE",
        "PUZZLE_DUO_STAGE",
        "POPART_SPEECH_STARBURST",
        "AIRMAIL_AIRPLANE_REVEAL",
        "DUOTONE_VINYL_CUTOUT",
        "POSTAGE_STAMP_LETTER_FINALE",
    ]


def test_freeform_papercraft_upgrade_vision_pass1_and_rembg_routes(
    blueprint_json_schema: dict,
) -> None:
    """Validate upgraded FREEFORM_MOTION_CANVAS (procedural bg, stopMotionFps, starburst/stamp_badge, cutout/textStyle),
    Pass 1 PAPER_CRAFT_POPART VisionObservation fields, and mounted FastAPI rembg endpoints.
    """
    from app.main import app as fastapi_app
    from app.services.gemini_ai import VisionObservation

    payload = {
        "version": "1.0",
        "meta": {
            "title": "Freeform Paper-Craft Pop-Art Canvas",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 180,
            "bpm": 120,
        },
        "theme": {
            "lightBackground": "#F8F2E4",
            "darkBackground": "#141210",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#141210",
            "accentColor": "#FF4D2D",
            "secondaryAccent": "#FFD447",
            "fontHeading": "Fraunces",
            "fontBody": "Special Elite",
        },
        "editableSlots": {
            "photos": [
                {
                    "slotId": "p1",
                    "label": "Cutout Subject",
                    "defaultUrl": "/defaults/jedag-jedug/photo-1.png",
                    "cutoutUrl": "/defaults/jedag-jedug/photo-1.png",
                }
            ],
            "texts": [
                {"slotId": "t1", "label": "Pop Title", "defaultValue": "POP ART!"},
            ],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "ff_popart_1",
                "module": "FREEFORM_MOTION_CANVAS",
                "startFrame": 0,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": {
                    "zoomFrom": 1.0,
                    "zoomTo": 1.02,
                    "shakePreset": "none",
                    "easing": "expoOut",
                },
                "transitionOut": {"type": "paper_rip_wipe", "durationFrames": 14},
                "props": {
                    "canvasBackground": {
                        "type": "comic_sunburst",
                        "colors": ["#FF542E", "#FFD447"],
                        "rayCount": 18,
                        "spinDegPerSec": 10,
                    },
                    "stopMotionFps": 15,
                    "perspectivePx": 1200,
                    "cameraKeyframes": [{"frame": 0, "scale": 1.0}],
                    "layers": [
                        {
                            "id": "burst_1",
                            "type": "starburst",
                            "zIndex": 1,
                            "startFrame": 0,
                            "endFrame": 180,
                            "style": {"widthPct": 72, "backgroundColor": "#FFF3B0"},
                            "keyframes": [{"frame": 0, "xPct": 50, "yPct": 50}],
                        },
                        {
                            "id": "cutout_1",
                            "type": "image",
                            "zIndex": 2,
                            "startFrame": 6,
                            "endFrame": 180,
                            "photoSlotId": "p1",
                            "style": {
                                "widthPct": 52,
                                "heightPct": 44,
                                "useCutout": True,
                                "stickerOutline": True,
                                "duotoneEchoColor": "#2563EB",
                            },
                            "keyframes": [{"frame": 6, "xPct": 50, "yPct": 50}],
                        },
                        {
                            "id": "stamp_1",
                            "type": "stamp_badge",
                            "zIndex": 3,
                            "startFrame": 12,
                            "endFrame": 180,
                            "content": "VERIFIED",
                            "style": {"color": "#C92A2A", "fontFamily": "Special Elite"},
                            "keyframes": [{"frame": 12, "xPct": 72, "yPct": 22, "rotate": -8}],
                        },
                        {
                            "id": "bubble_1",
                            "type": "text",
                            "zIndex": 4,
                            "startFrame": 18,
                            "endFrame": 180,
                            "textSlotId": "t1",
                            "style": {
                                "widthPct": 75,
                                "fontFamily": "Bangers",
                                "fontSize": 72,
                                "backgroundColor": "#FFF7CC",
                                "textStyle": "comic_bubble",
                                "bubbleTail": "left",
                            },
                            "keyframes": [{"frame": 18, "xPct": 50, "yPct": 82}],
                        },
                    ],
                },
            }
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    ff = parsed.scenes[0]
    assert ff.module == "FREEFORM_MOTION_CANVAS"
    assert ff.props.canvasBackground.type == "comic_sunburst"
    assert ff.props.stopMotionFps == 15
    assert [l.type for l in ff.props.layers] == ["starburst", "image", "stamp_badge", "text"]

    # Verify VisionObservation Pass 1 schema accepts PAPER_CRAFT_POPART + cutout/stopMotion flags
    obs = VisionObservation.model_validate(
        {
            "primaryStyle": "PAPER_CRAFT_POPART",
            "colorPalette": {"background": "#F8F2E4", "primaryText": "#141210", "accent": "#FF4D2D"},
            "usesSubjectCutouts": True,
            "hasStopMotionFeel": True,
            "detectedGraphicElements": ["rubber_stamp", "comic_bubble", "puzzle", "sunburst"],
            "scenesObserved": [
                {
                    "startSec": 0.0,
                    "endSec": 4.0,
                    "visualDescription": "Notebook stamp collage with cutout",
                    "suggestedModule": "NOTEBOOK_STAMP_COLLAGE",
                }
            ],
        }
    )
    assert obs.primaryStyle == "PAPER_CRAFT_POPART"
    assert obs.usesSubjectCutouts is True
    assert obs.hasStopMotionFeel is True

    # Verify both RemBG endpoints exist in FastAPI OpenAPI schema (/docs)
    openapi_paths = fastapi_app.openapi()["paths"]
    assert "/api/rembg" in openapi_paths
    assert "post" in openapi_paths["/api/rembg"]
    assert "/api/assets/{asset_id}/remove-bg" in openapi_paths
    assert "post" in openapi_paths["/api/assets/{asset_id}/remove-bg"]


def test_batch_01_all_8_new_modules_and_3d_jj_validate(
    blueprint_json_schema: dict,
) -> None:
    """Validate all 8 Batch 01 Scene Modules, 6 new fonts, 4 new transitions, and 3D JJ rig props."""
    cam = {
        "zoomFrom": 1.0,
        "zoomTo": 1.04,
        "shakePreset": "dreamy_float",
        "easing": "expoOut",
    }
    payload = {
        "version": "1.0",
        "meta": {
            "title": "Batch 01 Reference Replication Suite",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 1620,
            "bpm": 128,
            "beatFrames": [0, 28, 56, 84, 112, 140],
        },
        "theme": {
            "lightBackground": "#F8F6F2",
            "darkBackground": "#0A0C12",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#18181B",
            "accentColor": "#C837AB",
            "secondaryAccent": "#38BDF8",
            "fontHeading": "Bagel Fat One",
            "fontBody": "Allura",
        },
        "globalFx": {
            "lightLeak": "prismatic_vignette",
            "particles": "sky_mist",
            "borderFrameStyle": "doodle_torn_dark",
            "prismaticVignette": 0.65,
            "persistentPlayerBadge": {
                "title": "Dreamy Vibes",
                "handle": "@oneremo.studio",
                "accentColor": "#1DB954",
            },
        },
        "editableSlots": {
            "photos": [
                {
                    "slotId": "photo_1",
                    "label": "Hero Photo 1",
                    "aspectHint": "portrait",
                    "defaultUrl": "/defaults/jedag-jedug/photo1.jpg",
                },
                {
                    "slotId": "photo_2",
                    "label": "Hero Photo 2",
                    "aspectHint": "portrait",
                    "defaultUrl": "/defaults/jedag-jedug/photo2.jpg",
                },
            ],
            "texts": [
                {"slotId": "headline_1", "label": "Cloud Headline", "defaultValue": "I hope"},
                {"slotId": "ig_user", "label": "IG Username", "defaultValue": "katarinabluu"},
            ],
            "assets": [],
            "audio": None,
        },
        "scenes": [
            {
                "id": "scene_cloud_1",
                "module": "CLOUD_TYPO_STAGE",
                "startFrame": 0,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "meadow_cloud_parting", "durationFrames": 14},
                "props": {
                    "headlineSlot": "headline_1",
                    "headlineText": "I hope",
                    "scriptOverlayText": "you never forget this sky",
                    "skyStyle": "cobalt_dream",
                },
            },
            {
                "id": "scene_ig_chat_2",
                "module": "IG_CHAT_STORY",
                "startFrame": 180,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "swirl_spin_blur", "durationFrames": 14},
                "props": {
                    "mode": "dark",
                    "avatarPhotoSlot": "photo_1",
                    "headerTitleSlot": "ig_user",
                    "messages": [
                        {"text": "Hey, are you awake?", "atFrame": 8, "isSender": False},
                        {
                            "text": "Always for you",
                            "atFrame": 48,
                            "isSender": True,
                            "reactionEmoji": "❤️",
                            "reactionAtFrame": 76,
                        },
                    ],
                },
            },
            {
                "id": "scene_heavenly_3",
                "module": "HEAVENLY_PARALLAX_COLLAGE",
                "startFrame": 360,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "horizontal_strip_slice", "durationFrames": 14},
                "props": {
                    "subjectPhotoSlot": "photo_1",
                    "headlineText": "HEAVENLY",
                    "scriptCaptionText": "drifting in golden light",
                },
            },
            {
                "id": "scene_pastel_4",
                "module": "PASTEL_MOGRAPH_CUTOUT_LYRICS",
                "startFrame": 540,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "vhs_scanline_glitch_tear", "durationFrames": 14},
                "props": {
                    "photoSlots": ["photo_1", "photo_2"],
                    "stageMode": "combined",
                    "morphFromWord": "berbeda",
                    "morphToWord": "bersama",
                    "morphAtFrame": 42,
                },
            },
            {
                "id": "scene_social_5",
                "module": "SOCIAL_UI_MULTIAPP_STORY",
                "startFrame": 720,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "whip_zoom_blur", "durationFrames": 12},
                "props": {
                    "uiMode": "spotify_green_lyrics",
                    "primaryPhotoSlot": "photo_1",
                    "titleText": "Midnight Rain",
                    "subtitleText": "Live Session",
                    "bodyText": "Every second feels cinematic with you.",
                },
            },
            {
                "id": "scene_doodle_6",
                "module": "DOODLE_FRAME_STICKER_JJ",
                "startFrame": 900,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "camera_pan_slide", "durationFrames": 14},
                "props": {
                    "photoSlots": ["photo_1", "photo_2"],
                    "cutFrames": [0, 45, 90, 135],
                    "words": [
                        {
                            "text": "SO CUTE",
                            "atFrame": 12,
                            "endFrame": 160,
                            "textStyle": "sticker_outline",
                            "animation": "letter_swap_morph",
                        }
                    ],
                },
            },
            {
                "id": "scene_wall_7",
                "module": "TAPED_WALL_WORLD_JOURNEY",
                "startFrame": 1080,
                "durationInFrames": 180,
                "backgroundTheme": "light",
                "camera": cam,
                "transitionOut": {"type": "cross_fade", "durationFrames": 12},
                "props": {
                    "photoSlots": ["photo_1", "photo_2"],
                    "noteTitleText": "Memories 2026",
                },
            },
            {
                "id": "scene_orbital_8",
                "module": "ORBITAL_SPACE_LASER_STAGE",
                "startFrame": 1260,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "whip_zoom", "durationFrames": 12},
                "props": {
                    "photoSlot": "photo_2",
                    "headlineText": "ACROSS THE UNIVERSE",
                    "laserStrikeAtFrame": 36,
                },
            },
            {
                "id": "scene_jj3d_9",
                "module": "JJ_MULTICAM_VELOCITY",
                "startFrame": 1440,
                "durationInFrames": 180,
                "backgroundTheme": "dark",
                "camera": cam,
                "transitionOut": {"type": "cut", "durationFrames": 0},
                "props": {
                    "photoSlots": ["photo_1", "photo_2"],
                    "cutFrames": [0, 30, 60, 90, 120, 150],
                    "enable3DCamera": True,
                    "perspectivePx": 1150,
                    "panStrengthPx": 125,
                    "zPunchPx": 160,
                    "rotateYDeg": 16,
                    "rotateZDeg": 9,
                    "useMotionTile": True,
                },
            },
        ],
    }

    jsonschema.validate(instance=payload, schema=blueprint_json_schema)
    parsed = MotionTemplateBlueprint.model_validate(payload)
    assert len(parsed.scenes) == 9
    assert parsed.theme.fontHeading == "Bagel Fat One"
    assert parsed.theme.fontBody == "Allura"
    assert parsed.globalFx is not None
    assert parsed.globalFx.prismaticVignette == 0.65
    assert parsed.globalFx.persistentPlayerBadge is not None
    assert parsed.scenes[-1].module == "JJ_MULTICAM_VELOCITY"
    assert parsed.scenes[-1].props.enable3DCamera is True

