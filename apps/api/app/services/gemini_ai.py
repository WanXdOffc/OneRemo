from __future__ import annotations

import asyncio
import json
import re
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Awaitable, Callable, Literal, Optional

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.core.config import REPO_ROOT, settings
from app.schemas.blueprint import MotionTemplateBlueprint
from app.services.audio_analyzer import MediaAnalysisResult
from app.services.catalog_registry import (
    ALL_BORDER_FRAME_STYLES,
    ALL_COLOR_GRADES,
    ALL_CURATED_FONTS,
    ALL_GOBO_SHADOWS,
    ALL_LIGHT_LEAKS,
    ALL_PARTICLES,
    ALL_SCENE_MODULES,
    ALL_SHAKE_PRESETS,
    ALL_STOP_MOTION_FPS,
    ALL_TEXT_ANIMATIONS,
    ALL_TEXT_STYLES,
    ALL_TRANSITIONS,
    PHOTO_BLOCKED_MODULES,
    PURE_TYPOGRAPHY_MODULES,
    build_director_catalog_prompt,
    build_style_rulebook_prompt,
    normalize_color_grade,
    normalize_curated_font,
    normalize_shake_preset,
    normalize_transition_type,
)
from app.services.skill_loader import (
    compose_pass2_skills_block,
    get_pass1_deconstruction_skill_block,
    load_skill_markdown,
)
from app.services.tiktok_scraper import (
    compress_video_for_gemini,
    extract_reference_keyframes,
)

EXAMPLES_DIR = REPO_ROOT / "shared" / "examples"

VALID_DEFAULT_ASSETS = {
    "photo_1": "/defaults/jedag-jedug/photo-1.png",
    "photo_2": "/defaults/jedag-jedug/photo-2.png",
    "photo_3": "/defaults/jedag-jedug/photo-3.png",
    "editorial_photo": "/defaults/negoro-angin/photo-main.jpg",
    "album_cover": "/defaults/negoro-angin/album-cover.jpg",
    "logo": "/defaults/assets/oneremo-logo.svg",
    "audio_editorial": "/defaults/negoro-angin/sample-bgm.mp3",
    "audio_jj": "/defaults/jedag-jedug/audio.mp3",
    "audio_vscode": "/defaults/lirik-vscode/audio.mp3",
}

ALL_SCENE_MODULE_LITERALS = Literal[
    "DEVICE_CAMERA_INTRO",
    "PHONE_MOCKUP_STAGE",
    "SYNCED_LYRICS_VIEW",
    "VINYL_TURNTABLE",
    "RIBBON_PATH_TYPOGRAPHY",
    "MUSIC_PLAYER_OUTRO",
    "PHOTO_VELOCITY_CUT",
    "KINETIC_TYPO_SOLO",
    "CODE_EDITOR_WINDOW",
    "SCRAPBOOK_COLLAGE_JOURNEY",
    "POLAROID_TABLE_SHOWCASE",
    "SUNLIT_MINIMAL_TYPO",
    "IOS_CHAT_NOTIFICATION",
    "FILM_STRIP_ROLL",
    "NEWSPAPER_MAGAZINE_COLLAGE",
    "NOTES_STORY_TYPING",
    "SPOTIFY_WRAPPED_CARD",
    "CELEBRATION_GREETING_STAGE",
    "GLASS_ALBUM_SHOWCASE",
    "JJ_MULTICAM_VELOCITY",
    "SPLIT_SCREEN_BENTO_BEAT",
    "THREE_D_CARD_CAROUSEL",
    "KINETIC_3D_GRID_STAGE",
    "VHS_RETRO_CAMCORDER",
    "MANGA_HALFTONE_PANEL",
    "AUDIO_SPECTRUM_STAGE",
    "FREEFORM_MOTION_CANVAS",
    "NOTEBOOK_STAMP_COLLAGE",
    "PUZZLE_DUO_STAGE",
    "POPART_SPEECH_STARBURST",
    "AIRMAIL_AIRPLANE_REVEAL",
    "DUOTONE_VINYL_CUTOUT",
    "POSTAGE_STAMP_LETTER_FINALE",
    "CUSTOM_FORGED_MODULE",
    "CLOUD_TYPO_STAGE",
    "IG_CHAT_STORY",
    "HEAVENLY_PARALLAX_COLLAGE",
    "PASTEL_MOGRAPH_CUTOUT_LYRICS",
    "SOCIAL_UI_MULTIAPP_STORY",
    "DOODLE_FRAME_STICKER_JJ",
    "TAPED_WALL_WORLD_JOURNEY",
    "ORBITAL_SPACE_LASER_STAGE",
]


# =============================================================================
# Pass 1: Pure Vision + Audio Observation Schema
# =============================================================================


class VisionColorPalette(BaseModel):
    background: str = Field(default="#EFE7D8", max_length=32)
    primaryText: str = Field(default="#2B241E", max_length=32)
    accent: str = Field(default="#B56A45", max_length=32)
    secondaryAccent: str = Field(default="#7D6249", max_length=32)


class ObservedScene(BaseModel):
    startSec: float = Field(ge=0.0)
    endSec: float = Field(ge=0.0)
    visualDescription: str = Field(min_length=4, max_length=500)
    cameraMotion: str = Field(default="smooth glide", max_length=160)
    backgroundTexture: str = Field(default="warm paper", max_length=120)
    photoCountInScene: int = Field(default=0, ge=0, le=10)
    suggestedModule: ALL_SCENE_MODULE_LITERALS


class ObservedText(BaseModel):
    text: str = Field(min_length=1, max_length=200)
    startSec: float = Field(ge=0.0)
    endSec: float = Field(ge=0.0)
    styleHint: str = Field(default="pill_tag", max_length=60)


class VisionObservation(BaseModel):
    primaryStyle: Literal[
        "PAPER_CRAFT_POPART",
        "SCRAPBOOK_COLLAGE",
        "EDITORIAL_PHONE_VINYL",
        "JJ_VELOCITY",
        "VSCODE_MACRO",
        "KINETIC_LYRICS_3D",
        "MINIMAL_TYPOGRAPHY",
        "CHAT_UI_STORY",
        "ANALOG_FILM_VHS",
        "EDITORIAL_PRINT_NOTES",
        "CELEBRATION_GREETING",
        "MANGA_COMIC",
        "MUSIC_WRAPPED_SPECTRUM",
        "MIXED_MOTION",
    ]
    colorPalette: VisionColorPalette
    scenesObserved: list[ObservedScene] = Field(min_length=1, max_length=15)
    onScreenTexts: list[ObservedText] = Field(default_factory=list)
    visualElements: list[str] = Field(default_factory=list)
    usesSubjectCutouts: bool = Field(default=False)
    hasStopMotionFeel: bool = Field(default=False)
    detectedGraphicElements: list[str] = Field(default_factory=list)
    motionGrammar: str = Field(default="smooth 60fps editorial motion", max_length=320)
    pacingProfile: Literal[
        "slow_poetic",
        "building_contrast",
        "rhythmic_editorial",
        "high_energy_cuts",
        "mixed_dynamic",
    ] = "rhythmic_editorial"
    visualDensity: Literal[
        "minimal",
        "balanced",
        "rich_collage",
        "kinetic_dense",
    ] = "balanced"
    freeformOpportunities: list[str] = Field(default_factory=list)
    requiredSkills: list[str] = Field(default_factory=list)
    observedFontStyle: str = Field(default="modern editorial", max_length=160)
    recommendedFontHeading: Optional[str] = Field(default=None, max_length=80)
    recommendedFontBody: Optional[str] = Field(default=None, max_length=80)
    recommendedColorGrade: Optional[str] = Field(default=None, max_length=60)
    needsFreeformCanvas: bool = Field(default=False)
    novelVisualTechniques: list[str] = Field(default_factory=list)
    moodSummary: str = Field(default="", max_length=400)


class Pass3CritiqueReport(BaseModel):
    overallScore: int = Field(ge=1, le=10)
    referenceMatchScore: Optional[int] = Field(default=None, ge=1, le=10)
    visualIssues: list[str] = Field(default_factory=list)
    shouldRevise: bool = Field(default=False)
    revisedBlueprint: Optional[dict[str, Any]] = Field(default=None)


@dataclass
class AIGenerationResult:
    blueprint: MotionTemplateBlueprint
    category: str
    description: str
    model_used: str
    recalled_recipe_ids: list[str]
    used_freeform_canvas: bool
    active_skills: list[str]
    qa_report: dict[str, Any]


# =============================================================================
# Storyboard Structured Schema (POST /api/ai/storyboard)
# =============================================================================


class StoryboardSceneDraft(BaseModel):
    index: int = Field(ge=1)
    module: ALL_SCENE_MODULE_LITERALS
    duration_sec: float = Field(ge=1.0, le=35.0)
    visual_description: str = Field(min_length=4, max_length=400)
    text_or_lyrics: str = Field(default="", max_length=600)
    camera_note: str = Field(default="smooth spring / expoOut", max_length=200)


