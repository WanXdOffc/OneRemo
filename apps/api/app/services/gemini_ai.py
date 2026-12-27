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
# Scene Module Catalog & Golden Examples Selector
# =============================================================================

SCENE_CATALOG_SUMMARY = """
Available Remotion Scene Modules (60fps, physics-driven, zero raw jitter):
1. DEVICE_CAMERA_INTRO: Realistic 3D smartphone camera lenses intro zooming into lens (props: brandStyle [generic_pro|minimal_dark], lensCount 2-4, zoomIntoLens, headlineSlot?, deviceFrameAssetSlot?).
2. PHONE_MOCKUP_STAGE: Tilted smartphone stage with Dynamic Island + photo slot + kinetic callout words (props: photoSlot, deviceFrameAssetSlot?, stickerAssetSlot?, phoneTiltDeg, dynamicIslandTitle?, dynamicIslandArtist?, showMusicIsland, calloutWords[]).
3. SYNCED_LYRICS_VIEW: Apple Music / Spotify synced lyrics scroll (props: lines[{text, atFrame, highlight?}], align [left|center], activeColor, inactiveOpacity, blurInactive, songTitleSlot?, artistSlot?).
4. VINYL_TURNTABLE: Spinning vinyl record with album cover + kinetic words (props: coverPhotoSlot, stickerAssetSlot?, spinSpeedRpm, showTonearm, words[]).
5. RIBBON_PATH_TYPOGRAPHY: Flowing SVG ribbon wave curves + flying paper plane + kinetic words (props: ribbonStyle [dual_edge_waves|diagonal_flow|minimal_lines], showFlightCue, flightCueDirection, words[]).
6. MUSIC_PLAYER_OUTRO: Tilted frosted glass music player card outro (props: coverPhotoSlot, titleSlot, subtitleSlot, playerTintColor, tiltDeg, displayElapsed?, displayRemaining?).
7. PHOTO_VELOCITY_CUT: Beat-synced Jedag-Jedug (JJ) photo showcase wrapped in 3x3 mirrored MotionTile (props: photoSlots[], cutFrames[], flashOnCut, zoomPunchScale 1.0..1.6, motionBlurStrength 0..1, captionSlot?, captionLine2Slot?, captionStyle [badge|tiktok_bars|tiktok_pills], stickerLines?, watermarkSlot?, jjStyle [capcut_sway|timur_flip|classic], dropStartFrame?, outroStartFrame?, outroBgColor?).
8. KINETIC_TYPO_SOLO: High-impact 3D kinetic typography with optional 3D perspective floor grid, red 3x3 tiles, RGB chromatic glitch, marquee, radar outro (props: layout [center_stack|staggered_diagonal|big_hook], visualStyle [editorial|neon_3d_grid|red_tiles|rgb_glitch_grid|ticker_rings|glow_particles|strobe_bw|radar_outro], hudCode?, marqueeText?, stickerAssetSlot?, words[]).
9. CODE_EDITOR_WINDOW: 3D macro VS Code typing editor with cursor-follow spring tracking, neon syntax highlighting, reflection, wavy red underlines, and terminal output (props: fileName, language [typescript|javascript|python|rust|tsx|json|bash], codeSnippet, codeSlot?, theme [dark|monokai|dracula], cameraMode [macro_3d|flat_window], typingSpeed, lineStartFrames?, highlightLines[], errorWords[], showTerminalOutput, terminalText?, terminalSlot?, terminalAtFrame?, tiltDeg).

STRICT BLUEPRINT RULES:
- version MUST be "1.0".
- meta: width=1080, height=1920 (or 1080x1080 for 1:1), fps=60, durationInFrames>=120.
- All hex colors MUST match ^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$.
- fontHeading and fontBody MUST be one of: "Plus Jakarta Sans", "Inter", "Syne", "Space Grotesk", "Playfair Display", "Montserrat", "Bricolage Grotesque", "JetBrains Mono", "Instrument Serif", "Poppins".
- All slotId and scene id MUST match ^[a-z0-9_]+$ (lowercase alphanumeric + underscores only).
- Camera easing MUST be one of: linear, easeOut, easeInOut, expoOut, springSnappy, springSmooth.
- Shake preset MUST be one of: none, subtle_handheld, beat_punch, heavy_bass, glitch_jitter.
- Transition type MUST be one of: cut, cross_fade, whip_pan_left, whip_pan_right, whip_zoom, slide_up, flash_white, blur_dissolve, circular_iris (durationFrames 0..45).
- Every photoSlot/textSlot/assetSlot referenced in scenes MUST exist in editableSlots!
- For any non-user-uploaded media URLs, ONLY use valid local defaults: /defaults/negoro-angin/photo-main.jpg, /defaults/negoro-angin/album-cover.jpg, /defaults/jedag-jedug/photo-1.png, /defaults/jedag-jedug/photo-2.png, /defaults/jedag-jedug/photo-3.png, /defaults/assets/oneremo-logo.svg, /defaults/negoro-angin/audio.mp3, /defaults/jedag-jedug/audio.mp3, /defaults/lirik-vscode/audio.mp3.
"""


