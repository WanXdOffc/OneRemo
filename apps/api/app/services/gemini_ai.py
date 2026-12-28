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
    styleHint: Literal[
        "pill_tag",
        "serif_center",
        "kinetic_bold",
        "code_line",
        "caption_bar",
        "lyric_line",
    ] = "pill_tag"


class VisionObservation(BaseModel):
    primaryStyle: Literal[
        "SCRAPBOOK_COLLAGE",
        "EDITORIAL_PHONE_VINYL",
        "JJ_VELOCITY",
        "VSCODE_MACRO",
        "KINETIC_LYRICS_3D",
        "MINIMAL_TYPOGRAPHY",
        "MIXED_MOTION",
    ]
    colorPalette: VisionColorPalette
    scenesObserved: list[ObservedScene] = Field(min_length=1, max_length=15)
    onScreenTexts: list[ObservedText] = Field(default_factory=list)
    moodSummary: str = Field(default="", max_length=400)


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
# Complete 12-Module Scene Catalog
# =============================================================================

SCENE_CATALOG_SUMMARY = """
Available Remotion Scene Modules (60fps, physics-driven, pick ONLY modules that genuinely match the reference visual style):

A. AESTHETIC SCRAPBOOK / POLAROID / POETIC MOTION MODULES:
1. SCRAPBOOK_COLLAGE_JOURNEY: Warm textured paper/linen/kraft 2D virtual canvas (2200x2200) with sequential lyric stops connected by an animated hand-drawn SVG curve, soft paper pill tags, vintage cutouts/washi tape, optional mini pinned photos, smooth camera glide stop-to-stop + zoom-out finale.
   props: { paperStyle [warm_cream|linen_beige|vintage_kraft|charcoal_paper], photoSlots[], stickerAssetSlots[], wordSlotIds?[], lineColor (#hex), pillBgColor (#hex), pillTextColor (#hex), showZoomOutFinale (bool), words[{text, atFrame, endFrame?, highlight, tiltDeg, animation, showWaveform}] }
2. POLAROID_TABLE_SHOWCASE: Warm wood/linen/dark desk gallery with 1–6 realistic white-bordered Polaroid photo cards (staggered spring entrance, gentle float, slow calm zoom-out, NO harsh shake), optional classic Center Frame (centerPhotoSlot or centerTitleSlot + centerSubtitleSlot), animated warm window sunlight glare.
   props: { surfaceStyle [wood_warm|linen_light|dark_desk], photoSlots[1..6], centerPhotoSlot?, centerTitleSlot?, centerSubtitleSlot?, polaroidCaptions[], sunlightIntensity (0..1) }
3. SUNLIT_MINIMAL_TYPO: Serene wall/paper outro or poetic lyrics scene with drifting diagonal window blinds shadow (gobo blur) + warm sunlight tint + centered refined Serif typography entering with soft defocus-to-sharp blur reveal and slow continuous zoom-out.
   props: { surfaceStyle [warm_wall|cream_paper|soft_charcoal], blindsAngleDeg (-45..45), sunlightTint (#hex), textSlot?, wordSlotIds?[], words[] }

B. EDITORIAL / PHONE / VINYL / LYRICS MODULES:
4. DEVICE_CAMERA_INTRO: 3D smartphone camera lenses intro zooming into lens.
   props: { deviceAssetSlot, lensGlint, zoomIntoLensAtEnd, words[min 1] }
5. PHONE_MOCKUP_STAGE: Tilted smartphone stage with Dynamic Island + photo slot + timed words.
   props: { deviceAssetSlot?, photoSlot, showDynamicIsland, initialTiltDeg, slideDownAtFrame?, words[] }
6. SYNCED_LYRICS_VIEW: Apple Music / Spotify synced lyrics scroll.
   props: { coverPhotoSlot, songTitleSlot, tiltDeg, lines[{text, startFrame, endFrame, isFocusLine}] }
7. VINYL_TURNTABLE: Spinning vinyl record + album sleeve + timed words.
   props: { sleevePhotoSlot, centerLabelPhotoSlot, songTitleSlot, showTonearm, spinRpm, accentUnderline, words[] }
8. RIBBON_PATH_TYPOGRAPHY: Flowing SVG ribbon wave curves + flying paper plane + timed words.
   props: { ribbonStyle [dual_edge_waves|diagonal_flow|minimal_lines], pathAssetSlot?, flightCues?[], words[min 1] }
9. MUSIC_PLAYER_OUTRO: Tilted frosted glass music player outro card.
   props: { deviceAssetSlot?, coverPhotoSlot, songTitleSlot, subtitleSlot, playerTintColor?, tiltDeg, displayElapsed, displayRemaining }

C. HIGH-ENERGY / VELOCITY / 3D TYPO / CODE MODULES:
10. PHOTO_VELOCITY_CUT: Beat-synced Jedag-Jedug (JJ) photo showcase with 3x3 mirrored MotionTile & Alight Motion beat punches. ONLY use this if the reference video or user prompt is genuinely Jedag-Jedug / fast beat velocity cuts!
    props: { photoSlots[min 1], cutFrames[min 1], flashOnCut, directionalBlur, overlayCaptionSlot?, secondaryCaptionSlot?, centerStickerAssetSlot?, watermarkSlot?, captionStyle [badge|tiktok_bars|tiktok_pills], jjStyle [capcut_sway|timur_flip|classic], introFlash, flipBeatStep, captionHideAtFrame?, dropStartFrame?, outroStartFrame?, outroBgColor, stickerLines? }
11. KINETIC_TYPO_SOLO: High-impact 3D kinetic typography with 3D perspective floor grid, red 3x3 tiles, RGB chromatic glitch, ticker rings, radar outro.
    props: { layout [center_stack|staggered_diagonal|big_hook], logoAssetSlot?, visualStyle [editorial|neon_3d_grid|red_tiles|rgb_glitch_grid|ticker_rings|glow_particles|strobe_bw|radar_outro], tickerText, hudLabel, echoSubtitle, showBottomWaveform, words[min 1] }
12. CODE_EDITOR_WINDOW: 3D macro VS Code typing editor with cursor-follow spring tracking & terminal output.
    props: { fileName, language, codeSnippet, theme [dark|monokai|dracula], typingSpeed, highlightLines[], showTerminalOutput, terminalText, tiltDeg, cameraMode [window|macro_follow], breadcrumb, errorTokens[], lineStartFrames?[] }

D. UI STORYTELLING, ANALOG FILM, PRINT & GREETING MODULES (PACK A):
13. IOS_CHAT_NOTIFICATION: Blurred background + bouncing typing indicator (`...` 20f prior) + glassmorphism chat bubbles/lockscreen notifications popping with spring & auto-scrolling upward.
    props: { bgPhotoSlot?, headerTitleSlot, style [imessage|whatsapp_dark|ios_lockscreen_notif], messages[{sender, text, textSlotId?, atFrame, isMe, timeLabel}] }
14. FILM_STRIP_ROLL: Authentic 35mm analog film strip (sprocket holes, `01A` monospace edge codes) gliding & pausing softly on each photo with slow zoom + celluloid sheen.
    props: { photoSlots[min 1], orientation [vertical|horizontal], filmStockLabel, words[], stopDurationFrames }
15. NEWSPAPER_MAGAZINE_COLLAGE: Editorial newspaper/magazine print layout with masthead, thin column rules, giant serif headline, SVG brush highlighter sweep, and monochrome-to-color photo reveal.
    props: { mastheadSlot, issueDateSlot, headlineSlot, photoSlots[min 1], words[], highlightColor (#hex), paperTone [newsprint_warm|editorial_white|dark_zine] }
16. NOTES_STORY_TYPING: Apple Notes / lined journal typing with blinking caret, hand-drawn SVG circle/underline/highlight emphasis, and optional mini taped photo.
    props: { dateHeaderSlot, titleSlot, photoSlot?, paperStyle [apple_notes_light|apple_notes_dark|lined_journal], lines[{text, textSlotId?, startFrame, endFrame, emphasis [none|circle_handdrawn|underline_handdrawn|highlight]}] }
17. SPOTIFY_WRAPPED_CARD: Fluid animated mesh gradient + 3D beveled glass card with diagonal specular sheen, animated stat count-up/progress bar, and bold Wrapped typography.
    props: { coverPhotoSlot, titleSlot, subtitleSlot, statNumberSlot?, statLabelSlot?, gradientColors[2..4], tiltDeg, words[] }
18. CELEBRATION_GREETING_STAGE: Versatile special-occasion greeting (holiday/birthday/anniversary/promo) with arch/oval/rounded/stamp photo frame, masked display title, and minimalist architectural vector ornaments.
    props: { badgeTopSlot, mainTitleSlot, subtitleSlot, photoSlots[1..4], frameShape [arch|oval|rounded_card|stamp_scallop], mood [warm_festive|minimal_luxury|pastel_playful] }
19. GLASS_ALBUM_SHOWCASE: 3D tilted frosted glass album card over adaptive photo-blurred color backdrop, micro-waveform, slowly rotating corner sticker/badge, and synced lyrics/quotes.
    props: { photoSlot, titleSlot, artistOrTagSlot, stickerAssetSlot?, words[], showWaveform }

E. ADVANCED JEDAG-JEDUG / VELOCITY, 3D KINETIC & VIRAL MOTION MODULES (PACK B):
20. JJ_MULTICAM_VELOCITY: Modular Alight Motion JJ velocity cut with 4 choreography patterns (`alight_4step`, `whip_bounce`, `pendulum_swing`, `zoom_pump`), 3x3 mirrored MotionTile, velocity-driven directional blur, peak exposure flash, RGB chromatic split on beat, and optional kinetic lyrics overlay.
    props: { photoSlots[min 1], cutFrames[min 1], choreography [alight_4step|whip_bounce|pendulum_swing|zoom_pump], flashIntensity (0..1), rgbSplitOnBeat (bool), blurIntensity (0..1), words[] }
21. SPLIT_SCREEN_BENTO_BEAT: Crisp multi-panel split/bento layout (2–4 photos) whose panel proportions elastically breathe & expand on `beatFrames` via spring physics + internal photo MotionTile zoom.
    props: { photoSlots[2..4], layout [split_vertical_2|split_horizontal_2|trio_asym|bento_4], animateOnBeat (bool), gapPx (0..40), words[] }
22. THREE_D_CARD_CAROUSEL: 3D `perspective: 1200px` photo card stage (`curved_arc`, `stacked_deck`, `tilted_fan`) with sharp front card, depth-blurred angled neighbors, elastic 3D swipe-flip switching, and slow camera orbit.
    props: { photoSlots[2..6], arrangement [curved_arc|stacked_deck|tilted_fan], switchEveryFrames (15..300), switchFrames?[], words[] }
23. KINETIC_3D_GRID_STAGE: Modular high-impact 3D kinetic typography stage with moving 3D perspective floor grid (`cyber_blue`, `aggressive_red`, `mono_obsidian`, `acid_lime`), optional 3D 3x3 red tiles, layered neon bloom text, fast background marquee ticker, RGB horizontal scanline glitch frames, and monospace micro-HUD.
    props: { gridMood [cyber_blue|aggressive_red|mono_obsidian|acid_lime], showFloorGrid (bool), showRedTiles3D (bool), marqueeText?, hudCode?, rgbGlitchFrames[], words[min 1] }
24. VHS_RETRO_CAMCORDER: Retro handycam viewfinder (`REC ●` blink, live running timecode, battery & zoom bar, corner dateStamp), deterministic horizontal VHS tracking glitch band, soft RGB fringe, and organic handheld drift + beat micro-bump.
    props: { photoSlots[min 1], cutFrames[min 1], dateStamp, camLabel, showRecBlink (bool), trackingGlitchIntensity (0..1), words[] }
25. MANGA_HALFTONE_PANEL: Bold angled comic/manga panels (1–3 photos) with thick ink frames, radial halftone dot overlay, beat-pulsing SVG radial action speedlines, and bold impact typography (`Anton`).
    props: { photoSlots[1..3], panelAngleDeg (-25..25), accentColor (#hex), showSpeedlines (bool), words[] }
26. AUDIO_SPECTRUM_STAGE: Music/lyric/outro stage with deterministic 60fps audio spectrum visualizer (`circular_radar`, `mirror_bars`, `minimal_wave`, `orbit_rings`) synced to `beatFrames`, optional circular cover photo pulsing on beat, track title, and kinetic lyrics.
    props: { centerPhotoSlot?, titleSlot?, visualizerType [circular_radar|mirror_bars|minimal_wave|orbit_rings], accentColor (#hex), words[] }

STRICT BLUEPRINT RULES:
- version MUST be "1.0".
- meta: width MUST be 1080 or 1920; height MUST be 1920, 1080, or 1350; fps MUST be 60; durationInFrames between 60 and 7200.
- All hex colors MUST match ^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$.
- fontHeading and fontBody MUST be one of 32 curated Google Fonts:
  * Serif: "Playfair Display", "Instrument Serif", "Cormorant Garamond", "DM Serif Display", "Bodoni Moda"
  * Clean Sans: "Plus Jakarta Sans", "Inter", "DM Sans", "Outfit", "Manrope", "Poppins"
  * Bold Display: "Syne", "Space Grotesk", "Bricolage Grotesque", "Unbounded", "Anton", "Bebas Neue", "Oswald", "Archivo Black", "Montserrat"
  * Handwritten/Scrapbook: "Caveat", "Reenie Beanie", "Shadows Into Light", "Homemade Apple", "Dancing Script", "Satisfy"
  * Tech/Mono: "JetBrains Mono", "Space Mono", "Fira Code", "Orbitron", "Silkscreen", "VT323"
- All slotId and scene id MUST match ^[a-z0-9_]+$.
- Camera easing: linear, easeOut, easeInOut, expoOut, springSnappy, springSmooth.
- Shake preset: none, subtle_handheld, dreamy_float, beat_punch, alight_bounce, heavy_bass, glitch_jitter, impact_micro, orbit_tilt. (For scrapbook/polaroid/sunlit/editorial calm scenes, use "none" or "dreamy_float"!)
- Transition type: cut, cross_fade, whip_pan_left, whip_pan_right, whip_zoom, whip_spin, slide_up, flash_white, blur_dissolve, warm_sunlight_flare, circular_iris, film_burn, paper_fold, glitch_tear, shutter_slice (durationFrames 0..60).
- Text animation presets: spring_pop, slide_mask_up, slide_mask_down, word_highlight, typewriter, blur_reveal, tilt_slam, char_stagger_3d, kinetic_stretch, rgb_glitch_in, highlighter_sweep, wave_bounce, fade_tracking_expand, karaoke_fill.
- Text visual styles (`textStyle`): solid, stroke_outline, neon_bloom, paper_pill, glass_badge, editorial_shadow.
- Optional root `globalFx`: { filmGrain, vignette, scanlines, chromaticEdge, halftoneDots, paperTexture (0..1), lightLeak [none|warm_amber|vintage_burn|prism_rainbow|cool_cyan|rose_glow], goboShadow [none|window_blinds|leaf_dapple], particles [none|floating_dust|snow_soft|bokeh_warm|confetti_minimal|embers_spark|rain_streaks] }.
- Optional root `colorGrade`: none, warm_kodak, cool_cinema, bw_editorial, pastel_dream, cyber_neon, muted_film, sunset_golden, moody_teal.
- Every photoSlot / textSlot / wordSlotIds / assetSlot referenced in scenes MUST exist in editableSlots!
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


def _select_golden_example_for_style(
    observation: Optional[VisionObservation],
    prompt_text: Optional[str],
    storyboard: Optional[dict[str, Any]],
) -> list[tuple[str, dict[str, Any]]]:
    """Select the single most relevant Golden Example matching Pass 1 Vision Observation or user prompt."""
    chosen: Optional[str] = None

    if observation is not None:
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


def bind_user_assets_and_sanitize(
    blueprint_data: dict[str, Any],
    user_assets: list[dict[str, Any]],
    *,
    reference_audio_url: Optional[str] = None,
    no_text: bool = False,
    analysis: Optional[MediaAnalysisResult] = None,
    observation: Optional[VisionObservation] = None,
) -> MotionTemplateBlueprint:
    """Validate blueprint, enforce exact target resolution, bind user assets & permanent audio, and sync editable text slots."""
    raw_in = _strip_nulls(blueprint_data)

    # Enforce exact canvas aspect ratio from ffprobe before strict validation
    if analysis is not None and isinstance(raw_in.get("meta"), dict):
        target_w, target_h, _ = analysis.target_dimensions
        raw_in["meta"]["width"] = target_w
        raw_in["meta"]["height"] = target_h
        raw_in["meta"]["fps"] = 60

    bp = MotionTemplateBlueprint.model_validate(raw_in)
    raw = bp.model_dump(mode="json", exclude_none=True)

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
        # Guarantee that observed lyrics/texts inside scenes are registered in editableSlots.texts
        # so Studio's "Teks & Lirik" tab is NEVER empty when the video contains text!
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
                            slot_ids[w_idx]
                            if w_idx < len(slot_ids) and slot_ids[w_idx]
                            else f"lyric_{text_counter}"
                        )
                        sid = ensure_text_slot(
                            sid, f"Teks Scene {s_idx} #{w_idx + 1}", w.get("text", "")
                        )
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
            elif mod in ("KINETIC_TYPO_SOLO", "RIBBON_PATH_TYPOGRAPHY") and not existing_texts:
                for w_idx, w in enumerate((props.get("words") or [])[:8], start=1):
                    ensure_text_slot(f"line_{text_counter}", f"Lirik #{w_idx}", w.get("text", ""))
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
        elif not _is_valid_media_url(slot.get("defaultUrl", "")):
            slot["defaultUrl"] = photo_fallbacks[idx % len(photo_fallbacks)]

    if len(photos_assets) > len(photo_slots):
        existing_ids = {s["slotId"] for s in photo_slots}
        for idx in range(len(photo_slots), len(photos_assets)):
            slot_id = f"photo_{idx + 1}"
            while slot_id in existing_ids:
                slot_id += "_u"
            existing_ids.add(slot_id)
            photo_slots.append(
                {
                    "slotId": slot_id,
                    "label": photos_assets[idx].get("original_name") or f"Foto {idx + 1}",
                    "defaultUrl": photos_assets[idx]["public_url"],
                    "aspectHint": aspect_hint,
                }
            )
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
            elif mod == "PHONE_MOCKUP_STAGE":
                if props.get("photoSlot") not in valid_photo_ids:
                    props["photoSlot"] = valid_photo_ids[0]
            elif mod in ("SYNCED_LYRICS_VIEW", "MUSIC_PLAYER_OUTRO"):
                if props.get("coverPhotoSlot") not in valid_photo_ids:
                    props["coverPhotoSlot"] = valid_photo_ids[0]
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
) -> tuple[VisionObservation, str]:
    """PASS 1: Pure Visual & Audio Observation directly from the compressed reference video (with audio intact)."""
    from google.genai import types

    target_w, target_h, aspect = (
        analysis.target_dimensions if analysis is not None else (1080, 1920, "9:16")
    )
    dur_sec = analysis.duration_sec if analysis is not None else 15.0

    pass1_prompt = f"""