class StoryboardDraft(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    aspect_ratio: Literal["9:16", "1:1", "16:9"] = "9:16"
    bpm_estimate: float = Field(default=120.0, ge=60.0, le=220.0)
    style_summary: str = Field(min_length=5, max_length=500)
    recommended_category: Literal[
        "LYRICS", "SHOWCASE", "VELOCITY", "MINIMALIST", "PROMO"
    ] = "SHOWCASE"
    scenes: list[StoryboardSceneDraft] = Field(min_length=1, max_length=12)


# =============================================================================
# Complete 26-Module Catalog & Style-to-Building-Blocks Rulebook (Auto-Synced)
# =============================================================================

SCENE_CATALOG_SUMMARY = build_director_catalog_prompt()
STYLE_RULEBOOK = build_style_rulebook_prompt()


def _has_real_gemini_key() -> bool:
    key = (settings.gemini_api_key or "").strip()
    return bool(key) and "your-gemini-api-key" not in key.lower()


TRANSIENT_BACKOFF_DELAYS: tuple[int, ...] = (3, 6)
GEMINI_HTTP_TIMEOUT_MS: int = 90_000
AUTO_CUTOUT_PER_PHOTO_TIMEOUT_SEC: float = 15.0
AUTO_CUTOUT_TOTAL_TIMEOUT_SEC: float = 45.0
RECIPE_MEMORY_TIMEOUT_SEC: float = 12.0


def _create_genai_client():
    from google import genai
    from google.genai import types

    if not _has_real_gemini_key():
        raise RuntimeError(
            "GEMINI_API_KEY belum dikonfigurasi di file .env. Isi API key Google Gemini terlebih dahulu."
        )
    # Disable hidden SDK retries (attempts=1) so our explicit 90s timeout + 2x (3s, 6s) backoff + 4-model cascade logs transparently.
    return genai.Client(
        api_key=settings.gemini_api_key.strip(),
        http_options=types.HttpOptions(
            timeout=GEMINI_HTTP_TIMEOUT_MS,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


def _extract_error_code(exc: Exception) -> Optional[int]:
    code = getattr(exc, "code", None)
    if isinstance(code, int):
        return code
    err_str = str(exc)
    for candidate in (503, 429, 504, 404, 500, 400, 401, 403):
        if (
            f"{candidate} " in err_str
            or f"'code': {candidate}" in err_str
            or f'"code": {candidate}' in err_str
        ):
            return candidate
    return None


def _is_retryable_503_or_429(exc: Exception) -> bool:
    code = _extract_error_code(exc)
    if code in (503, 429):
        return True
    lower = str(exc).lower()
    return (
        "503" in lower
        or "unavailable" in lower
        or "high demand" in lower
        or "429" in lower
        or "resource_exhausted" in lower
        or "rate limit" in lower
    )


def _is_model_fallbackable_error(exc: Exception) -> bool:
    code = _extract_error_code(exc)
    if code in (404, 504, 500, 502, 503, 429):
        return True
    lower = str(exc).lower()
    return any(
        token in lower
        for token in (
            "not_found",
            "no longer available",
            "deadline_exceeded",
            "timed out",
            "timeout",
            "internal",
            "overloaded",
        )
    )


def _call_gemini_transparent(
    client: Any,
    *,
    contents: Any,
    config: Any,
    model_chain: Optional[list[str]] = None,
    sleep_fn: Any = time.sleep,
) -> tuple[Any, str]:
    """Call Gemini across up to 4 ordered models with explicit 3x exponential backoff (3s, 7s, 15s) on 503/429.
    NEVER returns dummy/silent fallback data — raises the real API error if all models fail.
    """
    candidates = list(model_chain) if model_chain else settings.gemini_model_chain
    if not candidates:
        raise RuntimeError("Daftar model Gemini kosong.")

    errors_by_model: list[str] = []
    last_exc: Optional[Exception] = None

    for model_idx, model_name in enumerate(candidates, start=1):
        max_retries = len(TRANSIENT_BACKOFF_DELAYS)
        active_config = config

        for attempt in range(max_retries + 1):
            t0 = time.perf_counter()
            try:
                attempt_label = (
                    f"attempt 1 (model {model_idx}/{len(candidates)})"
                    if attempt == 0
                    else f"retry {attempt}/{max_retries} (model {model_idx}/{len(candidates)})"
                )
                print(
                    f"[gemini-ai] Calling generate_content(model='{model_name}', {attempt_label})...",
                    flush=True,
                )
                resp = client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=active_config,
                )
                elapsed = time.perf_counter() - t0
                print(
                    f"[gemini-ai] Model '{model_name}' responded in {elapsed:.2f}s",
                    flush=True,
                )
                return resp, model_name
            except Exception as exc:
                elapsed = time.perf_counter() - t0
                err_str = str(exc)
                code = _extract_error_code(exc)
                last_exc = exc

                # If model rejects thinking_config with 400, strip thinking_config and retry once immediately
                if (
                    code == 400
                    and "thinking" in err_str.lower()
                    and getattr(active_config, "thinking_config", None) is not None
                ):
                    print(
                        f"[gemini-ai] Model '{model_name}' rejected thinking_config; retrying without thinking_config...",
                        flush=True,
                    )
                    active_config = active_config.model_copy(
                        update={"thinking_config": None}
                    )
                    continue

                print(
                    f"[gemini-ai] Model '{model_name}' error after {elapsed:.2f}s "
                    f"(code={code or 'unknown'}): {err_str[:220]}",
                    flush=True,
                )

                # Hard plan/billing quota exhaustion on a model won't clear in 3s — fail over immediately
                if code == 429 and "exceeded your current quota" in err_str.lower():
                    errors_by_model.append(f"{model_name} (429 quota exhausted)")
                    if model_idx < len(candidates):
                        print(
                            f"[gemini-ai] Model '{model_name}' quota exhausted (429); "
                            f"langsung beralih ke model #{model_idx + 1}: '{candidates[model_idx]}'",
                            flush=True,
                        )
                    break

                if _is_retryable_503_or_429(exc):
                    if attempt < max_retries:
                        delay_sec = TRANSIENT_BACKOFF_DELAYS[attempt]
                        print(
                            f"[gemini-ai] Transient {code or '503/429'} on '{model_name}' — "
                            f"retry {attempt + 1}/{max_retries} in {delay_sec}s...",
                            flush=True,
                        )
                        sleep_fn(delay_sec)
                        continue

                    errors_by_model.append(
                        f"{model_name} (exhausted {max_retries} retries: {err_str[:140]})"
                    )
                    if model_idx < len(candidates):
                        print(
                            f"[gemini-ai] Model '{model_name}' tetap {code or '503/429'} setelah {max_retries}x retry; "
                            f"otomatis beralih ke model #{model_idx + 1}: '{candidates[model_idx]}'",
                            flush=True,
                        )
                    break

                if _is_model_fallbackable_error(exc):
                    errors_by_model.append(f"{model_name} ({err_str[:140]})")
                    if model_idx < len(candidates):
                        print(
                            f"[gemini-ai] Model '{model_name}' unavailable ({code or 'error'}); "
                            f"otomatis beralih ke model #{model_idx + 1}: '{candidates[model_idx]}'",
                            flush=True,
                        )
                    break

                raise

    summary = " | ".join(errors_by_model) if errors_by_model else str(last_exc)
    raise RuntimeError(
        f"Seluruh {len(candidates)} model Gemini gagal ({', '.join(candidates)}): {summary}"
    ) from last_exc


def _wants_no_text(prompt_text: Optional[str]) -> bool:
    p = (prompt_text or "").lower()
    patterns = (
        "tanpa teks",
        "jangan tiru teks",
        "gausah diisi teks",
        "gak usah diisi teks",
        "tidak usah teks",
        "ga usah teks",
        "tanpa tulisan",
        "no text",
        "without text",
        "kosongkan teks",
    )
    return any(pat in p for pat in patterns)


def _wants_pure_lyrics_mode(prompt_text: Optional[str]) -> bool:
    p = (prompt_text or "").lower()
    patterns = (
        "lirik saja",
        "hanya lirik",
        "tanpa foto",
        "tanpa gambar",
        "pure lyrics",
        "lyrics only",
        "kinetic typography",
        "tipografi saja",
        "tipografi murni",
        "teks saja",
        "no photo",
        "no photos",
        "zero photo",
        "without photo",
        "motion lyrics",
    )
    return any(pat in p for pat in patterns)


def is_zero_photo_mode(
    user_assets: list[dict[str, Any]],
    prompt_text: Optional[str] = None,
) -> bool:
    """Return True when photo_count == 0 OR user explicitly requests Pure-Lyrics / Kinetic Typography mode."""
    photo_count = sum(1 for a in user_assets if a.get("role") == "HERO_PHOTO")
    return photo_count == 0 or _wants_pure_lyrics_mode(prompt_text)


def _select_golden_example_for_style(
    observation: Optional[VisionObservation],
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    *,
    zero_photo: bool = False,
) -> list[tuple[str, dict[str, Any]]]:
    """Select the single most relevant Golden Example matching Pass 1 Vision Observation or user prompt."""
    chosen: Optional[str] = None

    if zero_photo:
        haystack = " ".join(
            [prompt_text or "", json.dumps(storyboard or {}, ensure_ascii=False)]
        ).lower()
        if any(k in haystack for k in ("code", "coding", "vscode", "vs code", "rust", "python", "terminal")):
            chosen = "lirik-vscode.golden.json"
        else:
            chosen = "lirik-video.golden.json"
    elif observation is not None:
        style_map = {
            "SCRAPBOOK_COLLAGE": "scrapbook-polaroid-motion.golden.json",
            "MINIMAL_TYPOGRAPHY": "scrapbook-polaroid-motion.golden.json",
            "MIXED_MOTION": "scrapbook-polaroid-motion.golden.json",
            "EDITORIAL_PHONE_VINYL": "negoro-angin.golden.json",
            "JJ_VELOCITY": "jedag-jedug.golden.json",
            "VSCODE_MACRO": "lirik-vscode.golden.json",
            "KINETIC_LYRICS_3D": "lirik-video.golden.json",
        }
        chosen = style_map.get(observation.primaryStyle)

    if chosen is None:
        haystack = " ".join(
            [prompt_text or "", json.dumps(storyboard or {}, ensure_ascii=False)]
        ).lower()
        if any(k in haystack for k in ("scrapbook", "polaroid", "collage", "estetik", "aesthetic", "sunlit", "kolase")):
            chosen = "scrapbook-polaroid-motion.golden.json"
        elif any(k in haystack for k in ("code", "coding", "vscode", "vs code", "rust", "python", "terminal")):
            chosen = "lirik-vscode.golden.json"
        elif any(k in haystack for k in ("jj", "jedag", "velocity", "bass drop", "timur")):
            chosen = "jedag-jedug.golden.json"
        elif any(k in haystack for k in ("glitch", "kinetic", "amv", "3d grid")):
            chosen = "lirik-video.golden.json"
        else:
            chosen = "negoro-angin.golden.json"

    path = EXAMPLES_DIR / chosen
    if path.is_file():
        return [(chosen, json.loads(path.read_text(encoding="utf-8")))]
    return []


def _compact_json_schema(node: Any) -> Any:
    """Remove verbose title/description docs from Pydantic JSON schema to keep Gemini fast while preserving every constraint."""
    if isinstance(node, list):
        return [_compact_json_schema(item) for item in node]
    if isinstance(node, dict):
        return {
            k: _compact_json_schema(v)
            for k, v in node.items()
            if k not in ("title", "description")
        }
    return node


def _strip_nulls(value: Any) -> Any:
    if isinstance(value, list):
        return [_strip_nulls(v) for v in value]
    if isinstance(value, dict):
        return {k: _strip_nulls(v) for k, v in value.items() if v is not None}
    return value


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        text = text[start : end + 1]
    return json.loads(text)


def _is_valid_media_url(url: str) -> bool:
    u = (url or "").strip()
    if not u:
        return False
    if u.startswith("/defaults/"):
        rel = u[len("/defaults/") :].lstrip("/")
        return (REPO_ROOT / "packages" / "remotion" / "public" / "defaults" / rel).is_file()
    if u.startswith("http://localhost:8000/storage/") or u.startswith("http://127.0.0.1:8000/storage/"):
        return True
    if u.startswith(settings.public_storage_base_url.rstrip("/")):
        return True
    return False


def _sanitize_hex_color(value: Optional[str], fallback: str) -> str:
    if value and re.match(r"^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$", value.strip()):
        return value.strip()
    return fallback


def _pre_normalize_raw_blueprint(raw_in: dict[str, Any]) -> dict[str, Any]:
    """Deterministically normalize fonts, transitions, shake presets, colorGrade, globalFx enums, and slot/scene IDs before strict Pydantic validation."""
    if not isinstance(raw_in, dict):
        return raw_in

    theme = raw_in.get("theme")
    if isinstance(theme, dict):
        theme["fontHeading"] = normalize_curated_font(
            theme.get("fontHeading"), "Playfair Display"
        )
        theme["fontBody"] = normalize_curated_font(
            theme.get("fontBody"), "DM Sans"
        )

    if "colorGrade" in raw_in:
        raw_in["colorGrade"] = normalize_color_grade(raw_in.get("colorGrade"))

    gfx = raw_in.get("globalFx")
    if isinstance(gfx, dict):
        if "lightLeak" in gfx and gfx["lightLeak"] not in ALL_LIGHT_LEAKS:
            gfx["lightLeak"] = "none"
        if "goboShadow" in gfx and gfx["goboShadow"] not in ALL_GOBO_SHADOWS:
            gfx["goboShadow"] = "none"
        if "particles" in gfx and gfx["particles"] not in ALL_PARTICLES:
            gfx["particles"] = "none"
        if "borderFrameStyle" in gfx and gfx["borderFrameStyle"] not in ALL_BORDER_FRAME_STYLES:
            gfx["borderFrameStyle"] = "none"
        if "stopMotionFps" in gfx and gfx["stopMotionFps"] not in ALL_STOP_MOTION_FPS:
            gfx["stopMotionFps"] = 60

    scenes = raw_in.get("scenes")
    if isinstance(scenes, list):
        for idx, sc in enumerate(scenes):
            if not isinstance(sc, dict):
                continue
            raw_id = str(sc.get("id") or f"scene_{idx + 1}")
            sc["id"] = re.sub(r"[^a-z0-9_]", "_", raw_id.lower()).strip("_") or f"scene_{idx + 1}"

            cam = sc.get("camera")
            if isinstance(cam, dict) and "shakePreset" in cam:
                cam["shakePreset"] = normalize_shake_preset(cam.get("shakePreset"), "none")

            tr = sc.get("transitionOut")
            if isinstance(tr, dict) and "type" in tr:
                tr["type"] = normalize_transition_type(tr.get("type"), "cross_fade")

            props = sc.get("props")
            if isinstance(props, dict) and isinstance(props.get("words"), list):
                for w in props["words"]:
                    if isinstance(w, dict):
                        if "animation" in w and w["animation"] not in ALL_TEXT_ANIMATIONS:
                            w["animation"] = "spring_pop"
                        if "textStyle" in w and w["textStyle"] not in ALL_TEXT_STYLES:
                            w["textStyle"] = "solid"

    return raw_in


def _convert_blocked_photo_scene_to_world_lyrics(
    scene: dict[str, Any],
    theme: dict[str, Any],
    palette_lock: dict[str, str],
    scene_idx: int,
) -> dict[str, Any]:
    """Deterministically replace any blocked photo-collage scene with a 3D WorldCamera FREEFORM_MOTION_CANVAS typography scene."""
    props = scene.get("props") or {}
    dur = max(30, int(scene.get("durationInFrames") or 180))
    raw_words = props.get("words") or []
    texts: list[tuple[str, int, int]] = []

    if isinstance(raw_words, list) and raw_words:
        for w in raw_words[:4]:
            if isinstance(w, dict) and str(w.get("text") or "").strip():
                t = str(w["text"]).strip()
                s_f = max(0, min(dur - 10, int(w.get("atFrame") or 0)))
                e_f = max(s_f + 18, min(dur, int(w.get("endFrame") or dur)))
                texts.append((t, s_f, e_f))

    if not texts:
        # Collect any text fields (stampText, bubbles, etc.) before falling back
        for key in ("stampText", "closingTapeText", "rightStampText"):
            val = str(props.get(key) or "").strip()
            if val:
                texts.append((val, 0, dur))
                break
        if not texts and isinstance(props.get("bubbles"), list):
            for b in props["bubbles"][:3]:
                if isinstance(b, dict) and str(b.get("text") or "").strip():
                    s_f = max(0, min(dur - 10, int(b.get("atFrame") or 0)))
                    e_f = max(s_f + 18, min(dur, int(b.get("endFrame") or dur)))
                    texts.append((str(b["text"]).strip(), s_f, e_f))
    if not texts:
        texts = [("RHYTHM IN MOTION", 0, dur)]

    bg_col = palette_lock["background"]
    accent_col = palette_lock["accent"]
    sec_col = palette_lock["secondaryAccent"]
    text_col = palette_lock["primaryText"]
    heading_font = theme.get("fontHeading") or "Syne"

    # Build 3D WorldCamera layers: background parallax orb + curved SVG + kinetic lyrics
    layers: list[dict[str, Any]] = [
        {
            "id": f"wc_bg_orb_{scene_idx}",
            "type": "gradient_orb",
            "zIndex": 1,
            "zPx": -420,
            "depthBlurPx": 18,
            "startFrame": 0,
            "endFrame": dur,
            "style": {
                "widthPct": 95,
                "heightPct": 55,
                "color": accent_col,
                "backgroundColor": sec_col,
            },
            "keyframes": [
                {"frame": 0, "xPct": 38, "yPct": 34, "scale": 1.0, "opacity": 0.45},
                {"frame": dur, "xPct": 64, "yPct": 58, "scale": 1.18, "opacity": 0.55, "easing": [0.16, 1, 0.3, 1]},
            ],
        },
        {
            "id": f"wc_curve_{scene_idx}",
            "type": "svg_path",
            "zIndex": 2,
            "zPx": -180,
            "depthBlurPx": 2,
            "startFrame": 0,
            "endFrame": dur,
            "content": "M 40 760 Q 420 260 960 440",
            "style": {
                "widthPct": 115,
                "heightPct": 100,
                "color": sec_col,
                "borderWidth": 5,
            },
            "keyframes": [
                {"frame": 0, "xPct": 50, "yPct": 50, "opacity": 0.5, "strokeProgress": 0.0},
                {"frame": min(dur, 48), "xPct": 50, "yPct": 50, "opacity": 0.65, "strokeProgress": 1.0, "easing": [0.16, 1, 0.3, 1]},
            ],
        },
    ]

    cam_kfs: list[dict[str, Any]] = [
        {"frame": 0, "x": 0, "y": 0, "z": 0, "zoom": 1.0, "rotateX": 0, "rotateY": 0, "rotateZ": 0}
    ]
    offsets = [(50, 50, 0, 0, 0), (112, 42, 670, -150, -4), (48, 88, -20, 720, 4), (110, 86, 650, 690, -3)]
    for t_idx, (txt, s_f, e_f) in enumerate(texts):
        x_pct, y_pct, cam_x, cam_y, rot_z = offsets[t_idx % len(offsets)]
        layers.append(
            {
                "id": f"wc_lyric_{scene_idx}_{t_idx + 1}",
                "type": "text",
                "zIndex": 10 + t_idx,
                "zPx": 0,
                "depthBlurPx": 0,
                "startFrame": s_f,
                "endFrame": max(s_f + 12, e_f),
                "content": txt,
                "style": {
                    "widthPct": 82,
                    "fontFamily": heading_font,
                    "fontSize": 88,
                    "fontWeight": 800,
                    "color": accent_col if t_idx % 2 == 1 else text_col,
                    "textAlign": "center",
                    "textAnimation": "char_spring_bounce",
                },
                "keyframes": [
                    {"frame": s_f, "xPct": x_pct, "yPct": y_pct, "scale": 1.0, "opacity": 1.0},
                    {"frame": max(s_f + 12, e_f), "xPct": x_pct, "yPct": y_pct, "scale": 1.04, "opacity": 1.0},
                ],
            }
        )
        if t_idx > 0:
            cam_kfs.append(
                {
                    "frame": s_f,
                    "x": cam_x,
                    "y": cam_y,
                    "z": 40 if t_idx % 2 == 1 else 0,
                    "zoom": 1.08 if t_idx % 2 == 1 else 1.0,
                    "rotateZ": rot_z,
                    "easing": [0.85, 0, 0.15, 1],
                }
            )

    return {
        "id": scene["id"],
        "module": "FREEFORM_MOTION_CANVAS",
        "startFrame": scene["startFrame"],
        "durationInFrames": dur,
        "backgroundTheme": "custom",
        "customBackground": bg_col,
        "camera": {
            "zoomFrom": 1.0,
            "zoomTo": 1.0,
            "shakePreset": "none",
            "easing": "linear",
        },
        "transitionOut": scene.get("transitionOut") or {"type": "cross_fade", "durationFrames": 12},
        "props": {
            "canvasBackground": {
                "type": "radial_gradient",
                "colors": [sec_col, bg_col],
                "angleDeg": 135,
            },
            "stopMotionFps": 60,
            "perspectivePx": 1200,
            "worldSpaceMode": True,
            "motionBlurIntensity": 1.0,
            "driftIntensity": 0.9,
            "cameraKeyframes": cam_kfs,
            "layers": layers,
        },
    }


def _enforce_vocal_onset_lock(
    raw: dict[str, Any],
    aligned_words: Optional[list[dict[str, Any]]],
) -> None:
    """Ensure lyrics in scenes do not appear during pure instrumental intro before the first vocal onset."""
    if not aligned_words:
        return
    valid_starts = [
        int(w["startFrame"])
        for w in aligned_words
        if isinstance(w, dict) and isinstance(w.get("startFrame"), (int, float))
    ]
    if not valid_starts:
        return
    first_vocal_frame = min(valid_starts)
    # Only enforce when there is a meaningful instrumental intro (>= 0.4s / 24 frames)
    if first_vocal_frame < 24:
        return

    aligned_token_set = {
        re.sub(r"[^a-z0-9]+", "", str(w.get("word") or "").lower())
        for w in aligned_words
        if isinstance(w, dict)
    }
    aligned_token_set.discard("")

    def _looks_like_lyric(text_val: str) -> bool:
        tokens = [
            re.sub(r"[^a-z0-9]+", "", tok.lower())
            for tok in (text_val or "").split()
        ]
        return any(tok and tok in aligned_token_set for tok in tokens)

    for scene in raw.get("scenes") or []:
        if not isinstance(scene, dict):
            continue
        sc_start = int(scene.get("startFrame") or 0)
        sc_dur = int(scene.get("durationInFrames") or 60)
        if sc_start >= first_vocal_frame:
            continue
        props = scene.get("props") or {}
        min_local_vocal = max(0, first_vocal_frame - sc_start)
        if min_local_vocal >= sc_dur - 8:
            continue

        if isinstance(props.get("words"), list):
            for w in props["words"]:
                if not isinstance(w, dict):
                    continue
                at_f = int(w.get("atFrame") or 0)
                if sc_start + at_f < first_vocal_frame - 6 and _looks_like_lyric(
                    str(w.get("text") or "")
                ):
                    shift = min_local_vocal - at_f
                    w["atFrame"] = min_local_vocal
                    if w.get("endFrame") is not None:
                        w["endFrame"] = max(
                            min_local_vocal + 12, int(w["endFrame"]) + shift
                        )

        if scene.get("module") == "SYNCED_LYRICS_VIEW" and isinstance(
            props.get("lines"), list
        ):
            for ln in props["lines"]:
                if not isinstance(ln, dict):
                    continue
                s_f = int(ln.get("startFrame") or 0)
                if sc_start + s_f < first_vocal_frame - 6:
                    shift = min_local_vocal - s_f
                    ln["startFrame"] = min_local_vocal
                    ln["endFrame"] = max(
                        min_local_vocal + 12, int(ln.get("endFrame") or (s_f + 30)) + shift
                    )

        if scene.get("module") == "FREEFORM_MOTION_CANVAS" and isinstance(
            props.get("layers"), list
        ):
            for layer in props["layers"]:
                if not isinstance(layer, dict) or layer.get("type") != "text":
                    continue
                l_start = int(layer.get("startFrame") or 0)
                if sc_start + l_start < first_vocal_frame - 6 and _looks_like_lyric(
                    str(layer.get("content") or "")
                ):
                    shift = min_local_vocal - l_start
                    layer["startFrame"] = min_local_vocal
                    layer["endFrame"] = max(
                        min_local_vocal + 12,
                        int(layer.get("endFrame") or sc_dur) + shift,
                    )
                    for kf in layer.get("keyframes") or []:
                        if isinstance(kf, dict) and isinstance(kf.get("frame"), (int, float)):
                            kf["frame"] = max(0, int(kf["frame"]) + shift)


def bind_user_assets_and_sanitize(
    blueprint_data: dict[str, Any],
    user_assets: list[dict[str, Any]],
    *,
    reference_audio_url: Optional[str] = None,
    no_text: bool = False,
    zero_photo: Optional[bool] = None,
    prompt_text: Optional[str] = None,
    aligned_words: Optional[list[dict[str, Any]]] = None,
    analysis: Optional[MediaAnalysisResult] = None,
    observation: Optional[VisionObservation] = None,
) -> MotionTemplateBlueprint:
    """Validate blueprint, enforce Zero-Photo guard & vocal onset lock, bind user assets & permanent audio, and sync ALL editable text slots."""
    raw_in = _pre_normalize_raw_blueprint(_strip_nulls(blueprint_data))
    effective_zero_photo = (
        is_zero_photo_mode(user_assets, prompt_text)
        if zero_photo is None
        else bool(zero_photo)
    )

    # Enforce exact canvas aspect ratio from ffprobe before strict validation
    if analysis is not None and isinstance(raw_in.get("meta"), dict):
        target_w, target_h, _ = analysis.target_dimensions
        raw_in["meta"]["width"] = target_w
        raw_in["meta"]["height"] = target_h
        raw_in["meta"]["fps"] = 60

    # Zero-Photo / Pure-Lyrics Hard Guard BEFORE strict validation so blocked modules are deterministically replaced
    if effective_zero_photo and isinstance(raw_in.get("scenes"), list):
        theme_dict = raw_in.get("theme") if isinstance(raw_in.get("theme"), dict) else {}
        art_dir = raw_in.get("artDirection") if isinstance(raw_in.get("artDirection"), dict) else {}
        plock_in = art_dir.get("paletteLock") if isinstance(art_dir.get("paletteLock"), dict) else {}
        palette_lock = {
            "background": _sanitize_hex_color(
                plock_in.get("background") or theme_dict.get("darkBackground"),
                "#0B0D14",
            ),
            "primaryText": _sanitize_hex_color(
                plock_in.get("primaryText") or theme_dict.get("primaryTextLight"),
                "#F8F9FA",
            ),
            "accent": _sanitize_hex_color(
                plock_in.get("accent") or theme_dict.get("accentColor"),
                "#E6FF2A",
            ),
            "secondaryAccent": _sanitize_hex_color(
                plock_in.get("secondaryAccent") or theme_dict.get("secondaryAccent"),
                "#38BDF8",
            ),
        }
        raw_in["artDirection"] = {
            "paletteLock": palette_lock,
            "mood": str(art_dir.get("mood") or "pure_lyrics_world_camera")[:120],
        }
        if isinstance(raw_in.get("theme"), dict):
            raw_in["theme"]["darkBackground"] = palette_lock["background"]
            raw_in["theme"]["primaryTextLight"] = palette_lock["primaryText"]
            raw_in["theme"]["accentColor"] = palette_lock["accent"]
            raw_in["theme"]["secondaryAccent"] = palette_lock["secondaryAccent"]

        sanitized_scenes: list[dict[str, Any]] = []
        for s_idx, sc in enumerate(raw_in["scenes"], start=1):
            if not isinstance(sc, dict):
                continue
            mod = str(sc.get("module") or "")
            if mod in PHOTO_BLOCKED_MODULES:
                print(
                    f"[ZERO-PHOTO GUARD] Blocked photo module '{mod}' in scene '{sc.get('id')}' -> converted to WorldCamera FREEFORM_MOTION_CANVAS",
                    flush=True,
                )
                sanitized_scenes.append(
                    _convert_blocked_photo_scene_to_world_lyrics(
                        sc, theme_dict, palette_lock, s_idx
                    )
                )
            else:
                if mod == "FREEFORM_MOTION_CANVAS" and isinstance(sc.get("props"), dict):
                    layers = sc["props"].get("layers") or []
                    non_img_layers = [
                        l for l in layers
                        if isinstance(l, dict) and l.get("type") != "image"
                    ]
                    if non_img_layers:
                        sc["props"]["layers"] = non_img_layers
                    else:
                        sc = _convert_blocked_photo_scene_to_world_lyrics(
                            sc, theme_dict, palette_lock, s_idx
                        )
                sanitized_scenes.append(sc)
        if sanitized_scenes:
            raw_in["scenes"] = sanitized_scenes

    bp = MotionTemplateBlueprint.model_validate(raw_in)
    raw = bp.model_dump(mode="json", exclude_none=True)

    # Lock vocal onset timestamps if alignedWords were extracted from local audio
    if not no_text and aligned_words:
        _enforce_vocal_onset_lock(raw, aligned_words)

    # 0. Handle explicit "tanpa teks" ONLY when explicitly requested by user
    if no_text:
        raw["editableSlots"]["texts"] = []
        for scene in raw["scenes"]:
            props = scene.get("props") or {}
            for text_key in (
                "overlayCaptionSlot",
                "secondaryCaptionSlot",
                "stickerLines",
                "headlineSlot",
                "songTitleSlot",
                "artistSlot",
                "centerTitleSlot",
                "centerSubtitleSlot",
                "textSlot",
                "wordSlotIds",
            ):
                props.pop(text_key, None)
            if "words" in props and scene.get("module") not in (
                "KINETIC_TYPO_SOLO",
                "SCRAPBOOK_COLLAGE_JOURNEY",
            ):
                props["words"] = []
            if "calloutWords" in props:
                props["calloutWords"] = []
    else:
        # Guarantee that ALL lyrics/texts across EVERY scene module are registered in editableSlots.texts
        # so Studio's "TEKS & LIRIK" tab is ALWAYS complete and live-editable!
        existing_texts = raw["editableSlots"].get("texts", [])
        existing_text_ids = {t["slotId"] for t in existing_texts}

        def ensure_text_slot(slot_id: str, label: str, default_val: str) -> str:
            clean_id = re.sub(r"[^a-z0-9_]", "_", slot_id.lower()).strip("_") or "text_slot"
            val = (default_val or "").strip()[:300]
            if not val:
                return clean_id
            if clean_id not in existing_text_ids:
                existing_text_ids.add(clean_id)
                existing_texts.append(
                    {
                        "slotId": clean_id,
                        "label": label[:80],
                        "defaultValue": val,
                    }
                )
            return clean_id

        text_counter = 1
        for s_idx, scene in enumerate(raw["scenes"], start=1):
            mod = scene.get("module")
            props = scene.get("props") or {}
            if mod in ("SCRAPBOOK_COLLAGE_JOURNEY", "SUNLIT_MINIMAL_TYPO"):
                words = props.get("words") or []
                if words:
                    slot_ids = list(props.get("wordSlotIds") or [])
                    new_slot_ids: list[str] = []
                    for w_idx, w in enumerate(words):
                        sid = (
                            w.get("textSlotId")
                            or (slot_ids[w_idx] if w_idx < len(slot_ids) and slot_ids[w_idx] else None)
                            or f"lyric_{text_counter}"
                        )
                        sid = ensure_text_slot(
                            sid, f"Lirik Scene {s_idx} #{w_idx + 1}", w.get("text", "")
                        )
                        w["textSlotId"] = sid
                        new_slot_ids.append(sid)
                        text_counter += 1
                    props["wordSlotIds"] = new_slot_ids
                elif mod == "SUNLIT_MINIMAL_TYPO" and props.get("textSlot"):
                    ensure_text_slot(
                        props["textSlot"],
                        f"Teks Scene {s_idx}",
                        (observation.onScreenTexts[-1].text if (observation and observation.onScreenTexts) else "Momen yang tersimpan"),
                    )
            elif mod == "POLAROID_TABLE_SHOWCASE":
                if props.get("centerTitleSlot") and props["centerTitleSlot"] not in existing_text_ids:
                    fallback_title = (
                        observation.onScreenTexts[0].text
                        if (observation and observation.onScreenTexts)
                        else raw["meta"]["title"]
                    )
                    ensure_text_slot(props["centerTitleSlot"], "Judul Bingkai Tengah", fallback_title)
                if props.get("centerSubtitleSlot") and props["centerSubtitleSlot"] not in existing_text_ids:
                    ensure_text_slot(props["centerSubtitleSlot"], "Subjudul Bingkai", "MEMORIES")
            elif mod == "SYNCED_LYRICS_VIEW":
                if props.get("songTitleSlot") and props["songTitleSlot"] not in existing_text_ids:
                    ensure_text_slot(props["songTitleSlot"], "Judul Lagu", raw["meta"]["title"])
                for l_idx, line in enumerate(props.get("lines") or [], start=1):
                    if isinstance(line, dict) and str(line.get("text") or "").strip():
                        sid = line.get("textSlotId") or f"lyric_{text_counter}"
                        sid = ensure_text_slot(
                            sid, f"Lirik Scene {s_idx} #{l_idx}", line["text"]
                        )
                        line["textSlotId"] = sid
                        text_counter += 1
            elif mod == "FREEFORM_MOTION_CANVAS":
                for l_idx, layer in enumerate(props.get("layers") or [], start=1):
                    if isinstance(layer, dict) and layer.get("type") in ("text", "stamp_badge"):
                        txt_val = str(layer.get("content") or "").strip()
                        existing_sid = layer.get("textSlotId")
                        if existing_sid:
                            if existing_sid not in existing_text_ids and txt_val:
                                ensure_text_slot(
                                    existing_sid,
                                    f"Lirik Scene {s_idx} #{l_idx}",
                                    txt_val,
                                )
                        elif txt_val:
                            sid = ensure_text_slot(
                                f"lyric_{text_counter}",
                                f"Lirik Scene {s_idx} #{l_idx}",
                                txt_val,
                            )
                            layer["textSlotId"] = sid
                            text_counter += 1
            elif isinstance(props.get("words"), list) and props["words"]:
                for w_idx, w in enumerate(props["words"], start=1):
                    if isinstance(w, dict) and str(w.get("text") or "").strip():
                        sid = w.get("textSlotId") or f"lyric_{text_counter}"
                        sid = ensure_text_slot(
                            sid, f"Lirik Scene {s_idx} #{w_idx}", w["text"]
                        )
                        w["textSlotId"] = sid
                        text_counter += 1

        # If Pass 1 observed texts and editableSlots.texts is still empty, register them cleanly
        if not existing_texts and observation and observation.onScreenTexts:
            for idx, ot in enumerate(observation.onScreenTexts[:12], start=1):
                ensure_text_slot(f"observed_text_{idx}", f"Lirik #{idx}", ot.text)

        raw["editableSlots"]["texts"] = existing_texts

    photos_assets = [a for a in user_assets if a.get("role") == "HERO_PHOTO"]
    audio_assets = [a for a in user_assets if a.get("role") == "AUDIO_TRACK"]
    role_assets = [
        a
        for a in user_assets
        if a.get("role") in ("DEVICE_FRAME", "STICKER", "LOGO", "BACKGROUND")
    ]

    # 1. Bind uploaded HERO_PHOTO assets into editableSlots.photos & distribute across photo scenes
    photo_slots = raw["editableSlots"].get("photos", [])
    photo_fallbacks = [
        VALID_DEFAULT_ASSETS["editorial_photo"],
        VALID_DEFAULT_ASSETS["photo_1"],
        VALID_DEFAULT_ASSETS["photo_2"],
        VALID_DEFAULT_ASSETS["photo_3"],
    ]
    aspect_hint = "square" if raw["meta"]["width"] == raw["meta"]["height"] else (
        "landscape" if raw["meta"]["width"] > raw["meta"]["height"] else "portrait"
    )
    for idx, slot in enumerate(photo_slots):
        if idx < len(photos_assets):
            slot["defaultUrl"] = photos_assets[idx]["public_url"]
            if photos_assets[idx].get("cutout_url"):
                slot["cutoutUrl"] = photos_assets[idx]["cutout_url"]
        elif not _is_valid_media_url(slot.get("defaultUrl", "")):
            slot["defaultUrl"] = photo_fallbacks[idx % len(photo_fallbacks)]

    if len(photos_assets) > len(photo_slots):
        existing_ids = {s["slotId"] for s in photo_slots}
        for idx in range(len(photo_slots), len(photos_assets)):
            slot_id = f"photo_{idx + 1}"
            while slot_id in existing_ids:
                slot_id += "_u"
            existing_ids.add(slot_id)
            new_slot: dict[str, Any] = {
                "slotId": slot_id,
                "label": photos_assets[idx].get("original_name") or f"Foto {idx + 1}",
                "defaultUrl": photos_assets[idx]["public_url"],
                "aspectHint": aspect_hint,
            }
            if photos_assets[idx].get("cutout_url"):
                new_slot["cutoutUrl"] = photos_assets[idx]["cutout_url"]
            photo_slots.append(new_slot)
    raw["editableSlots"]["photos"] = photo_slots

    # Ensure every photoSlot referenced by scenes exists in editableSlots.photos, and distribute uploaded user photos
    valid_photo_ids = [s["slotId"] for s in photo_slots]
    if valid_photo_ids:
        for scene in raw["scenes"]:
            props = scene.get("props") or {}
            mod = scene.get("module")
            if mod == "POLAROID_TABLE_SHOWCASE":
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                # Use all uploaded user photos (up to 6) if available
                if len(photos_assets) > len(cur):
                    cur = valid_photo_ids[:6]
                props["photoSlots"] = cur or valid_photo_ids[:4]
                if props.get("centerPhotoSlot") and props["centerPhotoSlot"] not in valid_photo_ids:
                    props["centerPhotoSlot"] = valid_photo_ids[0]
            elif mod == "SCRAPBOOK_COLLAGE_JOURNEY":
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                if not cur and photos_assets:
                    cur = valid_photo_ids[: min(3, len(valid_photo_ids))]
                props["photoSlots"] = cur
            elif mod == "PHOTO_VELOCITY_CUT":
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                props["photoSlots"] = cur or [valid_photo_ids[0]]
            elif mod in (
                "JJ_MULTICAM_VELOCITY",
                "FILM_STRIP_ROLL",
                "NEWSPAPER_MAGAZINE_COLLAGE",
                "VHS_RETRO_CAMCORDER",
            ):
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                if len(photos_assets) > len(cur):
                    cur = valid_photo_ids[:6]
                props["photoSlots"] = cur or [valid_photo_ids[0]]
            elif mod == "SPLIT_SCREEN_BENTO_BEAT":
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                while len(cur) < 2:
                    cur.append(valid_photo_ids[len(cur) % len(valid_photo_ids)])
                props["photoSlots"] = cur[:4]
            elif mod == "THREE_D_CARD_CAROUSEL":
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                while len(cur) < 2:
                    cur.append(valid_photo_ids[len(cur) % len(valid_photo_ids)])
                props["photoSlots"] = cur[:6]
            elif mod == "MANGA_HALFTONE_PANEL":
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                props["photoSlots"] = (cur or valid_photo_ids)[:3]
            elif mod == "CELEBRATION_GREETING_STAGE":
                cur = [p for p in (props.get("photoSlots") or []) if p in valid_photo_ids]
                props["photoSlots"] = (cur or valid_photo_ids)[:4]
            elif mod in (
                "PHONE_MOCKUP_STAGE",
                "GLASS_ALBUM_SHOWCASE",
                "NOTEBOOK_STAMP_COLLAGE",
                "POPART_SPEECH_STARBURST",
                "AIRMAIL_AIRPLANE_REVEAL",
                "DUOTONE_VINYL_CUTOUT",
            ):
                if props.get("photoSlot") not in valid_photo_ids:
                    props["photoSlot"] = valid_photo_ids[0]
            elif mod == "PUZZLE_DUO_STAGE":
                if props.get("photoSlotA") not in valid_photo_ids:
                    props["photoSlotA"] = valid_photo_ids[0]
                if props.get("photoSlotB") not in valid_photo_ids:
                    props["photoSlotB"] = valid_photo_ids[min(1, len(valid_photo_ids) - 1)]
            elif mod == "POSTAGE_STAMP_LETTER_FINALE":
                if props.get("mainPhotoSlot") not in valid_photo_ids:
                    props["mainPhotoSlot"] = valid_photo_ids[0]
                cur_pol = [p for p in (props.get("polaroidPhotoSlots") or []) if p in valid_photo_ids]
                if len(photos_assets) > len(cur_pol):
                    cur_pol = valid_photo_ids[:6]
                props["polaroidPhotoSlots"] = cur_pol or valid_photo_ids[:4]
            elif mod in ("IOS_CHAT_NOTIFICATION", "NOTES_STORY_TYPING"):
                key_name = "bgPhotoSlot" if mod == "IOS_CHAT_NOTIFICATION" else "photoSlot"
                if props.get(key_name) and props[key_name] not in valid_photo_ids:
                    props[key_name] = valid_photo_ids[0]
            elif mod == "AUDIO_SPECTRUM_STAGE":
                if props.get("centerPhotoSlot") and props["centerPhotoSlot"] not in valid_photo_ids:
                    props["centerPhotoSlot"] = valid_photo_ids[0]
            elif mod in ("SYNCED_LYRICS_VIEW", "MUSIC_PLAYER_OUTRO", "SPOTIFY_WRAPPED_CARD"):
                if props.get("coverPhotoSlot") not in valid_photo_ids:
                    props["coverPhotoSlot"] = valid_photo_ids[0]
            elif mod == "FREEFORM_MOTION_CANVAS":
                for l_idx, layer in enumerate(props.get("layers") or []):
                    if isinstance(layer, dict) and layer.get("type") == "image":
                        psid = layer.get("photoSlotId")
                        if psid and psid not in valid_photo_ids:
                            layer["photoSlotId"] = valid_photo_ids[l_idx % len(valid_photo_ids)]
            elif mod == "VINYL_TURNTABLE":
                if props.get("sleevePhotoSlot") not in valid_photo_ids:
                    props["sleevePhotoSlot"] = valid_photo_ids[0]
                if props.get("centerLabelPhotoSlot") not in valid_photo_ids:
                    props["centerLabelPhotoSlot"] = valid_photo_ids[0]

    # 2. Bind uploaded DEVICE_FRAME / STICKER / LOGO / BACKGROUND assets
    asset_slots = raw["editableSlots"].get("assets", [])
    used_asset_ids: set[str] = set()
    for slot in asset_slots:
        matched = next(
            (
                a
                for a in role_assets
                if a.get("role") == slot.get("role") and str(a.get("id")) not in used_asset_ids
            ),
            None,
        )
        if matched:
            slot["defaultUrl"] = matched["public_url"]
            used_asset_ids.add(str(matched["id"]))
        elif slot.get("defaultUrl") and not _is_valid_media_url(slot["defaultUrl"]):
            slot["defaultUrl"] = VALID_DEFAULT_ASSETS["logo"]

    existing_asset_slot_ids = {s["slotId"] for s in asset_slots}
    for idx, a in enumerate(role_assets):
        if str(a.get("id")) in used_asset_ids:
            continue
        role_slug = str(a.get("role", "sticker")).lower()
        slot_id = f"user_{role_slug}_{idx + 1}"
        while slot_id in existing_asset_slot_ids:
            slot_id += "_x"
        existing_asset_slot_ids.add(slot_id)
        asset_slots.append(
            {
                "slotId": slot_id,
                "role": a["role"],
                "label": a.get("original_name") or f"Aset {a['role']}",
                "defaultUrl": a["public_url"],
            }
        )
    raw["editableSlots"]["assets"] = asset_slots

    # 3. Audio binding priority: User uploaded AUDIO_TRACK > Permanent Extracted Reference Audio > Valid default
    audio_slot = raw["editableSlots"].get("audio")
    if audio_assets:
        raw["editableSlots"]["audio"] = {
            "slotId": (audio_slot or {}).get("slotId") or "bg_audio",
            "label": (audio_slot or {}).get("label")
            or audio_assets[0].get("original_name")
            or "Audio Utama",
            "defaultUrl": audio_assets[0]["public_url"],
            "startFromSec": (audio_slot or {}).get("startFromSec", 0),
            "volume": (audio_slot or {}).get("volume", 1),
        }
    elif reference_audio_url:
        raw["editableSlots"]["audio"] = {
            "slotId": (audio_slot or {}).get("slotId") or "bg_audio",
            "label": (audio_slot or {}).get("label") or "Audio Referensi Video",
            "defaultUrl": reference_audio_url,
            "startFromSec": 0,
            "volume": 1,
        }
    elif audio_slot and not _is_valid_media_url(audio_slot.get("defaultUrl", "")):
        has_code = any(s.get("module") == "CODE_EDITOR_WINDOW" for s in raw["scenes"])
        has_jj = any(s.get("module") == "PHOTO_VELOCITY_CUT" for s in raw["scenes"])
        audio_slot["defaultUrl"] = (
            VALID_DEFAULT_ASSETS["audio_vscode"]
            if has_code
            else VALID_DEFAULT_ASSETS["audio_jj"]
            if has_jj
            else VALID_DEFAULT_ASSETS["audio_editorial"]
        )

    # 4. Sync exact BPM & beatFrames from audio_analyzer
    if analysis is not None:
        raw["meta"]["bpm"] = round(analysis.bpm, 1)
        if observation is not None and observation.primaryStyle == "JJ_VELOCITY" and analysis.drop_beat_frames:
            raw["meta"]["beatFrames"] = analysis.drop_beat_frames
        elif analysis.beat_frames:
            raw["meta"]["beatFrames"] = analysis.beat_frames

    # 5. Ensure contiguous timeline & exact durationInFrames coverage
    max_end = max(
        (s["startFrame"] + s["durationInFrames"] for s in raw["scenes"]),
        default=raw["meta"]["durationInFrames"],
    )
    if max_end > raw["meta"]["durationInFrames"]:
        raw["meta"]["durationInFrames"] = min(7200, max_end)

    return MotionTemplateBlueprint.model_validate(raw)


# =============================================================================
# Public Service Functions: Storyboard & 2-Pass Vision Blueprint Generation
# =============================================================================


def _generate_storyboard_sync(
    *,
    mode: str,
    prompt_text: Optional[str],
    tiktok_url: Optional[str],
    user_assets: list[dict[str, Any]],
) -> StoryboardDraft:
    from google.genai import types

    client = _create_genai_client()
    assets_desc = (
        json.dumps(
            [
                {
                    "role": a.get("role"),
                    "name": a.get("original_name"),
                    "file_type": a.get("file_type"),
                }
                for a in user_assets
            ],
            ensure_ascii=False,
        )
        if user_assets
        else "[]"
    )

    no_text_note = (
        '\nPENTING: User meminta TANPA TEKS — biarkan field `text_or_lyrics` kosong ("") pada semua scene!'
        if _wants_no_text(prompt_text)
        else ""
    )

    user_prompt = f"""
Kamu adalah Creative Director untuk OneRemo Motion Studio (Remotion 60fps).
Buat draf Storyboard ringkas per scene yang paling cocok dengan gaya permintaan user (scrapbook/polaroid, editorial/phone/vinyl, sunlit poetic, 3D kinetic, VS Code, atau JJ velocity — JANGAN memaksa JJ kecuali memang diminta!) dalam Bahasa Indonesia.

Mode: {mode}
Prompt User: {prompt_text or "(ikuti gaya video referensi)"}
Link/Referensi Video: {tiktok_url or "(tidak ada)"}
Aset yang diupload user: {assets_desc}
{no_text_note}

{SCENE_CATALOG_SUMMARY}

Kembalikan JSON sesuai schema StoryboardDraft.
""".strip()

    response, model_used = _call_gemini_transparent(
        client,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=StoryboardDraft,
            temperature=0.65,
        ),
    )
    print(f"[gemini-ai] Storyboard generated via model='{model_used}'", flush=True)
    parsed_dict = _extract_json_object(response.text or "{}")
    return StoryboardDraft.model_validate(parsed_dict)


async def generate_storyboard_draft(
    *,
    mode: str,
    prompt_text: Optional[str],
    tiktok_url: Optional[str],
    user_assets: list[dict[str, Any]],
) -> StoryboardDraft:
    return await asyncio.to_thread(
        _generate_storyboard_sync,
        mode=mode,
        prompt_text=prompt_text,
        tiktok_url=tiktok_url,
        user_assets=user_assets,
    )


def _run_vision_pass_1(
    client: Any,
    uploaded_file: Any,
    analysis: Optional[MediaAnalysisResult],
    *,
    aligned_words: Optional[list[dict[str, Any]]] = None,
    zero_photo: bool = False,
) -> tuple[VisionObservation, str]:
    """PASS 1: Pure Visual & Audio Observation directly from the compressed reference video (with audio intact)."""
    from google.genai import types

    target_w, target_h, aspect = (
        analysis.target_dimensions if analysis is not None else (1080, 1920, "9:16")
    )
    dur_sec = analysis.duration_sec if analysis is not None else 15.0
    deconstruction_skill = get_pass1_deconstruction_skill_block()

    aligned_words_block = ""
    if aligned_words:
        first_v = aligned_words[0]
        aligned_words_block = f"""
DATA TIMESTAMP LIRIK PER KATA DARI AUDIO LOKAL (`faster-whisper`, 60fps — SUMBER KEBENARAN TIMING!):
- Vokal pertama mulai bernyanyi pada `startSec={first_v.get('startSec')}s` (`startFrame={first_v.get('startFrame')}`).
- Daftar `alignedWords`: {json.dumps(aligned_words[:180], ensure_ascii=False)}
- **ATURAN KERAS TIMING LIRIK:** Gunakan observasi visual video referensi untuk memperbaiki ejaan lirik, tetapi WAJIB mengunci `startSec`/`endSec` pada `onScreenTexts[]` sesuai `alignedWords` di atas (JANGAN memunculkan lirik di detik intro sebelum vokal mulai bernyanyi!).
"""

    zero_photo_pass1_block = ""
    if zero_photo:
        blocked_str = ", ".join(sorted(PHOTO_BLOCKED_MODULES))
        allowed_str = ", ".join(PURE_TYPOGRAPHY_MODULES)
        zero_photo_pass1_block = f"""
MODE ZERO-PHOTO / PURE-LYRICS AKTIF (`photo_count == 0`):
- **DILARANG KERAS** menyarankan modul berbasis foto pada `suggestedModule`: {blocked_str}.
- PRIORITASKAN `FREEFORM_MOTION_CANVAS` (dengan `worldSpaceMode: true` / 3D WorldCamera) dan modul pure-typography: {allowed_str}.
- Set `needsFreeformCanvas: true` agar Pass 2 membangun panggung 3D WorldCamera tipografi kinetik yang memukau.
"""

    pass1_prompt = f"""
TONTON video referensi ini dari detik 0.0 sampai akhir ({dur_sec:.2f} detik) dan DENGARKAN audio/liriknya dengan teliti!
JANGAN menebak-nebak dan JANGAN memaksa video masuk ke satu kotak genre sempit — laporkan HANYA apa yang BENAR-BENAR kamu lihat di layar dan dengar di audio.

{deconstruction_skill}
{aligned_words_block}
{zero_photo_pass1_block}

Tugasmu (PASS 1 — Dekonstruksi Forensik Bebas-Genre: Motion Grammar, Pacing, Density, Cutout, Stop-Motion, Freeform Opportunities, Required Skills & Lirik Verbatim):
1. Tentukan `primaryStyle` yang paling dekat (hanya sebagai petunjuk kasar, BUKAN kotak kaku), lalu wajib isi parameter dekonstruksi objektif:
   - `motionGrammar`: deskripsi konkret kurva gerak & fisika yang benar-benar terlihat (misal `"snappy zoom-in with slow drift"`, `"15fps collage stop-motion with slamming stamps"`, `"continuous 3D camera glide"`).
   - `pacingProfile`: `"slow_poetic" | "building_contrast" | "rhythmic_editorial" | "high_energy_cuts" | "mixed_dynamic"`.
   - `visualDensity`: `"minimal" | "balanced" | "rich_collage" | "kinetic_dense"`.
   - `freeformOpportunities[]`: babak mana saja yang sebaiknya dibangun kustom menggunakan `FREEFORM_MOTION_CANVAS` agar jauh lebih akurat & orisinal daripada memaksa modul preset.
   - `requiredSkills[]`: pilih **4 sampai 6 ID skill** paling relevan dari daftar 11 Dynamic Skills Tier 2–4 di atas (JANGAN masukkan `01/02/03/15`).
2. Deteksi eksplisit sinyal Mixed-Media / Paper-Craft:
   - `usesSubjectCutouts`: `true` jika subjek manusia/objek di video dipotong tanpa latar (stiker cutout / white outline / duotone shadow echo).
   - `hasStopMotionFeel`: `true` jika gerak/boil animasi terasa patah-patah estetik ala stop-motion kertas (~12–15fps).
   - `detectedGraphicElements`: daftar elemen grafis yang benar-benar terlihat (misal `["rubber_stamp", "comic_bubble", "puzzle", "paper_airplane", "postage_stamp", "sunburst", "notebook_paper", "pencil_scribble", "ransom_tape", "vinyl_cutout", "pop_flowers", "megaphone", "airmail_letter"]`).
3. Catat `colorPalette` (hex #RRGGBB), `visualElements[]`, `observedFontStyle`, serta sarankan `recommendedFontHeading` & `recommendedFontBody` (dari {len(ALL_CURATED_FONTS)} Curated Fonts) dan `recommendedColorGrade`.
4. Pecah video menjadi `scenesObserved[]` yang akurat dari detik 0 sampai {dur_sec:.2f}s (`startSec`, `endSec`, `visualDescription`, `cameraMotion`, `backgroundTexture`, `photoCountInScene`, dan `suggestedModule` dari seluruh {len(ALL_SCENE_MODULES)} modul termasuk 6 modul Pack C & `FREEFORM_MOTION_CANVAS`).
   - JANGAN menyarankan `PHOTO_VELOCITY_CUT` atau `JJ_MULTICAM_VELOCITY` kecuali babaknya benar-benar Jedag-Jedug / velocity beat drop!
5. Transkripsikan VERBATIM LENGKAP semua `onScreenTexts[]` yang tampil di layar ATAU dinyanyikan dalam lirik beserta estimasi `startSec`, `endSec`, dan `styleHint`.
6. Set `needsFreeformCanvas: true` jika ada babak dengan komposisi/gerak unik, dan daftarkan di `novelVisualTechniques[]` & `freeformOpportunities[]`.

{SCENE_CATALOG_SUMMARY}

Kembalikan HANYA 1 objek JSON valid dengan struktur persis berikut (tanpa markdown fence):
{{
  "primaryStyle": "PAPER_CRAFT_POPART | SCRAPBOOK_COLLAGE | CHAT_UI_STORY | ANALOG_FILM_VHS | EDITORIAL_PRINT_NOTES | CELEBRATION_GREETING | EDITORIAL_PHONE_VINYL | MUSIC_WRAPPED_SPECTRUM | JJ_VELOCITY | MANGA_COMIC | VSCODE_MACRO | KINETIC_LYRICS_3D | MINIMAL_TYPOGRAPHY | MIXED_MOTION",
  "motionGrammar": "deskripsi kurva gerak & fisika nyata di video",
  "pacingProfile": "slow_poetic | building_contrast | rhythmic_editorial | high_energy_cuts | mixed_dynamic",
  "visualDensity": "minimal | balanced | rich_collage | kinetic_dense",
  "freeformOpportunities": ["0.0s-3.5s: alasan & tata letak kustom untuk FREEFORM_MOTION_CANVAS"],
  "requiredSkills": ["04-camera-cinematography", "06-motivated-transitions", "09-kinetic-typography-craft", "13-freeform-canvas-mastery"],
  "colorPalette": {{ "background": "#RRGGBB", "primaryText": "#RRGGBB", "accent": "#RRGGBB", "secondaryAccent": "#RRGGBB" }},
  "visualElements": ["element_1", "element_2"],
  "usesSubjectCutouts": false,
  "hasStopMotionFeel": false,
  "detectedGraphicElements": ["rubber_stamp", "sunburst"],
  "observedFontStyle": "retro bubble / comic stamp / serif editorial / bold display / handwritten / monospace hud",
  "recommendedFontHeading": "Nama Font dari 58 Curated Fonts",
  "recommendedFontBody": "Nama Font dari 58 Curated Fonts",
  "recommendedColorGrade": "warm_kodak | cool_cinema | bw_editorial | pastel_dream | cyber_neon | muted_film | sunset_golden | moody_teal | none",
  "needsFreeformCanvas": false,
  "novelVisualTechniques": ["teknik visual unik jika ada"],
  "scenesObserved": [
    {{
      "startSec": 0.0,
      "endSec": 5.5,
      "visualDescription": "deskripsi singkat visual babak ini",
      "cameraMotion": "smooth glide / stop-motion pop / slow zoom-out / beat velocity",
      "backgroundTexture": "notebook lined / comic sunburst / blueprint grid / warm paper / dark 3d grid",
      "photoCountInScene": 1,
      "suggestedModule": "NOTEBOOK_STAMP_COLLAGE"
    }}
  ],
  "onScreenTexts": [
    {{ "text": "kata atau lirik persis", "startSec": 0.5, "endSec": 2.0, "styleHint": "pill_tag | serif_center | kinetic_bold | code_line | caption_bar | lyric_line" }}
  ],
  "moodSummary": "ringkasan 1-2 kalimat gaya, tempo, dan mood video referensi"
}}
""".strip()

    response, pass1_model = _call_gemini_transparent(
        client,
        contents=[uploaded_file, pass1_prompt],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2,
            thinking_config=types.ThinkingConfig(thinking_budget=1536),
        ),
    )

    obs_dict = _extract_json_object(response.text or "{}")
    observation = VisionObservation.model_validate(obs_dict)

    texts_preview = [t.text for t in observation.onScreenTexts[:6]]
    print(
        f"[VISION PASS 1] style={observation.primaryStyle}, pacing={observation.pacingProfile}, "
        f"density={observation.visualDensity}, resolution={target_w}x{target_h} ({aspect}), "
        f"scenes_count={len(observation.scenesObserved)}, texts_count={len(observation.onScreenTexts)}, "
        f"cutouts={observation.usesSubjectCutouts}, stopMotion={observation.hasStopMotionFeel}, "
        f"requiredSkills={observation.requiredSkills}, freeformOpps={len(observation.freeformOpportunities)}, "
        f"texts_preview={texts_preview} | model={pass1_model}",
        flush=True,
    )
    return observation, pass1_model