def _has_real_gemini_key() -> bool:
    key = (settings.gemini_api_key or "").strip()
    return bool(key) and "your-gemini-api-key" not in key.lower()


_RESOLVED_MODEL: Optional[str] = None
FALLBACK_GEMINI_MODELS = ("gemini-2.5-flash", "gemini-3.8-flash", "gemini-3.5-flash")


def _generate_with_fallback(client: Any, *, contents: Any, config: Any) -> Any:
    """Call Gemini generate_content with automatic fallback on 404/503/504."""
    global _RESOLVED_MODEL
    candidates: list[str] = []
    if _RESOLVED_MODEL:
        candidates.append(_RESOLVED_MODEL)
    configured = (settings.gemini_model or "").strip()
    if configured and configured not in candidates:
        candidates.append(configured)
    for fb in FALLBACK_GEMINI_MODELS:
        if fb not in candidates:
            candidates.append(fb)

    last_exc: Optional[Exception] = None
    for model_name in candidates:
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            _RESOLVED_MODEL = model_name
            return resp
        except Exception as exc:
            err_str = str(exc)
            retryable = any(
                marker in err_str
                for marker in (
                    "404",
                    "NOT_FOUND",
                    "no longer available",
                    "503",
                    "UNAVAILABLE",
                    "504",
                    "DEADLINE_EXCEEDED",
                )
            )
            if retryable:
                last_exc = exc
                continue
            raise

    if last_exc is not None:
        raise last_exc
    raise RuntimeError("Tidak ada model Gemini yang tersedia.")


def _create_genai_client():
    from google import genai
    from google.genai import types

    if not _has_real_gemini_key():
        raise RuntimeError(
            "GEMINI_API_KEY belum dikonfigurasi di file .env. Isi API key Google Gemini terlebih dahulu."
        )
    return genai.Client(
        api_key=settings.gemini_api_key.strip(),
        http_options=types.HttpOptions(timeout=75_000),
    )