TONTON video referensi ini dari detik 0.0 sampai akhir ({dur_sec:.2f} detik) dan DENGARKAN audio/liriknya dengan teliti!
JANGAN menebak-nebak — laporkan HANYA apa yang BENAR-BENAR kamu lihat di layar dan dengar di audio.

Tugasmu (PASS 1 — Observasi Visual & Lirik Murni):
1. Tentukan `primaryStyle` yang PALING AKURAT sesuai isi video:
   - `SCRAPBOOK_COLLAGE`: gaya kolase kertas/scrapbook, jalur garis tipis, tag pil kata/lirik, papan foto Polaroid di meja kayu, atau outro puitis cahaya jendela.
   - `EDITORIAL_PHONE_VINYL`: gaya editorial modern dengan kamera HP, mockup HP, layar lirik musik, piringan vinyl, atau pita gelombang.
   - `JJ_VELOCITY`: HANYA jika video benar-benar bergaya Jedag-Jedug TikTok dengan hentakan zoom/shake keras berulang mengikuti bass drop!
   - `VSCODE_MACRO`: tampilan mengetik kode editor / terminal.
   - `KINETIC_LYRICS_3D`: tipografi kinetik 3D gelap/neon/glitch agresif.
   - `MINIMAL_TYPOGRAPHY`: teks puitis/minimalis tenang di atas latar tekstur/cahaya.
   - `MIXED_MOTION`: kombinasi multi-babak motion graphics (misalnya scrapbook -> polaroid -> minimal serif).