def _build_recipe_recall_query(
    observation: Optional[VisionObservation],
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
) -> tuple[str, Optional[str]]:
    parts: list[str] = []
    primary_style: Optional[str] = None
    if observation is not None:
        primary_style = observation.primaryStyle
        parts.append(f"Primary Style: {observation.primaryStyle}")
        if observation.moodSummary:
            parts.append(f"Mood: {observation.moodSummary}")
        if observation.visualElements:
            parts.append(f"Elements: {', '.join(observation.visualElements[:10])}")
        if observation.novelVisualTechniques:
            parts.append(
                f"Novel Techniques: {', '.join(observation.novelVisualTechniques[:8])}"
            )
        scene_summaries = [
            f"{s.suggestedModule} ({s.visualDescription[:100]})"
            for s in observation.scenesObserved[:6]
        ]
        if scene_summaries:
            parts.append(f"Visual Breakdown: {' | '.join(scene_summaries)}")
    if prompt_text and prompt_text.strip():
        parts.append(f"User Prompt: {prompt_text.strip()[:500]}")
    if storyboard:
        sb_summary = storyboard.get("style_summary")
        if sb_summary:
            parts.append(f"Storyboard: {sb_summary}")
    query_text = "\n".join(parts) or "motion graphics 60fps video template"
    return query_text, primary_style