def _select_golden_examples(
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
) -> list[tuple[str, dict[str, Any]]]:
    haystack = " ".join(
        [
            prompt_text or "",
            json.dumps(storyboard or {}, ensure_ascii=False),
        ]
    ).lower()

    chosen_files: list[str] = []
    if any(k in haystack for k in ("code", "coding", "vscode", "vs code", "rust", "python", "terminal", "program")):
        chosen_files.append("lirik-vscode.golden.json")
    if any(k in haystack for k in ("jj", "jedag", "velocity", "beat", "timur", "foto", "photo")):
        chosen_files.append("jedag-jedug.golden.json")
    if any(k in haystack for k in ("lirik", "lyric", "lagu", "song", "vinyl", "phone", "editorial", "hp")):
        chosen_files.append("negoro-angin.golden.json")
    if (analysis and abs(analysis.width - analysis.height) < 80) or any(
        k in haystack for k in ("1:1", "square", "glitch", "kinetic", "amv")
    ):
        chosen_files.append("lirik-video.golden.json")

    if not chosen_files:
        chosen_files = ["negoro-angin.golden.json", "lirik-vscode.golden.json"]
    elif len(chosen_files) == 1:
        fallback = (
            "negoro-angin.golden.json"
            if chosen_files[0] != "negoro-angin.golden.json"
            else "jedag-jedug.golden.json"
        )
        chosen_files.append(fallback)

    result: list[tuple[str, dict[str, Any]]] = []
    for fname in chosen_files[:2]:
        path = EXAMPLES_DIR / fname
        if path.is_file():
            result.append((fname, json.loads(path.read_text(encoding="utf-8"))))
    return result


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
) -> MotionTemplateBlueprint:
    """Ensure uploaded user assets are bound to editableSlots and all media URLs resolve cleanly."""
    bp = MotionTemplateBlueprint.model_validate(_strip_nulls(blueprint_data))
    raw = bp.model_dump(mode="json", exclude_none=True)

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

    # Append any extra uploaded HERO_PHOTO not yet bound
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
                    "label": photos_assets[idx].get("original_name") or f"Foto User {idx + 1}",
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

    # 3. Bind uploaded AUDIO_TRACK or sanitize audio URL
    audio_slot = raw["editableSlots"].get("audio")
    if audio_assets:
        raw["editableSlots"]["audio"] = {
            "defaultUrl": audio_assets[0]["public_url"],
            "startFromSec": (audio_slot or {}).get("startFromSec", 0),
            "volume": (audio_slot or {}).get("volume", 1),
        }
    elif audio_slot and not _is_valid_media_url(audio_slot.get("defaultUrl", "")):
        # Pick sensible default audio matching scene modules
        has_code = any(s.get("module") == "CODE_EDITOR_WINDOW" for s in raw["scenes"])
        has_jj = any(s.get("module") == "PHOTO_VELOCITY_CUT" for s in raw["scenes"])
        audio_slot["defaultUrl"] = (
            VALID_DEFAULT_ASSETS["audio_vscode"]
            if has_code
            else VALID_DEFAULT_ASSETS["audio_jj"]
            if has_jj
            else VALID_DEFAULT_ASSETS["audio_editorial"]
        )

    # 4. Ensure total duration covers the end of the last scene cleanly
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

    user_prompt = f"""
Kamu adalah Creative Director untuk OneRemo Motion Studio (Remotion 60fps).
Buat draf Storyboard ringkas per scene (2 sampai 5 scene, total durasi 10-20 detik) dalam Bahasa Indonesia untuk disetujui user sebelum dikonversi menjadi Blueprint JSON.

Mode: {mode}
Prompt User: {prompt_text or "(tidak ada prompt tambahan)"}
Link/Referensi Video: {tiktok_url or "(tidak ada)"}
Aset yang diupload user: {assets_desc}

{SCENE_CATALOG_SUMMARY}

Pilih kombinasi Scene Module yang paling cocok dengan keinginan user (misal untuk video coding + lirik gunakan CODE_EDITOR_WINDOW dan SYNCED_LYRICS_VIEW / KINETIC_TYPO_SOLO; untuk jedag-jedug gunakan PHOTO_VELOCITY_CUT; untuk editorial gunakan DEVICE_CAMERA_INTRO / PHONE_MOCKUP_STAGE / VINYL_TURNTABLE / MUSIC_PLAYER_OUTRO).
Kembalikan JSON sesuai schema StoryboardDraft.
""".strip()

    response = _generate_with_fallback(
        client,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=StoryboardDraft,
            temperature=0.7,
        ),
    )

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
) -> tuple[MotionTemplateBlueprint, str, str]:
    """Generate & validate MotionTemplateBlueprint with up to 2 Pydantic auto-repair attempts."""
    from google.genai import types

    client = _create_genai_client()
    examples = _select_golden_examples(prompt_text, storyboard, analysis)
    examples_block = "\n\n".join(
        f"--- GOLDEN EXAMPLE: {fname} ---\n{json.dumps(data, ensure_ascii=False)}"
        for fname, data in examples
    )

    schema_json = json.dumps(
        MotionTemplateBlueprint.model_json_schema(), ensure_ascii=False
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

    base_instruction = f"""
Kamu adalah Senior Motion Graphics Architect untuk OneRemo (Remotion 60fps).
Tugasmu: menghasilkan 1 JSON valid yang 100% mematuhi MotionTemplateBlueprint JSON Schema di bawah ini.

INPUT USER:
- Mode: {mode}
- Prompt: {prompt_text or "(ikuti gaya, ritme, dan struktur dari video referensi)"}
- Storyboard disetujui user: {storyboard_block}
- Hasil Analisis Video/Audio (FFmpeg + PySceneDetect + librosa): {analysis_block}
- Aset Upload User (WAJIB dipakai di editableSlots jika tersedia): {json.dumps(assets_payload, ensure_ascii=False)}

{SCENE_CATALOG_SUMMARY}

GOLDEN EXAMPLES (Pelajari presisi timing 60fps, kurva kamera, dan gaya penulisan props-nya):
{examples_block}

STRICT JSON SCHEMA (WAJIB 100% VALID, JANGAN TAMBAH FIELD TAK DIKENAL):
{schema_json}

PENTING:
1. Keluarkan HANYA objek JSON valid tanpa markdown fence atau penjelasan teks.
2. Pastikan semua scene berurutan rapi (startFrame scene 0 adalah 0, scene berikutnya menyambung persis di startFrame + durationInFrames scene sebelumnya).
3. Pastikan meta.durationInFrames sama dengan akhir scene terakhir (minimal 180 frame / 3 detik, ideal 360-900 frame / 6-15 detik jika tanpa video referensi, atau cocok dengan durasi video referensi bila ada).
4. Untuk setiap slotId yang dipakai di props scene (photoSlot, titleSlot, subtitleSlot, captionSlot, codeSlot, deviceFrameAssetSlot, stickerAssetSlot, coverPhotoSlot, dll), WAJIB didefinisikan di editableSlots!
5. Jangan sertakan properti bernilai null — hilangkan key opsional yang tidak digunakan.
""".strip()

    uploaded_file = None
    contents: list[Any] = []

    try:
        if video_path is not None and video_path.is_file():
            file_size = video_path.stat().st_size
            if file_size <= 16 * 1024 * 1024:
                contents.append(
                    types.Part.from_bytes(
                        data=video_path.read_bytes(),
                        mime_type="video/mp4",
                    )
                )
            else:
                uploaded_file = client.files.upload(file=str(video_path))
                # Wait up to 45s for Gemini File API processing
                for _ in range(30):
                    state = getattr(uploaded_file.state, "name", str(uploaded_file.state))
                    if state == "ACTIVE":
                        break
                    if state == "FAILED":
                        raise RuntimeError("Gemini File API gagal memproses video referensi.")
                    time.sleep(1.5)
                    uploaded_file = client.files.get(name=uploaded_file.name)
                contents.append(uploaded_file)

        contents.append(base_instruction)

        last_raw_text = ""
        last_error_text = ""
        max_repair_attempts = 2

        for attempt in range(max_repair_attempts + 1):
            if attempt == 0:
                call_contents = contents
            else:
                repair_prompt = f"""
JSON Blueprint yang kamu hasilkan sebelumnya GAGAL validasi Pydantic!
Perbaiki SEMUA error berikut dan keluarkan HANYA objek JSON lengkap yang 100% valid terhadap schema (tanpa field tambahan / extra forbidden, tanpa nilai null):

PYDANTIC ERRORS:
{last_error_text}

PREVIOUS INVALID JSON:
{last_raw_text[:24000]}
""".strip()
                call_contents = [base_instruction, repair_prompt]

            response = _generate_with_fallback(
                client,
                contents=call_contents,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.35 if attempt == 0 else 0.15,
                ),
            )
            last_raw_text = response.text or ""

            try:
                parsed_json = _extract_json_object(last_raw_text)
                validated = bind_user_assets_and_sanitize(parsed_json, user_assets)
                # Determine clean category & description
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
                return validated, category, description
            except (ValidationError, json.JSONDecodeError, ValueError) as exc:
                last_error_text = str(exc)
                if attempt >= max_repair_attempts:
                    raise RuntimeError(
                        f"Blueprint gagal validasi Pydantic setelah {max_repair_attempts}x auto-repair: {last_error_text[:600]}"
                    ) from exc

        raise RuntimeError("Gagal menghasilkan Blueprint JSON dari Gemini.")
    finally:
        if uploaded_file is not None:
            try:
                client.files.delete(name=uploaded_file.name)
            except Exception:
                pass


async def generate_blueprint_from_ai(
    *,
    mode: str,
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
    analysis: Optional[MediaAnalysisResult],
    user_assets: list[dict[str, Any]],
    video_path: Optional[Path] = None,
) -> tuple[MotionTemplateBlueprint, str, str]:
    return await asyncio.to_thread(
        _generate_blueprint_sync,
        mode=mode,
        prompt_text=prompt_text,
        storyboard=storyboard,
        analysis=analysis,
        user_assets=user_assets,
        video_path=video_path,
    )