2. Catat `colorPalette` (hex #RRGGBB) warna dominan latar, teks utama, dan aksen yang benar-benar muncul.
3. Pecah video menjadi `scenesObserved[]` yang akurat dari detik 0 sampai {dur_sec:.2f}s (`startSec`, `endSec`, `visualDescription`, `cameraMotion`, `backgroundTexture`, `photoCountInScene`, dan `suggestedModule` dari 12 modul yang tersedia).
   - Gunakan `SCRAPBOOK_COLLAGE_JOURNEY` untuk babak kolase kertas/garis perjalanan teks.
   - Gunakan `POLAROID_TABLE_SHOWCASE` untuk babak foto-foto Polaroid / bingkai foto di atas meja.
   - Gunakan `SUNLIT_MINIMAL_TYPO` untuk babak outro/lirik minimalis dengan bayangan cahaya jendela & font serif tenang.
   - JANGAN menyarankan `PHOTO_VELOCITY_CUT` kecuali babaknya benar-benar Jedag-Jedug keras!
4. Transkripsikan LENGKAP semua `onScreenTexts[]` yang tampil di layar ATAU dinyanyikan dalam lirik beserta estimasi `startSec`, `endSec`, dan `styleHint` (`pill_tag`, `serif_center`, `kinetic_bold`, `code_line`, `caption_bar`, `lyric_line`).

{SCENE_CATALOG_SUMMARY}

Kembalikan HANYA 1 objek JSON valid dengan struktur persis berikut (tanpa markdown fence):
{{
  "primaryStyle": "SCRAPBOOK_COLLAGE | EDITORIAL_PHONE_VINYL | JJ_VELOCITY | VSCODE_MACRO | KINETIC_LYRICS_3D | MINIMAL_TYPOGRAPHY | MIXED_MOTION",
  "colorPalette": {{ "background": "#RRGGBB", "primaryText": "#RRGGBB", "accent": "#RRGGBB", "secondaryAccent": "#RRGGBB" }},
  "scenesObserved": [
    {{
      "startSec": 0.0,
      "endSec": 5.5,
      "visualDescription": "deskripsi singkat visual babak ini",
      "cameraMotion": "smooth glide / slow zoom-out / static",
      "backgroundTexture": "warm paper / wood table / sunlit wall / dark grid",
      "photoCountInScene": 0,
      "suggestedModule": "SCRAPBOOK_COLLAGE_JOURNEY"
    }}
  ],
  "onScreenTexts": [
    {{ "text": "kata atau lirik persis", "startSec": 0.5, "endSec": 2.0, "styleHint": "pill_tag | serif_center | kinetic_bold | code_line | caption_bar | lyric_line" }}
  ],
  "moodSummary": "ringkasan 1-2 kalimat gaya & mood video referensi"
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
        f"[VISION PASS 1] style={observation.primaryStyle}, resolution={target_w}x{target_h} ({aspect}), "
        f"scenes_count={len(observation.scenesObserved)}, texts_count={len(observation.onScreenTexts)}, "
        f"texts_preview={texts_preview} | model={pass1_model}",
        flush=True,
    )
    return observation, pass1_model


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
    """2-Pass True Vision Pipeline:
    - Compress reference video (<=480w, 12fps, WITH 64k AAC audio intact) & upload via Gemini Files API.
    - PASS 1: Pure visual + lyrics observation -> VisionObservation JSON + mandatory [VISION PASS 1] terminal log.
    - PASS 2: Synthesize exact MotionTemplateBlueprint JSON faithful to Pass 1 + user prompt + user_assets.
    - Zero JJ hardcoding, zero silent dummy fallbacks, full cleanup in finally.
    """
    from google.genai import types

    t_total = time.perf_counter()
    client = _create_genai_client()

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

    uploaded_file = None
    compressed_proxy_path: Optional[Path] = None
    observation: Optional[VisionObservation] = None
    model_used = settings.gemini_model
    pass2_model_chain = list(settings.gemini_model_chain)

    try:
        # Step A: Compress reference video (keeping audio intact!) & upload to Gemini Files API
        if video_path is not None and video_path.is_file():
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

            # PASS 1 — Pure Vision & Lyrics Observation
            observation, pass1_model = _run_vision_pass_1(
                client, uploaded_file, analysis
            )
            model_used = pass1_model
            # Reuse the healthy model first in Pass 2 so we don't repeat 100s timeout on a downed model in the same job
            pass2_model_chain = [pass1_model] + [
                m for m in settings.gemini_model_chain if m != pass1_model
            ]

        # PASS 2 — Precision Blueprint Synthesis
        target_w, target_h, aspect = (
            analysis.target_dimensions if analysis is not None else (1080, 1920, "9:16")
        )
        total_frames = analysis.duration_in_frames if analysis is not None else 720

        examples = _select_golden_example_for_style(observation, prompt_text, storyboard)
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

        # Conditional JJ guidance ONLY if Pass 1 genuinely detected JJ_VELOCITY
        jj_specific_note = ""
        if observation is not None and observation.primaryStyle == "JJ_VELOCITY" and analysis is not None:
            drop_f = analysis.drop_frame
            mid_drop = drop_f + max(90, (total_frames - drop_f) // 2)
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
- Daftarkan setiap teks/lirik ke `editableSlots.texts[]` dan ikatkan `slotId`-nya ke `wordSlotIds` / `textSlot` / `centerTitleSlot` / `songTitleSlot` agar tab `Teks & Lirik` di Studio Editor terisi lengkap dan bisa diedit live!
"""
        )

        pass2_instruction = f"""
Kamu adalah Senior Motion Graphics Architect untuk OneRemo (Remotion 60fps).
Tugasmu (PASS 2 — Sintesis Blueprint JSON Presisi): ubah hasil Observasi Pass 1 + data audio/scene menjadi 1 objek JSON valid yang 100% mematuhi MotionTemplateBlueprint JSON Schema.

DATA OBSERVASI PASS 1 (IKUTI GAYA VISUAL, PALET WARNA, JUMLAH BABAK, MODUL, & LIRIK INI!):
{observation_block}

DATA ANALISIS AUDIO & VIDEO (FFmpeg + PySceneDetect + librosa):
{analysis_block}

INSTRUKSI / MODIFIKASI SPESIFIK USER:
- Mode: {mode}
- Prompt User: {prompt_text or "(tiru gaya visual, ritme, tata letak, dan lirik video referensi)"}
- Storyboard User: {storyboard_block}
- Aset Upload User (WAJIB dipakai & dibagi merata ke slot foto/aset scene!): {json.dumps(assets_payload, ensure_ascii=False)}
- URL Audio Permanen Referensi: {reference_audio_url or "null"}

ATURAN UTAMA PASS 2:
1. Dimensi kanvas WAJIB persis `width: {target_w}`, `height: {target_h}`, `fps: 60`, `durationInFrames: {total_frames}`.
2. JANGAN memaksa `PHOTO_VELOCITY_CUT` / Jedag-Jedug jika `primaryStyle` bukan `JJ_VELOCITY`!
   - Jika Pass 1 mendeteksi `SCRAPBOOK_COLLAGE` atau `MIXED_MOTION`, gunakan kombinasi akurat dari `SCRAPBOOK_COLLAGE_JOURNEY`, `POLAROID_TABLE_SHOWCASE`, dan `SUNLIT_MINIMAL_TYPO` (dengan `transitionOut.type: "warm_sunlight_flare"`, `durationFrames: 18`, dan `camera.shakePreset: "none"`!).
   - Jika Pass 1 mendeteksi `EDITORIAL_PHONE_VINYL`, gunakan modul editorial (`DEVICE_CAMERA_INTRO`, `PHONE_MOCKUP_STAGE`, `SYNCED_LYRICS_VIEW`, `VINYL_TURNTABLE`, `RIBBON_PATH_TYPOGRAPHY`, `MUSIC_PLAYER_OUTRO`).
   - Jika Pass 1 mendeteksi `MINIMAL_TYPOGRAPHY`, gunakan `SUNLIT_MINIMAL_TYPO` / `RIBBON_PATH_TYPOGRAPHY`.
3. Semua scene WAJIB berurutan rapat mulai `startFrame: 0` hingga menutupi total durasi `{total_frames}` frame tanpa celah.
4. Ikuti palet warna dari `VisionObservation.colorPalette` (konversi ke `#RRGGBB` valid).
5. Semua foto yang diunggah user (`HERO_PHOTO`) WAJIB terdaftar di `editableSlots.photos` dan dipakai di scene yang menampilkan foto (seperti `POLAROID_TABLE_SHOWCASE` / `SCRAPBOOK_COLLAGE_JOURNEY` / `PHONE_MOCKUP_STAGE`).
{jj_specific_note}
{text_rule}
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
            last_raw_text = response.text or ""

            try:
                parsed_json = _extract_json_object(last_raw_text)
                validated = bind_user_assets_and_sanitize(
                    parsed_json,
                    user_assets,
                    reference_audio_url=reference_audio_url,
                    no_text=no_text_requested,
                    analysis=analysis,
                    observation=observation,
                )

                modules_used = {s.module for s in validated.scenes}
                if "PHOTO_VELOCITY_CUT" in modules_used:
                    category = "VELOCITY"
                elif (
                    "SCRAPBOOK_COLLAGE_JOURNEY" in modules_used
                    or "POLAROID_TABLE_SHOWCASE" in modules_used
                    or "SUNLIT_MINIMAL_TYPO" in modules_used
                ):
                    category = "MINIMALIST"
                elif "CODE_EDITOR_WINDOW" in modules_used:
                    category = "SHOWCASE"
                elif "SYNCED_LYRICS_VIEW" in modules_used or "KINETIC_TYPO_SOLO" in modules_used:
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
                    f"texts={len(validated.editableSlots.texts)} | photos={len(validated.editableSlots.photos)} | "
                    f"audio={validated.editableSlots.audio.defaultUrl if validated.editableSlots.audio else 'none'}",
                    flush=True,
                )
                return validated, category, description, model_used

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