def _prepare_and_run_pass1_sync(
    *,
    video_path: Optional[Path],
    analysis: Optional[MediaAnalysisResult],
    aligned_words: Optional[list[dict[str, Any]]] = None,
    zero_photo: bool = False,
) -> tuple[Any, Any, Optional[Path], Optional[VisionObservation], str, list[str]]:
    """Sync helper: upload compressed video proxy (if any) and execute Vision Pass 1."""
    client = _create_genai_client()
    uploaded_file = None
    compressed_proxy_path: Optional[Path] = None
    observation: Optional[VisionObservation] = None
    model_used = settings.gemini_model
    pass2_model_chain = list(settings.gemini_model_chain)

    if video_path is not None and video_path.is_file():
        try:
            compressed_proxy_path = compress_video_for_gemini(video_path)
            t_up = time.perf_counter()
            print(
                f"[gemini-ai] Uploading compressed proxy (with audio) to Gemini Files API: "
                f"{compressed_proxy_path.name} ({compressed_proxy_path.stat().st_size / (1024 * 1024):.2f} MB)...",
                flush=True,
            )
            uploaded_file = client.files.upload(file=str(compressed_proxy_path))
            for _ in range(60):
                state = getattr(uploaded_file.state, "name", str(uploaded_file.state))
                if state == "ACTIVE":
                    break
                if state == "FAILED":
                    raise RuntimeError(
                        "Gemini Files API gagal memproses video referensi (state=FAILED)."
                    )
                time.sleep(1.5)
                uploaded_file = client.files.get(name=uploaded_file.name)
            else:
                raise RuntimeError(
                    "Timeout menunggu file video di Gemini Files API menjadi ACTIVE."
                )

            print(
                f"[gemini-ai] Gemini Files API ACTIVE in {time.perf_counter() - t_up:.2f}s (name={uploaded_file.name})",
                flush=True,
            )

            observation, pass1_model = _run_vision_pass_1(
                client,
                uploaded_file,
                analysis,
                aligned_words=aligned_words,
                zero_photo=zero_photo,
            )
            model_used = pass1_model
            pass2_model_chain = [pass1_model] + [
                m for m in settings.gemini_model_chain if m != pass1_model
            ]
        except Exception:
            if uploaded_file is not None:
                try:
                    client.files.delete(name=uploaded_file.name)
                except Exception:
                    pass
            if compressed_proxy_path is not None and compressed_proxy_path.exists():
                try:
                    compressed_proxy_path.unlink(missing_ok=True)
                except OSError:
                    pass
            raise

    return (
        client,
        uploaded_file,
        compressed_proxy_path,
        observation,
        model_used,
        pass2_model_chain,
    )


