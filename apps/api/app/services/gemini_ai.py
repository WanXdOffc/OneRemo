from __future__ import annotations

import asyncio
import json
import re
import time
from pathlib import Path
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, ValidationError

from app.core.config import REPO_ROOT, settings
from app.schemas.blueprint import MotionTemplateBlueprint
from app.services.audio_analyzer import MediaAnalysisResult
from app.services.tiktok_scraper import compress_video_for_gemini

EXAMPLES_DIR = REPO_ROOT / "shared" / "examples"

VALID_DEFAULT_ASSETS = {
    "photo_1": "/defaults/jedag-jedug/photo-1.png",
    "photo_2": "/defaults/jedag-jedug/photo-2.png",
    "photo_3": "/defaults/jedag-jedug/photo-3.png",
    "editorial_photo": "/defaults/negoro-angin/photo-main.jpg",
    "album_cover": "/defaults/negoro-angin/album-cover.jpg",
    "logo": "/defaults/assets/oneremo-logo.svg",
    "audio_editorial": "/defaults/negoro-angin/audio.mp3",
    "audio_jj": "/defaults/jedag-jedug/audio.mp3",
    "audio_vscode": "/defaults/lirik-vscode/audio.mp3",
}


# =============================================================================
# Storyboard Structured Schema (POST /api/ai/storyboard)
# =============================================================================


class StoryboardSceneDraft(BaseModel):
    index: int = Field(ge=1)
    module: Literal[
        "DEVICE_CAMERA_INTRO",
        "PHONE_MOCKUP_STAGE",
        "SYNCED_LYRICS_VIEW",
        "VINYL_TURNTABLE",
        "RIBBON_PATH_TYPOGRAPHY",
        "MUSIC_PLAYER_OUTRO",
        "PHOTO_VELOCITY_CUT",
        "KINETIC_TYPO_SOLO",
        "CODE_EDITOR_WINDOW",
    ]
    duration_sec: float = Field(ge=1.0, le=35.0)
    visual_description: str = Field(min_length=4, max_length=400)
    text_or_lyrics: str = Field(default="", max_length=600)
    camera_note: str = Field(default="smooth spring / expoOut", max_length=200)