def _run_pass2_and_cleanup_sync(
    *,
    client: Any,
    uploaded_file: Any,
    compressed_proxy_path: Optional[Path],
    observation: Optional[VisionObservation],
    pass2_model_chain: list[str],
    recalled_recipes: list[Any],
    mode: str,
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
    user_assets: list[dict[str, Any]],
    reference_audio_url: Optional[str],
    aligned_words: Optional[list[dict[str, Any]]],
    zero_photo: bool,
    t_total: float,
) -> tuple[MotionTemplateBlueprint, str, str, str, list[str], bool, list[str]]:
    """PASS 2 Synthesis with recalled pgvector recipes (ADAPT & EVOLVE) + FREEFORM_MOTION_CANVAS support + cleanup."""
    from google.genai import types

    assets_payload = [
        {
            "id": str(a.get("id")),
            "role": a.get("role"),
            "original_name": a.get("original_name"),
            "public_url": a.get("public_url"),
            "cutout_url": a.get("cutout_url"),
            "width": a.get("width"),
            "height": a.get("height"),
        }
        for a in user_assets
    ]

    analysis_block = (
        json.dumps(analysis.to_prompt_dict(), ensure_ascii=False)
        if analysis is not None
        else "null (mode prompt tanpa video referensi)"
    )
    storyboard_block = (
        json.dumps(storyboard, ensure_ascii=False)
        if storyboard is not None
        else "null"
    )
    no_text_requested = _wants_no_text(prompt_text)
    recalled_ids = [str(r.id) for r in recalled_recipes]

    try:
        # PASS 2 — Precision Blueprint Synthesis
        target_w, target_h, aspect = (
            analysis.target_dimensions if analysis is not None else (1080, 1920, "9:16")
        )
        total_frames = analysis.duration_in_frames if analysis is not None else 720

        examples = _select_golden_example_for_style(
            observation, prompt_text, storyboard, zero_photo=zero_photo
        )
        examples_block = "\n\n".join(
            f"--- GOLDEN EXAMPLE ({fname}) ---\n{json.dumps(data, ensure_ascii=False)}"
            for fname, data in examples
        )
        schema_json = json.dumps(
            _compact_json_schema(MotionTemplateBlueprint.model_json_schema()),
            ensure_ascii=False,
            separators=(",", ":"),
        )

        observation_block = (
            json.dumps(observation.model_dump(mode="json"), ensure_ascii=False)
            if observation is not None
            else "null (mode prompt murni tanpa video referensi)"
        )

        # Build Recalled Recipes block (ADAPT & EVOLVE — never blind copy-paste)
        if recalled_recipes:
            recipe_chunks: list[str] = []
            for idx, r in enumerate(recalled_recipes, start=1):
                compact_payload = json.dumps(
                    r.recipe_payload_json, ensure_ascii=False, separators=(",", ":")
                )[:6500]
                recipe_chunks.append(
                    f"--- RECALLED RECIPE #{idx}: {r.title} "
                    f"(style={r.primary_style}, type={r.recipe_type}, quality={r.quality_score:.1f}, sim={r.cosine_similarity:.3f}) ---\n"
                    f"Description: {r.visual_description}\n"
                    f"Tags: {', '.join(r.tags)}\n"
                    f"Sanitized Reference Payload:\n{compact_payload}"
                )
            recalled_block = (
                "TOP RECALLED RECIPES DARI PGVECTOR MOTION KNOWLEDGE BASE (ADAPT & EVOLVE!):\n"
                "JANGAN copy-paste mentah! Pelajari arsitektur scene, kurva keyframe/bezier, pasangan font, "
                "transisi, dan efek terbaik dari resep di bawah, lalu ADAPTASI & EVOLUSIKAN (sesuaikan timing, "
                "lirik, jumlah foto, warna, dan kurva) agar 100% pas dengan video referensi & prompt baru:\n\n"
                + "\n\n".join(recipe_chunks)
            )
        else:
            recalled_block = "(Belum ada resep terverifikasi yang dipanggil dari memori.)"

        # Compose Orthogonal Motion Craft Skills (Tier 1 Core [3] + Dynamic Tier 2-4 [4..6] + Anti-Copy Guard)
        composed_skills = compose_pass2_skills_block(
            observation=observation,
            prompt_text=prompt_text,
            storyboard=storyboard,
            analysis=analysis,
            has_recalled_recipes=bool(recalled_recipes),
            min_dynamic_skills=3,
            max_dynamic_skills=3,
            max_total_chars=18_000,
            log=True,
        )

        needs_freeform = bool(
            observation is not None
            and (
                observation.needsFreeformCanvas
                or len(observation.novelVisualTechniques) > 0
                or len(observation.freeformOpportunities) > 0
            )
        )
        freeform_targets = (
            observation.freeformOpportunities or observation.novelVisualTechniques
            if observation is not None
            else []
        )
        freeform_directive = (
            f"""
INSTRUKSI FREEFORM_MOTION_CANVAS (PRIORITAS — PASS 1 MENDETEKSI PELUANG KUSTOM: {freeform_targets}):
- Gunakan modul `FREEFORM_MOTION_CANVAS` pada babak-babak tersebut dan gabungkan secara fleksibel bersama modul preset terbaik!
- Rancang `cameraKeyframes` 3D (`perspectivePx: 1150`), pilih `canvasBackground.type` (gradient atau procedural `notebook_lined`/`blueprint_grid`/`comic_sunburst`/`halftone_radial`), dan susun 6–12 `layers[]` (`image` dengan `useMotionTile: true` atau `useCutout: true, stickerOutline: true, duotoneEchoColor`, `text` dengan collage `textStyle`, `starburst`, `stamp_badge`, `glass_card`, `svg_path` dengan `strokeProgress`, `gradient_orb`) memakai custom cubic-bezier `easing: [0.16, 1, 0.3, 1]` & `beatReaction`.
- WAJIB ikatkan setiap foto/teks/aset di `layers[]` melalui `photoSlotId` / `textSlotId` / `assetSlotId` ke `editableSlots` agar otomatis bisa diedit user di Studio!
"""
            if needs_freeform
            else """
KEBEBASAN HIBRIDA (PRESET MODULES + FREEFORM_MOTION_CANVAS):
- Kamu BEBAS menggabungkan Scene Modules preset (32 modul) dengan `FREEFORM_MOTION_CANVAS` di dalam satu Blueprint JSON yang sama!
- Kapan pun modul preset terasa membatasi atau terlalu "template", rakit babak original memakai `FREEFORM_MOTION_CANVAS` (tetap wajib ikat `photoSlotId`/`textSlotId` ke `editableSlots`).
"""
        )

        # Word-Level Audio Alignment Hard Directive (faster-whisper)
        aligned_words_directive = ""
        if aligned_words:
            first_w = aligned_words[0]
            aligned_words_directive = f"""
ATURAN KERAS SINKRONISASI LIRIK AUDIO (`faster-whisper` Word-Level Timestamps @ 60fps):
- Vokal PERTAMA mulai bernyanyi tepat di `startSec={first_w.get('startSec')}s` (`startFrame={first_w.get('startFrame')}`).
- `alignedWords` (JSON): {json.dumps(aligned_words[:200], ensure_ascii=False)}
- **WAJIB:** Gunakan observasi visual video referensi hanya untuk memperbaiki ejaan lirik, tetapi **WAJIB mengunci `startFrame`/`endFrame` (dan `atFrame`) lirik berdasarkan `alignedWords`**!
- **DILARANG KERAS** memunculkan teks lirik pada detik-detik intro instrumental sebelum `startFrame={first_w.get('startFrame')}`!
- **WAJIB:** Daftarkan SEMUA baris/frasa lirik ke `editableSlots.texts[]` dan ikatkan `textSlotId` pada setiap kata/baris/layer teks agar muncul lengkap di tab `TEKS & LIRIK` Studio.
"""

        # Zero-Photo / Pure-Lyrics Mode Hard Directive
        zero_photo_directive = ""
        if zero_photo:
            blocked_list = ", ".join(sorted(PHOTO_BLOCKED_MODULES))
            allowed_list = ", ".join(PURE_TYPOGRAPHY_MODULES)
            zero_photo_directive = f"""
ZERO-PHOTO / PURE-LYRICS GUARD (AKTIF — `photo_count == 0` atau mode "Lirik Saja / Kinetic Typography"):
1. **BLOKIR KERAS** seluruh modul berbasis foto berikut (JANGAN PERNAH dipakai): {blocked_list}.
2. **PRIORITASKAN** `FREEFORM_MOTION_CANVAS` dengan **`worldSpaceMode: true`** (`<WorldCamera>` 3D dengan `cameraKeyframes[]` berpindah halus antar posisi lirik memakai bezier `[0.16, 1, 0.3, 1]` / `[0.85, 0, 0.15, 1]`, elemen latar belakang berbentuk `gradient_orb`/`shape`/`svg_path`/`glass_card` di kedalaman `zPx` negatif dengan `depthBlurPx`, serta layer `text` dengan `style.textAnimation: "char_spring_bounce"`) + modul pure-typography: {allowed_list}.
3. **JANGAN** membuat layer `type: "image"` di dalam `FREEFORM_MOTION_CANVAS`.
4. **WAJIB** kunci 1 `artDirection.paletteLock` (`background`, `primaryText`, `accent`, `secondaryAccent`) yang konsisten di seluruh scene agar estetika video kohesif 100%.
"""

        # Paper-Craft / Mixed-Media / Pop-Art Collage Directive (disabled in zero-photo mode)
        is_papercraft = (not zero_photo) and bool(
            (
                observation is not None
                and (
                    observation.primaryStyle == "PAPER_CRAFT_POPART"
                    or observation.usesSubjectCutouts
                    or observation.hasStopMotionFeel
                    or len(observation.detectedGraphicElements) > 0
                )
            )
            or any(
                kw in (prompt_text or "").lower()
                for kw in (
                    "collage",
                    "kolase",
                    "pop-art",
                    "pop art",
                    "paper craft",
                    "stiker",
                    "sticker",
                    "stempel",
                    "stamp",
                    "puzzle",
                    "sunburst",
                    "stop motion",
                    "stop-motion",
                    "airmail",
                    "perangko",
                )
            )
        )
        papercraft_directive = (
            """
INSTRUKSI KHUSUS MIXED-MEDIA / PAPER-CRAFT / POP-ART COLLAGE (AKTIF!):
- Gabungkan **6 Scene Modules Pack C** (`NOTEBOOK_STAMP_COLLAGE`, `PUZZLE_DUO_STAGE`, `POPART_SPEECH_STARBURST`, `AIRMAIL_AIRPLANE_REVEAL`, `DUOTONE_VINYL_CUTOUT`, `POSTAGE_STAMP_LETTER_FINALE`) dengan **`FREEFORM_MOTION_CANVAS`** (manfaatkan `canvasBackground.type` procedural seperti `notebook_lined` / `blueprint_grid` / `comic_sunburst` / `halftone_radial`, layer `starburst` & `stamp_badge`, serta `useCutout: true`, `stickerOutline: true`, `duotoneEchoColor`)!
- WAJIB variasi `textStyle` antar kata dalam satu kalimat (`rubber_stamp`, `sticker_outline`, `ransom_tape`, `comic_bubble`, `underline_scribble`) — DILARANG memakai satu gaya teks datar untuk seluruh kalimat!
- Pilih pasangan font dari kelompok **Retro Bubble & Groovy Serif** (`Fraunces`, `Shrikhand`, `Fredoka`, `Titan One`), **Comic, Stamp & Impact Bold** (`Bangers`, `Special Elite`, `Permanent Marker`), atau **Expressive Serif** (`Lora`, `Abril Fatface`).
- Aktifkan `globalFx.stopMotionFps: 15` (dan `paperTexture` / `paperFoldCrease` / `halftoneOverlay` secukupnya) bila video referensi memiliki nuansa stop-motion kertas.
- Gunakan transisi kertas/komik baru (`paper_rip_wipe`, `origami_unfold`, `envelope_slide_in`, `starburst_explode`, `comic_wipe_diagonal`, `camera_pan_slide`).
"""
            if is_papercraft
            else ""
        )

        # Conditional JJ guidance ONLY if Pass 1 genuinely detected JJ_VELOCITY
        jj_specific_note = ""
        if observation is not None and observation.primaryStyle == "JJ_VELOCITY" and analysis is not None:
            drop_f = analysis.drop_frame
            jj_specific_note = f"""
CATATAN KHUSUS KARENA PASS 1 MENDETEKSI GAYA JJ_VELOCITY:
- Pisahkan fase Intro tenang sebelum bass drop (`startFrame=0, durationInFrames={drop_f}, shakePreset="none", dropStartFrame={drop_f + 60}`) dari fase Drop JJ (`startFrame={drop_f}` dst, `dropStartFrame=0`, `transitionOut.type="whip_zoom"`).
"""

        text_rule = (
            "\nATURAN TEKS: User secara eksplisit meminta TANPA TEKS — kosongkan `editableSlots.texts = []` dan jangan tampilkan caption/teks dummy!\n"
            if no_text_requested
            else """
ATURAN SLOT TEKS & LIRIK WAJIB:
- Pertahankan SEMUA teks/lirik dari `VisionObservation.onScreenTexts` pada timing scene yang tepat (konversi `startSec` ke frame lokal scene @ 60fps).
- Daftarkan setiap teks/lirik ke `editableSlots.texts[]` dan ikatkan `slotId`-nya ke `wordSlotIds` / `textSlot` / `textSlotId` / `centerTitleSlot` / `songTitleSlot` agar tab `Teks & Lirik` di Studio Editor terisi lengkap dan bisa diedit live!
"""
        )

        pass2_instruction = f"""
Kamu adalah **AI Motion Director** untuk OneRemo Motion Engine (Remotion 60fps, {len(ALL_SCENE_MODULES)} Scene Modules termasuk Pack C & `FREEFORM_MOTION_CANVAS`, {len(ALL_CURATED_FONTS)} Curated Fonts, {len(ALL_TRANSITIONS)} Transitions, {len(ALL_TEXT_STYLES)} Text Styles, Global Post-FX & Color Grading).
Tugasmu (PASS 2 — Sintesis Blueprint JSON Presisi): rakit 1 Blueprint JSON multi-scene valid yang 100% mematuhi MotionTemplateBlueprint JSON Schema.

DATA OBSERVASI PASS 1 (IKUTI GAYA VISUAL, PALET WARNA, FONT, COLOR GRADE, JUMLAH BABAK, MODUL, & LIRIK INI!):
{observation_block}

{recalled_block}

DATA ANALISIS AUDIO & VIDEO (FFmpeg + PySceneDetect + librosa):
{analysis_block}

INSTRUKSI / MODIFIKASI SPESIFIK USER:
- Mode: {mode}
- Prompt User: {prompt_text or "(tiru gaya visual, ritme, tata letak, dan lirik video referensi)"}
- Storyboard User: {storyboard_block}
- Aset Upload User (WAJIB dipakai & dibagi merata ke slot foto/aset scene! Jika `cutout_url` terisi, subjek stiker transparan sudah siap!): {json.dumps(assets_payload, ensure_ascii=False)}
- URL Audio Permanen Referensi: {reference_audio_url or "null"}

ATURAN UTAMA MOTION DIRECTOR (PASS 2):
1. Dimensi kanvas WAJIB persis `width: {target_w}`, `height: {target_h}`, `fps: 60`, `durationInFrames: {total_frames}`.
2. **TERAPKAN SCENE-TO-SCENE CONTRAST (Skill 03):** Setiap 2 babak berurutan WAJIB mengubah minimal 2 dimensi (skala kamera, polaritas latar terang/gelap, kepadatan visual, arah gerak/transisi) — DILARANG monoton memakai `module` atau `transitionOut` identik berturut-turut!
3. Rakit multi-scene secara bebas & kreatif memadukan **{len(ALL_SCENE_MODULES)} Scene Modules** (Preset + `FREEFORM_MOTION_CANVAS`) — JANGAN terkunci pada cetakan genre sempit!
4. **Tipografi Terkurasi (WAJIB):** Pilih pasangan `theme.fontHeading` dan `theme.fontBody` yang benar-benar selaras dari **{len(ALL_CURATED_FONTS)} Curated Fonts** (JANGAN malas memakai `"Plus Jakarta Sans"` terus!).
5. **Atmosfer & Look (WAJIB):** Kalibrasi `colorGrade`, `globalFx`, dan `transitionOut` (dari {len(ALL_TRANSITIONS)} transisi) mengikuti hukum Motion Craft Skills di bawah.
6. Semua scene WAJIB berurutan rapat mulai `startFrame: 0` hingga menutupi total durasi `{total_frames}` frame tanpa celah.
7. Semua foto upload user (`HERO_PHOTO`) dan seluruh teks/lirik WAJIB terikat 100% ke `editableSlots.photos` & `editableSlots.texts`.

{composed_skills.prompt_block}
{aligned_words_directive}
{zero_photo_directive}
{papercraft_directive}
{freeform_directive}
{jj_specific_note}
{text_rule}
{STYLE_RULEBOOK}

{SCENE_CATALOG_SUMMARY}

GOLDEN EXAMPLE PALING RELEVAN:
{examples_block}

STRICT JSON SCHEMA (WAJIB 100% VALID, extra=forbid):
{schema_json}

PENTING: Keluarkan HANYA 1 objek JSON valid tanpa markdown fence, tanpa komentar, dan tanpa key bernilai null.
""".strip()

        pass2_contents: list[Any] = (
            [uploaded_file, pass2_instruction]
            if uploaded_file is not None
            else [pass2_instruction]
        )

        last_raw_text = ""
        last_error_text = ""
        max_repair_attempts = 2
        model_used = pass2_model_chain[0] if pass2_model_chain else settings.gemini_model

        for attempt in range(max_repair_attempts + 1):
            if attempt == 0:
                call_contents = pass2_contents
            else:
                print(
                    f"[gemini-ai] Pass 2 Auto-repair attempt {attempt}/{max_repair_attempts}...",
                    flush=True,
                )
                repair_prompt = f"""
JSON Blueprint sebelumnya GAGAL validasi Pydantic!
Perbaiki SEMUA error berikut dan keluarkan HANYA objek JSON lengkap yang 100% valid (tanpa extra fields, tanpa nilai null):

VALIDATION ERRORS:
{last_error_text}

PREVIOUS INVALID JSON:
{last_raw_text[:28000]}
""".strip()
                call_contents = [pass2_instruction, repair_prompt]

            response, model_used = _call_gemini_transparent(
                client,
                contents=call_contents,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.28 if attempt == 0 else 0.1,
                    thinking_config=types.ThinkingConfig(thinking_budget=2048),
                ),
                model_chain=pass2_model_chain,
            )
            # Pin the working model to front of chain for any repair or Pass 3 call
            if model_used in pass2_model_chain and pass2_model_chain[0] != model_used:
                pass2_model_chain = [model_used] + [
                    m for m in pass2_model_chain if m != model_used
                ]
            last_raw_text = response.text or ""

            try:
                parsed_json = _extract_json_object(last_raw_text)
                validated = bind_user_assets_and_sanitize(
                    parsed_json,
                    user_assets,
                    reference_audio_url=reference_audio_url,
                    no_text=no_text_requested,
                    zero_photo=zero_photo,
                    prompt_text=prompt_text,
                    aligned_words=aligned_words,
                    analysis=analysis,
                    observation=observation,
                )

                modules_used = {s.module for s in validated.scenes}
                used_freeform = "FREEFORM_MOTION_CANVAS" in modules_used
                if "PHOTO_VELOCITY_CUT" in modules_used or "JJ_MULTICAM_VELOCITY" in modules_used:
                    category = "VELOCITY"
                elif (
                    "SCRAPBOOK_COLLAGE_JOURNEY" in modules_used
                    or "POLAROID_TABLE_SHOWCASE" in modules_used
                    or "SUNLIT_MINIMAL_TYPO" in modules_used
                ):
                    category = "MINIMALIST"
                elif "CODE_EDITOR_WINDOW" in modules_used:
                    category = "SHOWCASE"
                elif (
                    "SYNCED_LYRICS_VIEW" in modules_used
                    or "KINETIC_TYPO_SOLO" in modules_used
                    or "KINETIC_3D_GRID_STAGE" in modules_used
                ):
                    category = "LYRICS"
                else:
                    category = "SHOWCASE"

                description = (
                    (storyboard or {}).get("style_summary")
                    or (observation.moodSummary if observation and observation.moodSummary else None)
                    or (prompt_text or f"AI-generated {validated.meta.title} ({len(validated.scenes)} scenes, 60fps)")
                )[:500]

                print(
                    f"[gemini-ai] PASS 2 Blueprint VALID in {time.perf_counter() - t_total:.2f}s | "
                    f"model={model_used} | res={validated.meta.width}x{validated.meta.height} | "
                    f"scenes={len(validated.scenes)} ({[s.module for s in validated.scenes]}) | "
                    f"recalled={len(recalled_ids)} | freeform={used_freeform} | "
                    f"texts={len(validated.editableSlots.texts)} | photos={len(validated.editableSlots.photos)} | "
                    f"audio={validated.editableSlots.audio.defaultUrl if validated.editableSlots.audio else 'none'}",
                    flush=True,
                )
                return (
                    validated,
                    category,
                    description,
                    model_used,
                    recalled_ids,
                    used_freeform,
                    list(composed_skills.all_ids),
                )

            except (ValidationError, json.JSONDecodeError, ValueError) as exc:
                last_error_text = str(exc)
                print(
                    f"[gemini-ai] Pass 2 validation failed (attempt {attempt}): {last_error_text[:280]}",
                    flush=True,
                )
                if attempt >= max_repair_attempts:
                    raise RuntimeError(
                        f"Blueprint gagal validasi setelah {max_repair_attempts}x auto-repair: {last_error_text[:600]}"
                    ) from exc

        raise RuntimeError("Gagal menghasilkan Blueprint JSON dari Gemini.")
    finally:
        if uploaded_file is not None:
            try:
                client.files.delete(name=uploaded_file.name)
                print(
                    f"[gemini-ai] Deleted remote Gemini File: {uploaded_file.name}",
                    flush=True,
                )
            except Exception:
                pass
        if compressed_proxy_path is not None and compressed_proxy_path.exists():
            try:
                compressed_proxy_path.unlink(missing_ok=True)
                print(
                    f"[gemini-ai] Deleted temporary compressed video: {compressed_proxy_path}",
                    flush=True,
                )
            except OSError:
                pass


async def _auto_generate_hero_cutouts_if_needed(
    user_assets: list[dict[str, Any]],
    *,
    per_photo_timeout_sec: float = AUTO_CUTOUT_PER_PHOTO_TIMEOUT_SEC,
    total_timeout_sec: float = AUTO_CUTOUT_TOTAL_TIMEOUT_SEC,
    on_progress: Optional[Callable[[str], Awaitable[None]]] = None,
    is_cancelled: Optional[Callable[[], Awaitable[bool]]] = None,
) -> list[dict[str, Any]]:
    """When Pass 1 detects `usesSubjectCutouts=True`, automatically run `rembg` (<=1024px, u2netp)
    on uploaded HERO_PHOTO assets with strict per-photo (15s) and total (45s) timeouts.
    On timeout or any error, logs `[AUTO-CUTOUT] Timeout/skipped` and continues safely with the original photo.
    """
    import uuid as _uuid
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models import UserAsset
    from app.services.bg_removal import remove_background_to_png
    from app.services.storage import get_storage_provider

    storage = get_storage_provider()
    updated_assets: list[dict[str, Any]] = []
    cutout_count = 0
    t_cutout_start = time.perf_counter()

    eligible_indices = [
        idx
        for idx, raw in enumerate(user_assets)
        if raw.get("role") == "HERO_PHOTO" and not raw.get("cutout_url")
    ]
    total_needed = len(eligible_indices)
    processed_idx = 0

    for raw_asset in user_assets:
        asset = dict(raw_asset)
        if asset.get("role") == "HERO_PHOTO" and not asset.get("cutout_url"):
            processed_idx += 1
            if is_cancelled is not None and await is_cancelled():
                raise asyncio.CancelledError("Job cancelled during Auto-Cutout")

            elapsed_total = time.perf_counter() - t_cutout_start
            remaining_total = total_timeout_sec - elapsed_total
            if remaining_total <= 1.0:
                print(
                    f"[AUTO-CUTOUT] Timeout/skipped photo {processed_idx}/{total_needed} "
                    f"({asset.get('original_name')}): total budget {total_timeout_sec:.0f}s exhausted; using original photo.",
                    flush=True,
                )
                updated_assets.append(asset)
                continue

            if on_progress is not None:
                await on_progress(
                    f"Auto-Cutout: Memotong background foto {processed_idx}/{total_needed}..."
                )

            storage_key = asset.get("storage_key")
            local_path = (
                settings.resolved_local_storage_path / str(storage_key)
                if storage_key
                else None
            )
            if local_path is not None and local_path.is_file():
                t_photo = time.perf_counter()
                photo_budget = min(per_photo_timeout_sec, remaining_total)
                try:
                    raw_bytes = await asyncio.to_thread(local_path.read_bytes)
                    cutout_res = await asyncio.wait_for(
                        remove_background_to_png(raw_bytes, max_dim=1024),
                        timeout=photo_budget,
                    )
                    cutout_key = f"uploads/cutouts/{_uuid.uuid4()}.png"
                    stored = await storage.save_bytes(
                        storage_key=cutout_key,
                        data=cutout_res.png_bytes,
                        content_type="image/png",
                    )
                    asset["cutout_url"] = stored.public_url
                    cutout_count += 1
                    print(
                        f"[AUTO-CUTOUT] Photo {processed_idx}/{total_needed} ({asset.get('original_name')}) "
                        f"done in {time.perf_counter() - t_photo:.2f}s (rembg={cutout_res.used_rembg})",
                        flush=True,
                    )
                    asset_id_str = asset.get("id")
                    if asset_id_str:
                        try:
                            async with AsyncSessionLocal() as db:
                                res = await db.execute(
                                    select(UserAsset).where(
                                        UserAsset.id == _uuid.UUID(str(asset_id_str))
                                    )
                                )
                                db_asset = res.scalar_one_or_none()
                                if db_asset is not None:
                                    db_asset.cutout_url = stored.public_url
                                    await db.commit()
                        except Exception as db_exc:
                            print(
                                f"[AUTO-CUTOUT] Non-fatal DB persist skip for asset={asset_id_str}: {db_exc}",
                                flush=True,
                            )
                except asyncio.TimeoutError:
                    print(
                        f"[AUTO-CUTOUT] Timeout/skipped photo {processed_idx}/{total_needed} "
                        f"({asset.get('original_name')}) after {photo_budget:.1f}s; continuing with original photo.",
                        flush=True,
                    )
                except Exception as exc:
                    print(
                        f"[AUTO-CUTOUT] Timeout/skipped photo {processed_idx}/{total_needed} "
                        f"({asset.get('original_name')}): {type(exc).__name__}: {exc}; continuing with original photo.",
                        flush=True,
                    )
        updated_assets.append(asset)

    if total_needed > 0:
        print(
            f"[PIPELINE STEP] Auto-Cutout ({cutout_count}/{total_needed} photos) "
            f"took {time.perf_counter() - t_cutout_start:.2f}s",
            flush=True,
        )
    return updated_assets