class StoryboardDraft(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    aspect_ratio: Literal["9:16", "1:1"] = "9:16"
    bpm_estimate: float = Field(default=120.0, ge=60.0, le=220.0)
    style_summary: str = Field(min_length=5, max_length=500)
    recommended_category: Literal[
        "LYRICS", "SHOWCASE", "VELOCITY", "MINIMALIST", "PROMO"
    ] = "SHOWCASE"
    scenes: list[StoryboardSceneDraft] = Field(min_length=1, max_length=12)


# =============================================================================
# Scene Module Catalog & Strict Rules
# =============================================================================

SCENE_CATALOG_SUMMARY = """
Available Remotion Scene Modules (60fps, Alight Motion physics-driven, zero raw jitter):
1. DEVICE_CAMERA_INTRO: Realistic 3D smartphone camera lenses intro zooming into lens (props: brandStyle [generic_pro|minimal_dark], lensCount 2-4, zoomIntoLens, headlineSlot?, deviceFrameAssetSlot?).
2. PHONE_MOCKUP_STAGE: Tilted smartphone stage with Dynamic Island + photo slot + kinetic callout words (props: photoSlot, deviceFrameAssetSlot?, stickerAssetSlot?, phoneTiltDeg, dynamicIslandTitle?, dynamicIslandArtist?, showMusicIsland, calloutWords[]).
3. SYNCED_LYRICS_VIEW: Apple Music / Spotify synced lyrics scroll (props: lines[{text, startFrame, endFrame, isFocusLine?}], align [left|center], activeColor, inactiveOpacity, blurInactive, songTitleSlot?, artistSlot?).
4. VINYL_TURNTABLE: Spinning vinyl record with album cover + kinetic words (props: coverPhotoSlot, stickerAssetSlot?, spinSpeedRpm, showTonearm, words[]).
5. RIBBON_PATH_TYPOGRAPHY: Flowing SVG ribbon wave curves + flying paper plane + kinetic words (props: ribbonStyle [dual_edge_waves|diagonal_flow|minimal_lines], showFlightCue, flightCueDirection, words[]).
6. MUSIC_PLAYER_OUTRO: Tilted frosted glass music player card outro (props: coverPhotoSlot, titleSlot, subtitleSlot, playerTintColor, tiltDeg, displayElapsed?, displayRemaining?).
7. PHOTO_VELOCITY_CUT: Beat-synced Jedag-Jedug (JJ) photo showcase wrapped in 3x3 mirrored MotionTile with 4-step Alight Motion graph easing (props: photoSlots[], cutFrames[], flashOnCut, directionalBlur, zoomPunchScale 1.0..1.6, overlayCaptionSlot?, secondaryCaptionSlot?, captionStyle [badge|tiktok_bars|tiktok_pills], stickerLines?, watermarkSlot?, centerStickerAssetSlot?, jjStyle [capcut_sway|timur_flip|classic], introFlash?, flipBeatStep?, captionHideAtFrame?, dropStartFrame?, outroStartFrame?, outroBgColor?).
   - For CALM INTRO / BUILD-UP scene (before bass drop): set camera.shakePreset="none", cutFrames=[0], flashOnCut=false, directionalBlur=false, dropStartFrame = scene.durationInFrames + 60 (guarantees ZERO JJ/shake before bass drop!).
   - For ACTIVE JJ DROP scenes (at/after dropFrame): set dropStartFrame=0, flashOnCut=true, directionalBlur=true, camera.shakePreset="none" (so PhotoVelocityCut's own 4-step Alight Motion choreography runs cleanly without double-shaking), and set transitionOut={type:"whip_zoom", durationFrames:12} between Drop scenes!
8. KINETIC_TYPO_SOLO: High-impact 3D kinetic typography with optional 3D perspective floor grid, red 3x3 tiles, RGB chromatic glitch, marquee, radar outro (props: layout [center_stack|staggered_diagonal|big_hook], visualStyle [editorial|neon_3d_grid|red_tiles|rgb_glitch_grid|ticker_rings|glow_particles|strobe_bw|radar_outro], hudCode?, marqueeText?, stickerAssetSlot?, words[]).
9. CODE_EDITOR_WINDOW: 3D macro VS Code typing editor with cursor-follow spring tracking, neon syntax highlighting, reflection, wavy red underlines, and terminal output (props: fileName, language [typescript|javascript|python|rust|tsx|json|bash], codeSnippet, codeSlot?, theme [dark|monokai|dracula], cameraMode [macro_3d|flat_window], typingSpeed, lineStartFrames?, highlightLines[], errorWords[], showTerminalOutput, terminalText?, terminalSlot?, terminalAtFrame?, tiltDeg).

STRICT BLUEPRINT RULES:
- version MUST be "1.0".
- meta: width=1080, height=1920 (or 1080x1080 for 1:1), fps=60, durationInFrames>=120, beatFrames MUST contain the exact dropBeatFrames (or beatFrames) from audio_analyzer!
- All hex colors MUST match ^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$.
- fontHeading and fontBody MUST be one of: "Plus Jakarta Sans", "Inter", "Syne", "Space Grotesk", "Playfair Display", "Montserrat", "Bricolage Grotesque", "JetBrains Mono", "Instrument Serif", "Poppins".
- All slotId and scene id MUST match ^[a-z0-9_]+$.
- Camera easing MUST be one of: linear, easeOut, easeInOut, expoOut, springSnappy, springSmooth.
- Shake preset MUST be one of: none, subtle_handheld, beat_punch, heavy_bass, glitch_jitter.
- Transition type MUST be one of: cut, cross_fade, whip_pan_left, whip_pan_right, whip_zoom, slide_up, flash_white, blur_dissolve, circular_iris (durationFrames 0..45).
- Every photoSlot/textSlot/assetSlot referenced in scenes MUST exist in editableSlots!
"""


def _has_real_gemini_key() -> bool:
    key = (settings.gemini_api_key or "").strip()
    return bool(key) and "your-gemini-api-key" not in key.lower()


TRANSIENT_BACKOFF_DELAYS: tuple[int, ...] = (3, 7, 15)


def _create_genai_client():
    from google import genai
    from google.genai import types

    if not _has_real_gemini_key():
        raise RuntimeError(
            "GEMINI_API_KEY belum dikonfigurasi di file .env. Isi API key Google Gemini terlebih dahulu."
        )
    # Disable hidden SDK retries (attempts=1) so our explicit 3s/7s/15s backoff + 4-model cascade logs transparently.
    return genai.Client(
        api_key=settings.gemini_api_key.strip(),
        http_options=types.HttpOptions(
            timeout=75_000,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


def _extract_error_code(exc: Exception) -> Optional[int]:
    code = getattr(exc, "code", None)
    if isinstance(code, int):
        return code
    err_str = str(exc)
    for candidate in (503, 429, 504, 404, 500, 400, 401, 403):
        if f"{candidate} " in err_str or f"'code': {candidate}" in err_str or f'"code": {candidate}' in err_str:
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

                # Retry with exponential backoff (3s, 7s, 15s) specifically for 503 / 429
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

                # Non-retryable model-level outage/404/504 -> switch immediately to next model in chain
                if _is_model_fallbackable_error(exc):
                    errors_by_model.append(f"{model_name} ({err_str[:140]})")
                    if model_idx < len(candidates):
                        print(
                            f"[gemini-ai] Model '{model_name}' unavailable ({code or 'error'}); "
                            f"otomatis beralih ke model #{model_idx + 1}: '{candidates[model_idx]}'",
                            flush=True,
                        )
                    break

                # Fatal auth / invalid request error (401/403/400): fail fast without masking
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


def _is_jj_style_request(
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
) -> bool:
    haystack = " ".join(
        [prompt_text or "", json.dumps(storyboard or {}, ensure_ascii=False)]
    ).lower()
    if any(k in haystack for k in ("jj", "jedag", "velocity", "bass drop", "timur", "alight motion")):
        return True
    if analysis is not None and analysis.drop_frame >= 60 and not any(
        k in haystack for k in ("vscode", "vs code", "coding", "rust", "lirik")
    ):
        return True
    return False


def _select_golden_examples(
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
) -> list[tuple[str, dict[str, Any]]]:
    haystack = " ".join(
        [prompt_text or "", json.dumps(storyboard or {}, ensure_ascii=False)]
    ).lower()

    chosen_files: list[str] = []
    if any(k in haystack for k in ("code", "coding", "vscode", "vs code", "rust", "python", "terminal")):
        chosen_files.append("lirik-vscode.golden.json")
    if any(k in haystack for k in ("jj", "jedag", "velocity", "beat", "timur", "foto", "photo")):
        chosen_files.append("jedag-jedug.golden.json")
        chosen_files.append("jj-timur-su-panas.golden.json")
    if any(k in haystack for k in ("lirik", "lyric", "lagu", "song", "vinyl", "phone", "editorial", "hp")):
        chosen_files.append("negoro-angin.golden.json")
    if (analysis and abs(analysis.width - analysis.height) < 80) or any(
        k in haystack for k in ("1:1", "square", "glitch", "kinetic", "amv")
    ):
        chosen_files.append("lirik-video.golden.json")

    if not chosen_files:
        chosen_files = ["negoro-angin.golden.json", "jedag-jedug.golden.json"]

    deduped: list[str] = []
    for f in chosen_files:
        if f not in deduped:
            deduped.append(f)

    result: list[tuple[str, dict[str, Any]]] = []
    for fname in deduped[:1]:
        path = EXAMPLES_DIR / fname
        if path.is_file():
            result.append((fname, json.loads(path.read_text(encoding="utf-8"))))
    return result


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


def bind_user_assets_and_sanitize(
    blueprint_data: dict[str, Any],
    user_assets: list[dict[str, Any]],
    *,
    reference_audio_url: Optional[str] = None,
    no_text: bool = False,
    analysis: Optional[MediaAnalysisResult] = None,
) -> MotionTemplateBlueprint:
    """Validate blueprint, bind user uploaded assets + extracted reference audio, enforce no-text if requested."""
    bp = MotionTemplateBlueprint.model_validate(_strip_nulls(blueprint_data))
    raw = bp.model_dump(mode="json", exclude_none=True)

    # 0. If user explicitly requested "tanpa teks / jangan tiru teks", strip all text/caption slots cleanly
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
            ):
                props.pop(text_key, None)
            if "words" in props and scene.get("module") != "KINETIC_TYPO_SOLO":
                props["words"] = []
            if "calloutWords" in props:
                props["calloutWords"] = []

    photos_assets = [a for a in user_assets if a.get("role") == "HERO_PHOTO"]
    audio_assets = [a for a in user_assets if a.get("role") == "AUDIO_TRACK"]
    role_assets = [
        a
        for a in user_assets
        if a.get("role") in ("DEVICE_FRAME", "STICKER", "LOGO", "BACKGROUND")
    ]

    # 1. Bind uploaded HERO_PHOTO assets into editableSlots.photos & sanitize dead URLs
    photo_slots = raw["editableSlots"].get("photos", [])
    photo_fallbacks = [
        VALID_DEFAULT_ASSETS["photo_1"],
        VALID_DEFAULT_ASSETS["photo_2"],
        VALID_DEFAULT_ASSETS["photo_3"],
        VALID_DEFAULT_ASSETS["editorial_photo"],
    ]
    for idx, slot in enumerate(photo_slots):
        if idx < len(photos_assets):
            slot["defaultUrl"] = photos_assets[idx]["public_url"]
        elif not _is_valid_media_url(slot.get("defaultUrl", "")):
            slot["defaultUrl"] = photo_fallbacks[idx % len(photo_fallbacks)]

    if len(photos_assets) > len(photo_slots):
        existing_ids = {s["slotId"] for s in photo_slots}
        for idx in range(len(photo_slots), len(photos_assets)):
            slot_id = f"user_photo_{idx + 1}"
            while slot_id in existing_ids:
                slot_id += "_x"
            existing_ids.add(slot_id)
            photo_slots.append(
                {
                    "slotId": slot_id,
                    "label": photos_assets[idx].get("original_name") or f"Foto {idx + 1}",
                    "defaultUrl": photos_assets[idx]["public_url"],
                    "aspectHint": "portrait",
                }
            )
    raw["editableSlots"]["photos"] = photo_slots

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

    # 3. Audio binding priority: User uploaded AUDIO_TRACK > Extracted Reference Video Audio > Valid default
    audio_slot = raw["editableSlots"].get("audio")
    if audio_assets:
        raw["editableSlots"]["audio"] = {
            "slotId": (audio_slot or {}).get("slotId") or "bg_audio",
            "label": (audio_slot or {}).get("label") or audio_assets[0].get("original_name") or "Audio Utama",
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

    # 4. Sync exact dropBeatFrames & BPM from audio_analyzer when present
    if analysis is not None:
        raw["meta"]["bpm"] = round(analysis.bpm, 1)
        if analysis.drop_beat_frames:
            raw["meta"]["beatFrames"] = analysis.drop_beat_frames

    # 5. Ensure contiguous timeline & exact durationInFrames coverage
    max_end = max(
        (s["startFrame"] + s["durationInFrames"] for s in raw["scenes"]),
        default=raw["meta"]["durationInFrames"],
    )
    if max_end > raw["meta"]["durationInFrames"]:
        raw["meta"]["durationInFrames"] = min(18000, max_end)

    return MotionTemplateBlueprint.model_validate(raw)


# =============================================================================
# Public Service Functions: Storyboard & Blueprint Generation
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
        "\nPENTING: User meminta TANPA TEKS — biarkan field `text_or_lyrics` kosong (\"\") pada semua scene!"
        if _wants_no_text(prompt_text)
        else ""
    )

    user_prompt = f"""
Kamu adalah Creative Director untuk OneRemo Motion Studio (Remotion 60fps).
Buat draf Storyboard ringkas per scene (WAJIB minimal 3 scene terpisah jika video Jedag-Jedug/JJ: Scene 1 Intro tenang sebelum bass drop, Scene 2 JJ Drop Part 1, Scene 3 JJ Drop Part 2/Outro) dalam Bahasa Indonesia.

Mode: {mode}
Prompt User: {prompt_text or "(tidak ada prompt tambahan)"}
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


def _generate_blueprint_sync(
    *,
    mode: str,
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
    user_assets: list[dict[str, Any]],
    video_path: Optional[Path] = None,
    reference_audio_url: Optional[str] = None,
) -> tuple[MotionTemplateBlueprint, str, str, str]:
    """Upload reference video via Gemini Files API (ACTIVE), generate & validate Blueprint with max 2x auto-repair. Zero dummy fallbacks."""
    from google.genai import types

    t_total = time.perf_counter()
    client = _create_genai_client()
    examples = _select_golden_examples(prompt_text, storyboard, analysis)
    examples_block = "\n\n".join(
        f"--- GOLDEN EXAMPLE: {fname} ---\n{json.dumps(data, ensure_ascii=False)}"
        for fname, data in examples
    )
    schema_json = json.dumps(
        _compact_json_schema(MotionTemplateBlueprint.model_json_schema()),
        ensure_ascii=False,
        separators=(",", ":"),
    )

    assets_payload = [
        {
            "id": str(a.get("id")),
            "role": a.get("role"),
            "original_name": a.get("original_name"),
            "public_url": a.get("public_url"),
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
    jj_multi_scene_required = _is_jj_style_request(prompt_text, storyboard, analysis)

    drop_frame = analysis.drop_frame if analysis is not None else 240
    total_frames = analysis.duration_in_frames if analysis is not None else 720
    mid_drop_frame = drop_frame + max(90, (total_frames - drop_frame) // 2)
    if analysis is not None and analysis.drop_beat_frames:
        # Snap mid_drop_frame to an actual beat near the midpoint of the drop section
        mid_drop_frame = min(
            analysis.drop_beat_frames,
            key=lambda bf: abs(bf - mid_drop_frame),
        )
        if mid_drop_frame <= drop_frame + 30 or mid_drop_frame >= total_frames - 30:
            mid_drop_frame = drop_frame + max(60, (total_frames - drop_frame) // 2)

    jj_hard_rules = ""
    if jj_multi_scene_required:
        jj_hard_rules = f"""
ATURAN KERAS MULTI-SCENE JEDAG-JEDUG (WAJIB DIPATUHI — PELANGGARAN AKAN DITOLAK):
1. DILARANG KERAS menggabungkan seluruh video JJ ke dalam 1 scene tunggal! Wajib minimal 3 scene terpisah yang berurutan menyambung rapat tanpa celah (total tepat {total_frames} frame):
   - Scene 1 (Intro / Build-up, startFrame=0, durationInFrames={drop_frame}):
     * Menampilkan Foto 1 secara TENANG sebelum bass drop (`dropFrame={drop_frame}`).
     * WAJIB `camera.shakePreset = "none"`, `zoomFrom: 1.0`, `zoomTo: 1.07`, `easing: "easeOut"`.
     * Pada `PHOTO_VELOCITY_CUT`: WAJIB `photoSlots: ["photo_1"]`, `cutFrames: [0]`, `flashOnCut: false`, `directionalBlur: false`, `dropStartFrame: {drop_frame + 60}` (TIDAK BOLEH ADA JJ/SHAKE SEBELUM `dropFrame`!).
     * `transitionOut: {{"type": "whip_zoom", "durationFrames": 12}}`.
   - Scene 2 (JJ Drop Part 1, startFrame={drop_frame}, durationInFrames={mid_drop_frame - drop_frame}):
     * Menampilkan Foto 2 dengan JJ aktif tepat mulai dari bass drop (`dropFrame={drop_frame}`).
     * Pada `PHOTO_VELOCITY_CUT`: `photoSlots: ["photo_2"]`, `cutFrames: [0]`, `dropStartFrame: 0`, `flashOnCut: true`, `directionalBlur: true`, `jjStyle: "capcut_sway"` (atau `"timur_flip"` jika referensi memakai mirror flip), `camera.shakePreset: "none"`.
     * `transitionOut: {{"type": "whip_zoom", "durationFrames": 12}}`.
   - Scene 3 (JJ Drop Part 2 / Climax, startFrame={mid_drop_frame}, durationInFrames={total_frames - mid_drop_frame}):
     * Menampilkan Foto 3 dengan JJ aktif sampai akhir.
     * Pada `PHOTO_VELOCITY_CUT`: `photoSlots: ["photo_3"]`, `cutFrames: [0]`, `dropStartFrame: 0`, `flashOnCut: true`, `directionalBlur: true`, `camera.shakePreset: "none"`.
     * `transitionOut: {{"type": "cut", "durationFrames": 0}}`.
2. Masukkan `beatFrames` di `meta.beatFrames` persis menggunakan `dropBeatFrames` dari hasil `audio_analyzer`!
3. Pastikan `editableSlots.photos` memiliki minimal 3 slot (`photo_1`, `photo_2`, `photo_3`) dan bila user mengunggah foto, ikatkan URL aset user ke slot tersebut.
"""

    no_text_rule = (
        "\nATURAN KERAS TANPA TEKS: User meminta TANPA TEKS / JANGAN TIRU TEKS! "
        "WAJIB kosongkan `editableSlots.texts = []`, JANGAN isi `overlayCaptionSlot`, `secondaryCaptionSlot`, `stickerLines`, `words`, atau teks dummy apa pun!\n"
        if no_text_requested
        else ""
    )

    base_instruction = f"""
Kamu adalah Senior Motion Graphics Architect untuk OneRemo (Remotion 60fps).
Tugasmu: menghasilkan 1 objek JSON valid yang 100% mematuhi MotionTemplateBlueprint JSON Schema.

INPUT USER:
- Mode: {mode}
- Prompt: {prompt_text or "(ikuti gaya, ritme bass drop, dan struktur dari video referensi)"}
- Storyboard disetujui user: {storyboard_block}
- Hasil Analisis Video & Bass Drop (FFmpeg + PySceneDetect + librosa): {analysis_block}
- Aset Upload User (WAJIB dipakai di editableSlots jika tersedia): {json.dumps(assets_payload, ensure_ascii=False)}
- URL Audio Asli Video Referensi: {reference_audio_url or "null"}

{jj_hard_rules}
{no_text_rule}
{SCENE_CATALOG_SUMMARY}

GOLDEN EXAMPLES (Referensi presisi schema & timing 60fps — ingat: untuk JJ WAJIB split menjadi minimal 3 scene terpisah sesuai aturan di atas, BUKAN 1 scene tunggal!):
{examples_block}

STRICT JSON SCHEMA (WAJIB 100% VALID, extra=forbid):
{schema_json}

PENTING:
1. Keluarkan HANYA objek JSON valid tanpa markdown fence atau penjelasan teks.
2. Pastikan semua scene berurutan rapat mulai `startFrame: 0`, tanpa celah.
3. Jangan sertakan properti bernilai null — hilangkan key opsional yang tidak digunakan.
""".strip()

    uploaded_file = None
    compressed_proxy_path: Optional[Path] = None
    contents: list[Any] = []
    model_used = settings.gemini_model

    try:
        # ALWAYS compress reference video (<=480p, 15fps, no audio) before uploading via Gemini Files API
        if video_path is not None and video_path.is_file():
            compressed_proxy_path = compress_video_for_gemini(video_path)
            t_up = time.perf_counter()
            print(
                f"[gemini-ai] Uploading compressed proxy to Gemini Files API: "
                f"{compressed_proxy_path.name} ({compressed_proxy_path.stat().st_size / (1024 * 1024):.2f} MB)...",
                flush=True,
            )
            uploaded_file = client.files.upload(file=str(compressed_proxy_path))
            for poll_i in range(60):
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
            contents.append(uploaded_file)

        contents.append(base_instruction)

        last_raw_text = ""
        last_error_text = ""
        max_repair_attempts = 2

        for attempt in range(max_repair_attempts + 1):
            if attempt == 0:
                call_contents = contents
            else:
                print(
                    f"[gemini-ai] Auto-repair attempt {attempt}/{max_repair_attempts}...",
                    flush=True,
                )
                repair_prompt = f"""
JSON Blueprint sebelumnya GAGAL validasi!
Perbaiki SEMUA error berikut dan keluarkan HANYA objek JSON lengkap yang 100% valid (tanpa extra fields, tanpa nilai null):

VALIDATION ERRORS:
{last_error_text}

PREVIOUS INVALID JSON:
{last_raw_text[:28000]}
""".strip()
                call_contents = [base_instruction, repair_prompt]

            response, model_used = _call_gemini_transparent(
                client,
                contents=call_contents,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.3 if attempt == 0 else 0.12,
                    thinking_config=types.ThinkingConfig(thinking_budget=2048),
                ),
            )
            last_raw_text = response.text or ""

            try:
                parsed_json = _extract_json_object(last_raw_text)
                validated = bind_user_assets_and_sanitize(
                    parsed_json,
                    user_assets,
                    reference_audio_url=reference_audio_url,
                    no_text=no_text_requested,
                    analysis=analysis,
                )

                # Enforce strict multi-scene rule for JJ requests (trigger auto-repair if < 3 scenes!)
                if jj_multi_scene_required and len(validated.scenes) < 3:
                    raise ValueError(
                        f"Blueprint JJ wajib memiliki minimal 3 scene terpisah (Scene 1 Intro tenang 0..{drop_frame}, "
                        f"Scene 2 JJ Drop Part 1 {drop_frame}..{mid_drop_frame}, Scene 3 JJ Drop Part 2 {mid_drop_frame}..{total_frames}), "
                        f"tetapi hanya ditemukan {len(validated.scenes)} scene."
                    )

                modules_used = {s.module for s in validated.scenes}
                if "PHOTO_VELOCITY_CUT" in modules_used:
                    category = "VELOCITY"
                elif "CODE_EDITOR_WINDOW" in modules_used:
                    category = "SHOWCASE"
                elif "SYNCED_LYRICS_VIEW" in modules_used or "KINETIC_TYPO_SOLO" in modules_used:
                    category = "LYRICS"
                else:
                    category = "SHOWCASE"

                description = (
                    (storyboard or {}).get("style_summary")
                    or (prompt_text or f"AI-generated {validated.meta.title} ({len(validated.scenes)} scenes, 60fps)")
                )[:500]

                print(
                    f"[gemini-ai] Blueprint VALID in {time.perf_counter() - t_total:.2f}s | "
                    f"model={model_used} | scenes={len(validated.scenes)} ({[s.module for s in validated.scenes]}) | "
                    f"duration={validated.meta.durationInFrames}f | audio={validated.editableSlots.audio.defaultUrl if validated.editableSlots.audio else 'none'}",
                    flush=True,
                )
                return validated, category, description, model_used

            except (ValidationError, json.JSONDecodeError, ValueError) as exc:
                last_error_text = str(exc)
                print(
                    f"[gemini-ai] Validation failed (attempt {attempt}): {last_error_text[:280]}",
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


async def generate_blueprint_from_ai(
    *,
    mode: str,
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
    user_assets: list[dict[str, Any]],
    video_path: Optional[Path] = None,
    reference_audio_url: Optional[str] = None,
) -> tuple[MotionTemplateBlueprint, str, str, str]:
    return await asyncio.to_thread(
        _generate_blueprint_sync,
        mode=mode,
        prompt_text=prompt_text,
        storyboard=storyboard,
        analysis=analysis,
        user_assets=user_assets,
        video_path=video_path,
        reference_audio_url=reference_audio_url,
    )