# =============================================================================
# Pass 3: Visual Side-by-Side Self-Critique & Auto-Polish Loop
# =============================================================================


def pick_representative_frames(
    blueprint: MotionTemplateBlueprint,
    max_frames: int = 4,
) -> list[tuple[int, float]]:
    """Select up to `max_frames` representative mid-scene frames [(frame, sec), ...]."""
    scenes = sorted(blueprint.scenes, key=lambda s: s.startFrame)
    if not scenes:
        return [(0, 0.0)]

    fps = max(1, blueprint.meta.fps)
    max_frame_idx = max(0, blueprint.meta.durationInFrames - 1)

    if len(scenes) <= max_frames:
        chosen_scenes = scenes
    else:
        # Evenly spread indices across the whole arc (Hook -> Middle -> Climax -> Outro)
        chosen_scenes = []
        for i in range(max_frames):
            idx = round(i * (len(scenes) - 1) / max(1, max_frames - 1))
            if scenes[idx] not in chosen_scenes:
                chosen_scenes.append(scenes[idx])

    result: list[tuple[int, float]] = []
    for sc in chosen_scenes[:max_frames]:
        mid = sc.startFrame + int(sc.durationInFrames * 0.52)
        clamped = max(0, min(max_frame_idx, mid))
        result.append((clamped, round(clamped / fps, 3)))
    return result


async def request_fast_stills(
    *,
    job_id: str,
    blueprint: MotionTemplateBlueprint,
    frames: list[int],
    timeout_sec: float = 15.0,
) -> list[Path]:
    """Call render-worker's cached `POST /internal/render-stills` with strict 15s timeout.
    Gracefully returns `[]` if worker is offline or busy so Pass 2 output is never lost.
    """
    endpoint = f"{settings.render_still_url.rstrip('/')}/internal/render-stills"
    payload = {
        "jobId": str(job_id),
        "blueprint": blueprint.model_dump(mode="json", exclude_none=True),
        "customProps": {},
        "frames": [int(f) for f in frames[:4]],
    }
    try:
        async with httpx.AsyncClient(timeout=timeout_sec) as http_client:
            resp = await http_client.post(
                endpoint,
                json=payload,
                headers={"X-Internal-Secret": settings.internal_api_secret},
            )
            if resp.status_code != 200:
                print(
                    f"[VISION PASS 3] Fast still worker returned HTTP {resp.status_code}: {resp.text[:200]}",
                    flush=True,
                )
                return []
            data = resp.json()
            paths: list[Path] = []
            for entry in data.get("frames") or []:
                p = Path(str(entry.get("path") or ""))
                if p.is_file():
                    paths.append(p)
            print(
                f"[VISION PASS 3] Render-worker delivered {len(paths)} stills in {data.get('tookMs', 0) / 1000:.2f}s",
                flush=True,
            )
            return paths
    except Exception as exc:
        print(
            f"[VISION PASS 3] Fast still worker unavailable/timeout ({type(exc).__name__}: {exc}); "
            "continuing safely with Pass 2 Blueprint.",
            flush=True,
        )
        return []


def _run_vision_pass_3_critic_sync(
    *,
    pass2_blueprint: MotionTemplateBlueprint,
    our_frame_paths: list[Path],
    ref_frame_paths: list[Path],
    sampled_pairs: list[tuple[int, float]],
    user_assets: list[dict[str, Any]],
    reference_audio_url: Optional[str],
    no_text: bool,
    analysis: Optional[MediaAnalysisResult],
    observation: Optional[VisionObservation],
    model_chain: list[str],
    zero_photo: bool = False,
    prompt_text: Optional[str] = None,
    aligned_words: Optional[list[dict[str, Any]]] = None,
) -> tuple[MotionTemplateBlueprint, dict[str, Any]]:
    """PASS 3: Visual Side-by-Side Critic & Auto-Polish using Gemini Vision."""
    from google.genai import types

    t0 = time.perf_counter()
    client = _create_genai_client()

    has_ref = len(ref_frame_paths) > 0
    skill_01 = load_skill_markdown("01-remotion-technical-laws")
    skill_03 = load_skill_markdown("03-anti-monotony-direction")
    skill_08 = load_skill_markdown("08-composition-and-hierarchy")

    bp_json_str = json.dumps(
        pass2_blueprint.model_dump(mode="json", exclude_none=True),
        ensure_ascii=False,
        separators=(",", ":"),
    )
    schema_json = json.dumps(
        _compact_json_schema(MotionTemplateBlueprint.model_json_schema()),
        ensure_ascii=False,
        separators=(",", ":"),
    )

    contents: list[Any] = []
    for idx, our_path in enumerate(our_frame_paths):
        fr, sec = sampled_pairs[idx] if idx < len(sampled_pairs) else (0, 0.0)
        contents.append(f"[OUR RENDER #{idx + 1} @ frame {fr} ({sec:.2f}s)]")
        contents.append(
            types.Part.from_bytes(
                data=our_path.read_bytes(),
                mime_type="image/jpeg",
            )
        )
        if idx < len(ref_frame_paths):
            contents.append(f"[REFERENCE VIDEO #{idx + 1} @ {sec:.2f}s]")
            contents.append(
                types.Part.from_bytes(
                    data=ref_frame_paths[idx].read_bytes(),
                    mime_type="image/png",
                )
            )

    ref_clause = (
        "Bandingkan LANGSUNG `[OUR RENDER #i]` berdampingan dengan `[REFERENCE VIDEO #i]` pada warna, mood, kepadatan layout, kontras teks, gaya grafis, dan komposisi!"
        if has_ref
        else "Evaluasi tajam `[OUR RENDER #i]` dari sisi keterbacaan teks, safe-zone, kontras, variasi antar-scene, kedalaman visual, dan kualitas desain grafis!"
    )

    critic_prompt = f"""
Kamu adalah **Senior Visual QA & Art Director (PASS 3 CRITIC)** untuk OneRemo Motion Studio.
Lihat gambar-gambar hasil render nyata di atas! {ref_clause}

PERIKSA 6 KRITERIA KRITIS INI (berbasis 3 Core Skills di bawah):
1. **Safe-Zone & Overflow:** Apakah ada teks kepotong, keluar batas margin aman TikTok/Reels (`yPct > 82%` pada 9:16), atau menabrak tepi layar?
2. **Kontras Bacaan (`>= 4.5:1`):** Apakah ada teks tenggelam/sulit dibaca di atas foto/latar terang/ramai karena kurang scrim, outline, atau warna kontras?
3. **Anti-CSS-Datar & Kualitas Visual:** Apakah latar terlalu polos/kosong tak beralasan, kotak CSS kaku, atau foto/cutout terlihat tidak menyatu?
4. **Anti-Monotoni & Kontras Antar-Babak:** Apakah frame `#1..#4` terlihat terlalu mirip/identik (warna, skala, modul, atau posisi teks monoton)?
5. **Tumpang-Tindih / Cacat Layout:** Apakah ada elemen saling menabrak wajah subjek atau menumpuk jelek?
6. {"**Kemiripan Referensi (`referenceMatchScore`):** Seberapa dekat atmosfer, palet warna, tipografi, dan energi visual kita dengan `[REFERENCE VIDEO]`?" if has_ref else "**Kesesuaian Prompt & Estetika Studio:** Apakah visual tampak seperti karya studio profesional?"}

ATURAN REVISI (`revisedBlueprint`):
- Jika `overallScore < 8` ATAU ada masalah kritis di `visualIssues[]`, set `shouldRevise: true` dan keluarkan `revisedBlueprint` (Blueprint JSON lengkap yang sudah diperbaiki secara presisi: perbaiki koordinat/fontSize/warna/scrim/globalFx/layer `FREEFORM_MOTION_CANVAS`, atau ganti modul yang kurang pas).
- Jika `overallScore >= 8` dan tidak ada cacat kritis, set `shouldRevise: false` dan `revisedBlueprint: null`.
- **WAJIB:** Jika merevisi, PERTAHANKAN 100% seluruh `editableSlots.photos` (beserta `cutoutUrl` bila ada), `editableSlots.texts` (lirik verbatim), dan `editableSlots.audio`! Semua field wajib valid terhadap Strict JSON Schema (`extra=forbid`, tanpa nilai `null` selain `audio`/`revisedBlueprint`).

=== REFERENCE SKILLS ===
{skill_01}

---

{skill_03}

---

{skill_08}

=== CURRENT PASS 2 BLUEPRINT JSON ===
{bp_json_str}

=== STRICT BLUEPRINT JSON SCHEMA (UNTUK revisedBlueprint) ===
{schema_json}

Kembalikan HANYA 1 objek JSON valid (tanpa markdown fence) dengan struktur:
{{
  "overallScore": 8,
  "referenceMatchScore": {"8" if has_ref else "null"},
  "visualIssues": ["deskripsi masalah konkret jika ada"],
  "shouldRevise": false,
  "revisedBlueprint": null
}}
""".strip()

    contents.append(critic_prompt)

    try:
        resp, critic_model = _call_gemini_transparent(
            client,
            contents=contents,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2,
                thinking_config=types.ThinkingConfig(thinking_budget=1536),
            ),
            model_chain=model_chain,
        )
        raw_report = _extract_json_object(resp.text or "{}")
        report = Pass3CritiqueReport.model_validate(raw_report)
    except Exception as exc:
        took = round(time.perf_counter() - t0, 2)
        print(
            f"[VISION PASS 3 CRITIC] skipped due to error ({type(exc).__name__}: {str(exc)[:180]}) | took={took}s",
            flush=True,
        )
        return pass2_blueprint, {
            "overall_score": None,
            "reference_match_score": None,
            "issues": [],
            "revised": False,
            "skipped_reason": f"critic_error: {str(exc)[:160]}",
            "took_sec": took,
        }

    final_blueprint = pass2_blueprint
    did_revise = False
    wants_revise = bool(report.shouldRevise or report.overallScore < 8)

    if wants_revise and isinstance(report.revisedBlueprint, dict):
        try:
            candidate = bind_user_assets_and_sanitize(
                report.revisedBlueprint,
                user_assets,
                reference_audio_url=reference_audio_url,
                no_text=no_text,
                zero_photo=zero_photo,
                prompt_text=prompt_text,
                aligned_words=aligned_words,
                analysis=analysis,
                observation=observation,
            )
            # Guard: ensure Pass 3 never accidentally wipes out user text slots or photo slots
            if (
                len(candidate.editableSlots.photos) >= len(pass2_blueprint.editableSlots.photos)
                and (no_text or len(candidate.editableSlots.texts) >= len(pass2_blueprint.editableSlots.texts))
            ):
                final_blueprint = candidate
                did_revise = True
            else:
                print(
                    "[VISION PASS 3 CRITIC] Revised blueprint dropped editableSlots; keeping Pass 2 blueprint.",
                    flush=True,
                )
        except Exception as val_exc:
            print(
                f"[VISION PASS 3 CRITIC] Revised blueprint failed Pydantic validation ({str(val_exc)[:180]}); "
                "safely falling back to Pass 2 blueprint.",
                flush=True,
            )

    took = round(time.perf_counter() - t0, 2)
    ref_str = (
        f"{report.referenceMatchScore}/10"
        if report.referenceMatchScore is not None
        else "n/a"
    )
    print(
        f"[VISION PASS 3 CRITIC] score={report.overallScore}/10 | ref_match={ref_str} | "
        f"issues={report.visualIssues[:5]} | revised={str(did_revise).lower()} | took={took}s | model={critic_model}",
        flush=True,
    )

    qa_report = {
        "overall_score": report.overallScore,
        "reference_match_score": report.referenceMatchScore,
        "issues": report.visualIssues[:8],
        "revised": did_revise,
        "frames_inspected": len(our_frame_paths),
        "reference_frames_compared": len(ref_frame_paths),
        "took_sec": took,
    }
    return final_blueprint, qa_report


async def generate_blueprint_from_ai(
    *,
    mode: str,
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
    user_assets: list[dict[str, Any]],
    video_path: Optional[Path] = None,
    reference_audio_url: Optional[str] = None,
    aligned_words: Optional[list[dict[str, Any]]] = None,
    job_id: Optional[str] = None,
    scrape_dir: Optional[Path] = None,
    on_progress: Optional[Callable[[str], Awaitable[None]]] = None,
    on_pass3_start: Optional[Callable[[list[str], list[str]], Awaitable[None]]] = None,
    is_cancelled: Optional[Callable[[], Awaitable[bool]]] = None,
) -> AIGenerationResult:
    """
    Full async 3-Pass Vision Pipeline with strict per-stage timeouts & non-blocking fallbacks:
    Pass 1 (Genre-Free Deconstruction) -> Auto-Cutout (rembg, 15s/photo, 45s total)
    -> pgvector Recipe Recall (12s timeout) -> Pass 2 (Skill Composer <=18k chars + Blueprint Synthesis)
    -> Pass 3 (Fast Still Render + Side-by-Side Visual Critic & Auto-Polish).
    """
    import uuid as _uuid
    from app.core.database import AsyncSessionLocal
    from app.services.recipe_memory import recall_top_recipes

    async def _report_progress(msg: str) -> None:
        if on_progress is not None:
            try:
                await on_progress(msg)
            except Exception:
                pass

    async def _check_cancel(stage_name: str) -> None:
        if is_cancelled is not None and await is_cancelled():
            raise asyncio.CancelledError(f"Job cancelled before {stage_name}")

    t_total = time.perf_counter()
    safe_job_id = str(job_id or _uuid.uuid4())
    work_temp_dir = (
        scrape_dir
        if scrape_dir is not None
        else settings.resolved_local_storage_path / "temp_scrape" / safe_job_id
    )
    zero_photo = is_zero_photo_mode(user_assets, prompt_text)
    if zero_photo:
        print(
            f"[ZERO-PHOTO GUARD] Active for job={safe_job_id} (photo_count={sum(1 for a in user_assets if a.get('role') == 'HERO_PHOTO')})",
            flush=True,
        )

    # Step 1: Compress video proxy (if any), upload to Gemini Files API, and run Pass 1 Vision Observation
    await _check_cancel("Pass 1")
    if video_path is not None and video_path.is_file():
        await _report_progress("Pass 1: Mengunggah video & menunggu Gemini Vision...")
    else:
        await _report_progress("Pass 1: Menyiapkan konteks prompt teks...")

    t_pass1 = time.perf_counter()
    (
        client,
        uploaded_file,
        compressed_proxy_path,
        observation,
        _pass1_model,
        pass2_model_chain,
    ) = await asyncio.to_thread(
        _prepare_and_run_pass1_sync,
        video_path=video_path,
        analysis=analysis,
        aligned_words=aligned_words,
        zero_photo=zero_photo,
    )
    print(
        f"[PIPELINE STEP] Pass 1 (Upload + Gemini Vision) took {time.perf_counter() - t_pass1:.2f}s",
        flush=True,
    )

    try:
        # Step 1.5: Auto-Cutout (rembg <=1024px, 15s/photo, 45s total budget, non-blocking fallback)
        await _check_cancel("Auto-Cutout")
        enriched_user_assets = user_assets
        if (not zero_photo) and observation is not None and (
            observation.usesSubjectCutouts
            or observation.primaryStyle == "PAPER_CRAFT_POPART"
        ):
            enriched_user_assets = await _auto_generate_hero_cutouts_if_needed(
                user_assets,
                per_photo_timeout_sec=AUTO_CUTOUT_PER_PHOTO_TIMEOUT_SEC,
                total_timeout_sec=AUTO_CUTOUT_TOTAL_TIMEOUT_SEC,
                on_progress=_report_progress,
                is_cancelled=is_cancelled,
            )

        # Step 2: Semantic Vector Recall from `ai_motion_recipes` (pgvector, strict 12s timeout)
        await _check_cancel("Memory Recall")
        await _report_progress("Memory Recall: Mencari resep relevan di pgvector...")
        t_mem = time.perf_counter()
        recalled_recipes: list[Any] = []
        try:
            query_text, primary_style = _build_recipe_recall_query(
                observation, prompt_text, storyboard
            )

            async def _do_recall() -> list[Any]:
                async with AsyncSessionLocal() as db:
                    return await recall_top_recipes(
                        db,
                        query_text=query_text,
                        primary_style=primary_style,
                        limit=3,
                        increment_usage=True,
                        exclude_photo_modules=zero_photo,
                    )

            recalled_recipes = await asyncio.wait_for(
                _do_recall(),
                timeout=RECIPE_MEMORY_TIMEOUT_SEC,
            )
            recalled_summary = [
                f"{r.title} ({r.primary_style}, sim={r.cosine_similarity:.3f}, q={r.quality_score:.1f})"
                for r in recalled_recipes
            ]
            print(
                f"[RECIPE MEMORY] Recalled {len(recalled_recipes)} recipes: {recalled_summary}",
                flush=True,
            )
        except asyncio.TimeoutError:
            print(
                f"[RECIPE MEMORY] Timeout/fallback empty after {RECIPE_MEMORY_TIMEOUT_SEC:.0f}s; continuing to Pass 2.",
                flush=True,
            )
            recalled_recipes = []
        except Exception as exc:
            print(
                f"[RECIPE MEMORY] Timeout/fallback empty ({type(exc).__name__}: {exc}); continuing to Pass 2.",
                flush=True,
            )
            recalled_recipes = []
        print(
            f"[PIPELINE STEP] Memory Recall (pgvector) took {time.perf_counter() - t_mem:.2f}s",
            flush=True,
        )

        # Step 3: Pass 2 Synthesis (Smart Skill Composer <=18k chars + Blueprint Synthesis)
        await _check_cancel("Pass 2")
        await _report_progress("Pass 2: Menyusun Blueprint JSON (Core + Dynamic Skills)...")
        t_pass2 = time.perf_counter()
        (
            pass2_blueprint,
            category,
            description,
            model_used,
            recalled_ids,
            used_freeform,
            active_skills,
        ) = await asyncio.to_thread(
            _run_pass2_and_cleanup_sync,
            client=client,
            uploaded_file=uploaded_file,
            compressed_proxy_path=compressed_proxy_path,
            observation=observation,
            pass2_model_chain=pass2_model_chain,
            recalled_recipes=recalled_recipes,
            mode=mode,
            prompt_text=prompt_text,
            storyboard=storyboard,
            analysis=analysis,
            user_assets=enriched_user_assets,
            reference_audio_url=reference_audio_url,
            aligned_words=aligned_words,
            zero_photo=zero_photo,
            t_total=t_total,
        )
        # Mark uploaded_file/compressed_proxy_path cleaned by _run_pass2_and_cleanup_sync
        uploaded_file = None
        compressed_proxy_path = None
        print(
            f"[PIPELINE STEP] Pass 2 (Skill Composer + Blueprint Synthesis) took {time.perf_counter() - t_pass2:.2f}s",
            flush=True,
        )
    except BaseException:
        # Ensure uploaded Gemini file & compressed proxy are cleaned if cancelled/failed before Pass 2 finishes
        if uploaded_file is not None:
            try:
                await asyncio.to_thread(client.files.delete, name=uploaded_file.name)
            except Exception:
                pass
        if compressed_proxy_path is not None and compressed_proxy_path.exists():
            try:
                compressed_proxy_path.unlink(missing_ok=True)
            except OSError:
                pass
        raise

    # Step 4: PASS 3 — Visual Side-by-Side Self-Critique & Auto-Polish
    await _check_cancel("Pass 3")
    if on_pass3_start is not None:
        try:
            await on_pass3_start(active_skills, recalled_ids)
        except Exception:
            pass
    await _report_progress("Pass 3: Merender snapshot & Visual QA...")

    t_pass3 = time.perf_counter()
    sampled_pairs = pick_representative_frames(pass2_blueprint, max_frames=4)
    target_frames = [f for f, _ in sampled_pairs]
    target_timestamps = [s for _, s in sampled_pairs]

    # Extract reference keyframes (if video_path exists) & request fast stills in parallel
    ref_frame_paths: list[Path] = []
    if video_path is not None and video_path.is_file():
        ref_frames_task = asyncio.to_thread(
            extract_reference_keyframes,
            video_path,
            target_timestamps,
            work_temp_dir,
            540,
        )
        our_frames_task = request_fast_stills(
            job_id=safe_job_id,
            blueprint=pass2_blueprint,
            frames=target_frames,
            timeout_sec=15.0,
        )
        ref_frame_paths, our_frame_paths = await asyncio.gather(
            ref_frames_task, our_frames_task
        )
    else:
        our_frame_paths = await request_fast_stills(
            job_id=safe_job_id,
            blueprint=pass2_blueprint,
            frames=target_frames,
            timeout_sec=15.0,
        )

    final_blueprint = pass2_blueprint
    qa_report: dict[str, Any] = {
        "overall_score": None,
        "reference_match_score": None,
        "issues": [],
        "revised": False,
        "skipped_reason": "render_worker_stills_unavailable",
        "took_sec": 0.0,
    }

    if our_frame_paths:
        await _check_cancel("Pass 3 Vision Critic")
        pass3_model_chain = [model_used] + [
            m for m in pass2_model_chain if m != model_used
        ]
        final_blueprint, qa_report = await asyncio.to_thread(
            _run_vision_pass_3_critic_sync,
            pass2_blueprint=pass2_blueprint,
            our_frame_paths=our_frame_paths,
            ref_frame_paths=ref_frame_paths,
            sampled_pairs=sampled_pairs,
            user_assets=enriched_user_assets,
            reference_audio_url=reference_audio_url,
            no_text=_wants_no_text(prompt_text),
            zero_photo=zero_photo,
            prompt_text=prompt_text,
            aligned_words=aligned_words,
            analysis=analysis,
            observation=observation,
            model_chain=pass3_model_chain,
        )
        used_freeform = any(
            s.module == "FREEFORM_MOTION_CANVAS" for s in final_blueprint.scenes
        )
    else:
        print(
            "[VISION PASS 3 CRITIC] score=n/a | ref_match=n/a | issues=[] | revised=false | took=0.0s (worker offline/timeout, kept Pass 2)",
            flush=True,
        )

    print(
        f"[PIPELINE STEP] Pass 3 (Fast Stills + Visual QA Critic) took {time.perf_counter() - t_pass3:.2f}s",
        flush=True,
    )

    return AIGenerationResult(
        blueprint=final_blueprint,
        category=category,
        description=description,
        model_used=model_used,
        recalled_recipe_ids=recalled_ids,
        used_freeform_canvas=used_freeform,
        active_skills=active_skills,
        qa_report=qa_report,
    )
