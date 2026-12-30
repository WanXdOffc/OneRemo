"""
Admin AI Code Forge Service (`apps/api/app/services/forge_service.py`).

Handles:
1. Calling render-worker `/internal/forge/compile` and `/internal/forge/scan` with `X-Internal-Secret`
   (with safe local Node/tsx fallback when render-worker daemon isn't running during tests/dev).
2. Real reference video processing: compression via `compress_video_for_gemini`,
   3 keyframe extractions via `extract_reference_keyframes`, Gemini Files API upload (`ACTIVE` wait)
   + Forge Vision Deconstruction (with strict remote file cleanup in `finally`).
3. Generating and iterating rich bespoke React/Remotion (`.tsx`) components via Gemini with
   SVG filters, layered gradients, `<WorldCamera>`, No-Text-Distortion/Clipping rules, and Strict Props Contract.
4. Auto-Compile & Self-Fix Loop (max 3 attempts) + 1x Forge Visual QA comparison against reference keyframes.
5. Building clean `MotionTemplateBlueprint` objects wrapping `CUSTOM_FORGED_MODULE` for Store & AI Memory.
"""

from __future__ import annotations

import asyncio
import base64
import json
import re
import subprocess
import time
from pathlib import Path
from typing import Any, Callable, Optional

import httpx

from app.core.config import REPO_ROOT, settings
from app.models import CustomModuleKind
from app.services.audio_analyzer import _probe_video_sync
from app.services.tiktok_scraper import (
    ScrapedMedia,
    compress_video_for_gemini,
    extract_reference_keyframes,
)

FORGE_VISION_SYSTEM_PROMPT = """
You are OneRemo's Lead Visual Motion Graphics Deconstructor.
Watch the uploaded reference video carefully (visuals AND audio) and dissect EVERY aesthetic and motion detail so our Remotion React engineer can faithfully recreate the exact visual style in `.tsx` code.

Return ONLY a single valid JSON object (no markdown outside JSON):
{
  "summary": "Ringkasan Bahasa Indonesia padat 1-2 kalimat (contoh: gaya teks awan/fluffy putih lembut di atas langit pastel biru-pink, font bulat tebal, animasi melayang halus)",
  "dominantHexColors": ["#8EC5FC", "#E0C3FC", "#FFFFFF", "#2B2D42"],
  "visualEffectStyle": "Detailed description of the signature visual effect (e.g. fluffy cloud typography using feTurbulence + feDisplacementMap + soft multi-layered glow, glassmorphic 3D cards, smoke wisps, halftone comic bursts, etc.)",
  "backgroundStyle": "Detailed description of background layers, sky/gradients, textures, lighting, particles, or atmospheric motion",
  "typographyStyle": "Font personality (rounded/serif/brutalist/handwritten), weight, stroke/shadow/glow, alignment, casing",
  "entranceExitMotion": "How elements enter, hold, react to beat/audio, and exit (spring bounce, cloud puff morph, whip pan, 3D camera push, etc.)",
  "onScreenTexts": ["exact text phrase 1", "exact text phrase 2"],
  "timingBeatsSec": [0.3, 2.0, 4.2],
  "recommendedSvgFilters": ["feTurbulence", "feDisplacementMap", "feGaussianBlur", "feDropShadow"],
  "recommendedDurationSec": 6.5
}
""".strip()

FORGE_SYSTEM_PROMPT = """
You are OneRemo's Principal Remotion Motion Graphics Engineer inside the Admin AI Code Forge.
Your job is to write production-grade, visually rich, 60fps deterministic React/Remotion `.tsx` components that faithfully recreate the target aesthetic and motion craft.

=== MANDATORY SECURITY & IMPORT WHITELIST ===
You may ONLY import from these exact modules:
1. `react` (e.g. `import React from "react";`)
2. `remotion` (`AbsoluteFill`, `Img`, `Sequence`, `useCurrentFrame`, `useVideoConfig`, `spring`, `interpolate`, `Easing`)
3. `@remotion/google-fonts/*` (e.g. `import { loadFont } from "@remotion/google-fonts/Syne";`)
4. `@remotion/layout-utils` (`fitText`, `measureText`)
5. `@oneremo/primitives` (`WorldCamera`, `WorldNode`, `AutoFitText`, `TreatedPhoto`, `KineticText`, `MotionTile`, `StickerCutout`, `ProceduralBackground`, `StopMotionWrapper`, `evaluateKeyframes`, `loadCuratedFont`, `computeBeatPhysics`, `elasticSpring`, `SPRING_ELASTIC_CONFIG`, `SPRING_SMOOTH_CONFIG`)

NEVER use or import: `fs`, `child_process`, `process.env`, `eval`, `Function`, `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage`, `document.cookie`, dynamic `import(...)`, or any third-party package outside the whitelist.

=== MANDATORY VISUAL RICHNESS (ANTI-GENERIC RULE) ===
- NEVER generate a lazy plain dark card with 2 boring lines of text!
- Craft rich, layered motion graphics using real SVG `<defs>` filters (`feTurbulence`, `feDisplacementMap`, `feGaussianBlur`, `feDropShadow`, `feColorMatrix`), multi-stop CSS/SVG gradients, procedural SVG shapes (clouds, smoke puffs, light flares, geometric frames, kinetic ribbons, floating particles), 3D `<WorldCamera>` / `<WorldNode>` depth parallax, and expressive `spring()` / `interpolate()` choreography.
- Match the exact color palette, mood, typography style, and visual textures from the Vision Deconstruction report when a reference video is provided!

=== MANDATORY NO TEXT DISTORTION & NO CLIPPING RULE ===
- NEVER apply mismatched `scaleX` and `scaleY` on text elements that squash, stretch, or flatten letters! Always scale text uniformly (`scale(s)`).
- Every text container MUST keep at least 8% safe padding on ALL sides (`paddingLeft: "8%"`, `paddingRight: "8%"`, `boxSizing: "border-box"`) and NEVER clip glyphs with tight `overflow: "hidden"` around blurred/glowing/SVG-filtered text (use `overflow: "visible"` on SVG/glow wrappers and generous filter region `x="-25%" y="-25%" width="150%" height="150%"`).
- Keep words whole and legible (`wordBreak: "normal"`, `overflowWrap: "break-word"`).
- When using `<AutoFitText>`, pass valid positive numbers: `<AutoFitText text={...} maxWidth={Math.round(width * 0.82)} maxFontSize={112} minFontSize={38} maxLines={2} font={theme.fontHeading || "Syne"} textColor={...} atFrame={6} animation="char_spring_bounce" />`. NEVER pass `NaN` or undefined numeric values to CSS `fontSize`.

=== MANDATORY REMOTION BEST PRACTICES ===
- 100% deterministic animation driven ONLY by `useCurrentFrame()`, `useVideoConfig()`, `spring()`, `interpolate()`, or `evaluateKeyframes()`.
- NEVER use CSS `transition`, CSS `@keyframes`, `setTimeout`, `setInterval`, `Date.now()`, or `Math.random()`.
- Always clamp `interpolate(..., { extrapolateLeft: "clamp", extrapolateRight: "clamp" })`.

=== MANDATORY STRICT PROPS CONTRACT ===
Export a default React component (`export default function ForgedModule(props: ForgedProps)`) accepting:
```ts
interface ForgedProps {
  photos: Record<string, string>;
  cutouts: Record<string, string>;
  texts: Record<string, string>;
  assets: Record<string, string>;
  theme: {
    lightBackground: string;
    darkBackground: string;
    primaryTextLight: string;
    primaryTextDark: string;
    accentColor: string;
    secondaryAccent: string;
    fontHeading: string;
    fontBody: string;
  };
  artDirection?: Record<string, any>;
  beatFrames: number[];
  words: Array<{ text: string; atFrame: number; endFrame?: number; highlight?: boolean }>;
  config: Record<string, any>;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  backgroundColor: string;
  foregroundColor: string;
}
```
Always provide safe fallbacks when a slot key in `photos` or `texts` is missing!

=== REQUIRED JSON OUTPUT FORMAT ===
Return ONLY a single valid JSON object (no markdown commentary outside JSON):
{
  "slug": "kebab-case-unique-slug-v1",
  "name": "Human Readable Module Name",
  "description": "Concise 1-2 sentence description of visual motion & best use case",
  "styleTags": ["editorial", "svg-filter", "3d-camera"],
  "propsSchema": {
    "photos": [
      { "slotId": "photo_main", "label": "Foto Utama", "defaultUrl": "/defaults/negoro-angin/photo-main.jpg", "aspectHint": "portrait" }
    ],
    "texts": [
      { "slotId": "headline", "label": "Judul Utama", "defaultValue": "FORGED MOTION" },
      { "slotId": "subtitle", "label": "Subjudul", "defaultValue": "60FPS REMOTION ENGINE" }
    ],
    "assets": [],
    "defaultConfig": {
      "accentHex": "#E6FF2A",
      "bgHex": "#07080A"
    }
  },
  "sourceTsx": "import React from \\"react\\";\\n..."
}
""".strip()

FORGE_VISUAL_QA_PROMPT = """
You are OneRemo's Visual QA Art Director.
You are shown Reference Video Keyframes FIRST, followed by Rendered Snapshots of our generated Remotion TSX component.
Compare our rendered snapshots side-by-side against the reference keyframes:
1. Check if our output looks overly plain/generic (e.g. flat dark box with generic text) compared to the reference's visual effects/colors/atmosphere.
2. Check for ANY clipped, cut-off, squashed, or distorted text (unbalanced scaleX/scaleY or edge clipping).
3. Check if colors, typography mood, and visual effects match the reference closely.

Return ONLY a single valid JSON object:
{
  "passed": true,
  "score": 8,
  "issues": ["list any specific visual/clipping/style mismatch issues"],
  "fixInstruction": "Concrete TSX code fix instructions if passed is false (empty string if passed is true)"
}
Set "passed": false if score < 7 OR if there is ANY clipped/distorted text OR if the visual style misses the reference.
""".strip()


def slugify_module_name(raw: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", (raw or "").strip().lower()).strip("-")
    if not cleaned:
        cleaned = "forged-module-v1"
    return cleaned[:72]


def _extract_json_payload(raw_text: str) -> dict[str, Any]:
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        text = text[start : end + 1]
    return json.loads(text)


def _has_real_gemini_key() -> bool:
    key = (settings.gemini_api_key or "").strip()
    return bool(key) and "your-gemini-api-key" not in key.lower()


def compute_forge_target_duration_frames(
    duration_sec: Optional[float],
    module_kind: CustomModuleKind,
    fps: int = 60,
) -> int:
    """
    Sync reference video duration:
    - FULL_TEMPLATE: full reference duration (clamped 2s..60s)
    - SCENE_MODULE / EFFECT_OVERLAY: reference duration capped at 15s (clamped 2s..15s)
    """
    if duration_sec is None or duration_sec <= 0.5:
        return 240
    max_sec = 60.0 if module_kind == CustomModuleKind.FULL_TEMPLATE else 15.0
    clamped_sec = max(2.0, min(max_sec, float(duration_sec)))
    return max(120, int(round(clamped_sec * fps)))


def _probe_video_duration_and_dims(
    video_path: Path,
    duration_hint_sec: Optional[float] = None,
) -> tuple[int, int, float]:
    try:
        w, h, _fps, dur = _probe_video_sync(video_path)
        return w, h, dur
    except Exception:
        return 1080, 1920, float(duration_hint_sec or 6.0)


def _build_deterministic_fallback_module(
    *,
    prompt: str,
    module_kind: CustomModuleKind,
    vision_analysis: Optional[dict[str, Any]] = None,
    existing_source_tsx: Optional[str] = None,
    existing_slug: Optional[str] = None,
    existing_name: Optional[str] = None,
    existing_props_schema: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """
    Deterministic high-craft fallback React/Remotion component used ONLY when GEMINI_API_KEY
    is unconfigured (e.g. offline automated tests). Includes SVG `<feTurbulence>` + `<feDropShadow>`
    filters, multi-layer gradient atmosphere, `<WorldCamera>`, `<WorldNode>`, `<AutoFitText>`,
    and strict 8% safe text margins.
    """
    lower_prompt = (prompt or "").lower()
    dom_colors = (
        vision_analysis.get("dominantHexColors")
        if isinstance(vision_analysis, dict)
        and isinstance(vision_analysis.get("dominantHexColors"), list)
        else []
    )
    accent_hex = "#E6FF2A"
    bg_hex = "#07080A"
    if len(dom_colors) >= 2 and all(
        isinstance(c, str) and c.startswith("#") for c in dom_colors[:2]
    ):
        bg_hex = dom_colors[0]
        accent_hex = dom_colors[1]
    if "merah" in lower_prompt or "red" in lower_prompt:
        accent_hex = "#FF3B30"
    elif "biru" in lower_prompt or "blue" in lower_prompt or "cyan" in lower_prompt:
        accent_hex = "#38BDF8"
    elif "awan" in lower_prompt or "cloud" in lower_prompt or "fluffy" in lower_prompt:
        bg_hex = "#6FA8DC"
        accent_hex = "#FFFFFF"
    elif "kuning" in lower_prompt or "yellow" in lower_prompt or "lime" in lower_prompt:
        accent_hex = "#E6FF2A"
    elif "ungu" in lower_prompt or "purple" in lower_prompt:
        accent_hex = "#A855F7"

    title_words = [
        w for w in re.findall(r"[A-Za-z0-9]+", prompt or "") if len(w) >= 3
    ][:4]
    base_name = existing_name or (
        " ".join(w.capitalize() for w in title_words)
        if title_words
        else "Kinetic Atmospheric Stage"
    )
    slug = existing_slug or slugify_module_name(f"{base_name}-v1")
    is_overlay = module_kind == CustomModuleKind.EFFECT_OVERLAY

    on_screen_texts = (
        vision_analysis.get("onScreenTexts")
        if isinstance(vision_analysis, dict)
        and isinstance(vision_analysis.get("onScreenTexts"), list)
        else []
    )
    default_headline = (
        str(on_screen_texts[0])[:60] if on_screen_texts else base_name.upper()[:42]
    )
    default_subtitle = (
        str(on_screen_texts[1])[:80]
        if len(on_screen_texts) > 1
        else "FORGED MOTION ENGINE · 60FPS"
    )

    props_schema = existing_props_schema or {
        "photos": []
        if is_overlay
        else [
            {
                "slotId": "photo_main",
                "label": "Foto Utama",
                "defaultUrl": "/defaults/negoro-angin/photo-main.jpg",
                "aspectHint": "portrait",
            }
        ],
        "texts": [
            {
                "slotId": "headline",
                "label": "Judul Utama",
                "defaultValue": default_headline,
            },
            {
                "slotId": "subtitle",
                "label": "Subjudul",
                "defaultValue": default_subtitle,
            },
        ],
        "assets": [],
        "defaultConfig": {
            "accentHex": accent_hex,
            "bgHex": bg_hex,
        },
    }

    if existing_source_tsx and "accentHex" in existing_source_tsx:
        patched = re.sub(
            r'accentHex\s*\|\|\s*"#[0-9A-Fa-f]{6}"',
            f'accentHex || "{accent_hex}"',
            existing_source_tsx,
        )
        return {
            "slug": slug,
            "name": base_name,
            "description": f"Iterated custom forged {module_kind.value}: {prompt[:140]}",
            "styleTags": ["forged", "world-camera", "svg-filter", "60fps"],
            "propsSchema": props_schema,
            "sourceTsx": patched,
        }

    source_tsx = f'''import React from "react";
import {{
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
}} from "remotion";
import {{
  AutoFitText,
  TreatedPhoto,
  WorldCamera,
  WorldNode,
}} from "@oneremo/primitives";

export default function ForgedModule(props: any) {{
  const frame = useCurrentFrame();
  const {{ fps, width, height, durationInFrames }} = useVideoConfig();

  const photos = props.photos || {{}};
  const texts = props.texts || {{}};
  const config = props.config || {{}};
  const theme = props.theme || {{}};
  const words = Array.isArray(props.words) ? props.words : [];

  const isLandscape = width > height;
  const accent = String(config.accentHex || "{accent_hex}");
  const bgColor = String(config.bgHex || theme.darkBackground || "{bg_hex}");
  const fgColor = theme.primaryTextLight || "#F4F5F7";
  const headline = String(
    texts.headline || words[0]?.text || "{default_headline}"
  );
  const subtitle = String(
    texts.subtitle || words[1]?.text || "{default_subtitle}"
  );
  const heroPhoto = photos.photo_main || Object.values(photos)[0];

  const introSpring = spring({{
    frame,
    fps,
    config: {{ damping: 14, stiffness: 120, mass: 0.9 }},
  }});

  const driftX = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [-35, 35], {{
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  }});

  const curtainProgress = interpolate(frame, [0, 26], [0, 1], {{
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  }});

  const cameraKeyframes = [
    {{ frame: 0, x: 0, y: 32, z: -210, zoom: 0.94, rotateZ: -1.6, easing: [0.16, 1, 0.3, 1] as [number, number, number, number] }},
    {{ frame: Math.floor(durationInFrames * 0.48), x: 0, y: 0, z: 0, zoom: 1.03, rotateZ: 0, easing: [0.85, 0, 0.15, 1] as [number, number, number, number] }},
    {{ frame: Math.max(1, durationInFrames - 1), x: 0, y: -18, z: 65, zoom: 1.08, rotateZ: 1.1, easing: [0.16, 1, 0.3, 1] as [number, number, number, number] }},
  ];

  const showPhoto = Boolean(heroPhoto) && !{str(is_overlay).lower()};
  const photoW = isLandscape ? Math.round(width * 0.34) : Math.round(width * 0.64);
  const photoH = isLandscape ? Math.round(height * 0.56) : Math.round(height * 0.38);
  const photoX = isLandscape ? -Math.round(width * 0.24) : 0;
  const photoY = isLandscape ? 0 : -Math.round(height * 0.12);
  const textX = isLandscape && showPhoto ? Math.round(width * 0.2) : 0;
  const textY = isLandscape ? 0 : showPhoto ? Math.round(height * 0.24) : 0;
  const safeTextW = isLandscape && showPhoto ? Math.round(width * 0.42) : Math.round(width * 0.82);

  return (
    <AbsoluteFill
      style={{{{
        background: `radial-gradient(circle at 50% 28%, ${{accent}}30 0%, ${{bgColor}} 68%)`,
        overflow: "hidden",
      }}}}
    >
      {{/* SVG Atmospheric Filter Definitions */}}
      <svg width="0" height="0" style={{{{ position: "absolute" }}}}>
        <defs>
          <filter id="forgeGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor={{accent}} floodOpacity="0.35" />
          </filter>
          <filter id="forgeMist" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="18" />
          </filter>
        </defs>
      </svg>

      <WorldCamera
        cameraKeyframes={{cameraKeyframes}}
        motionBlurIntensity={{0.95}}
        driftIntensity={{0.7}}
      >
        {{/* Atmospheric Depth Grid + Floating Mist Orbs */}}
        <WorldNode x={{driftX}} y={{0}} z={{-420}} depthBlur={{2}}>
          <svg
            width={{Math.round(width * 1.4)}}
            height={{Math.round(height * 1.4)}}
            viewBox="0 0 1200 1800"
            style={{{{ opacity: 0.55 }}}}
          >
            <circle cx="280" cy="360" r="240" fill={{accent}} fillOpacity="0.16" filter="url(#forgeMist)" />
            <circle cx="940" cy="1340" r="290" fill={{accent}} fillOpacity="0.14" filter="url(#forgeMist)" />
          </svg>
        </WorldNode>

        {{/* Optional Treated Photo Card */}}
        {{showPhoto && (
          <WorldNode x={{photoX}} y={{photoY}} z={{-60}} rotateZ={{interpolate(introSpring, [0, 1], [-5, -1.8])}}>
            <div
              style={{{{
                width: photoW,
                height: photoH,
                opacity: introSpring,
                transform: `scale(${{interpolate(introSpring, [0, 1], [0.88, 1])}})`,
              }}}}
            >
              <TreatedPhoto
                src={{heroPhoto}}
                treatment="high_contrast"
                borderWidth={{4}}
                borderColor={{accent}}
              />
            </div>
          </WorldNode>
        )}}

        {{/* Foreground Safe-Padded Typography (Uniform Scale, Zero Clipping) */}}
        <WorldNode x={{textX}} y={{textY}} z={{60}}>
          <div
            style={{{{
              width: safeTextW,
              padding: "0 4%",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 24,
              textAlign: "center",
              overflow: "visible",
            }}}}
          >
            <div
              style={{{{
                border: `2px solid ${{accent}}`,
                backgroundColor: `${{accent}}1E`,
                color: accent,
                padding: "10px 24px",
                fontFamily: "monospace",
                fontSize: isLandscape ? 22 : 26,
                fontWeight: 700,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                opacity: curtainProgress,
              }}}}
            >
              {{subtitle}}
            </div>
            <AutoFitText
              text={{headline}}
              maxWidth={{Math.round(safeTextW * 0.92)}}
              maxFontSize={{isLandscape ? 104 : 114}}
              minFontSize={{40}}
              maxLines={{2}}
              textColor={{fgColor}}
              accentColor={{accent}}
              font={{theme.fontHeading || "Syne"}}
              fontWeight={{800}}
              animation="char_spring_bounce"
              atFrame={{8}}
            />
          </div>
        </WorldNode>
      </WorldCamera>
    </AbsoluteFill>
  );
}}
'''
    return {
        "slug": slug,
        "name": base_name,
        "description": f"Admin-forged {module_kind.value} component: {(prompt or base_name)[:160]}",
        "styleTags": ["forged", "world-camera", "svg-filter", "60fps"],
        "propsSchema": props_schema,
        "sourceTsx": source_tsx,
    }


def _run_forge_vision_deconstruction_sync(
    *,
    compressed_proxy_path: Path,
    duration_sec: float,
    user_prompt: str,
) -> tuple[dict[str, Any], str]:
    """
    Upload compressed 480p 12fps+audio proxy to Gemini Files API, wait until ACTIVE,
    run Forge Vision Deconstruction, and ALWAYS delete the remote Gemini file in `finally`.
    """
    from google import genai
    from google.genai import types

    client = genai.Client(
        api_key=settings.gemini_api_key.strip(),
        http_options=types.HttpOptions(timeout=90_000),
    )

    uploaded_file = None
    try:
        t_up = time.perf_counter()
        print(
            f"[FORGE VISION] Uploading compressed proxy to Gemini Files API: "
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
                "Timeout menunggu file video referensi di Gemini Files API menjadi ACTIVE."
            )

        print(
            f"[FORGE VISION] Gemini Files API ACTIVE in {time.perf_counter() - t_up:.2f}s (name={uploaded_file.name})",
            flush=True,
        )

        vision_prompt = (
            f"Analyze this reference video (duration={duration_sec:.2f}s) for Admin AI Code Forge.\n"
            f"Admin brief: {user_prompt}\n"
            f"Dissect exact visual effects, hex colors, typography, textures, lighting, on-screen text, and motion timing."
        )

        last_err: Optional[Exception] = None
        for model_name in settings.gemini_model_chain:
            try:
                resp = client.models.generate_content(
                    model=model_name,
                    contents=[uploaded_file, vision_prompt],
                    config=types.GenerateContentConfig(
                        system_instruction=FORGE_VISION_SYSTEM_PROMPT,
                        temperature=0.2,
                        response_mime_type="application/json",
                    ),
                )
                raw_text = getattr(resp, "text", None) or ""
                if not raw_text.strip():
                    raise ValueError(f"Empty Vision response from {model_name}")
                parsed = _extract_json_payload(raw_text)
                return parsed, model_name
            except Exception as exc:
                last_err = exc
                print(
                    f"[FORGE VISION] Model {model_name} failed ({type(exc).__name__}: {exc}), trying fallback...",
                    flush=True,
                )

        raise RuntimeError(
            f"Semua model Gemini gagal menjalankan Vision Deconstruction pada video referensi: {last_err}"
        )
    finally:
        if uploaded_file is not None:
            try:
                client.files.delete(name=uploaded_file.name)
                print(
                    f"[FORGE VISION] Deleted remote Gemini file: {uploaded_file.name}",
                    flush=True,
                )
            except Exception:
                pass


async def _call_gemini_for_forge(
    user_prompt: str,
    reference_image_paths: Optional[list[Path]] = None,
    system_instruction: str = FORGE_SYSTEM_PROMPT,
    inline_png_b64_images: Optional[list[str]] = None,
) -> dict[str, Any]:
    """Call Gemini API across configured 4-tier model chain to generate/fix/QA Forge TSX JSON."""
    from google import genai
    from google.genai import types

    client = genai.Client(
        api_key=settings.gemini_api_key.strip(),
        http_options=types.HttpOptions(timeout=75_000),
    )

    parts: list[Any] = [user_prompt]
    for img_path in (reference_image_paths or [])[:4]:
        if img_path.is_file():
            mime = "image/png" if img_path.suffix.lower() == ".png" else "image/jpeg"
            parts.append(
                types.Part.from_bytes(
                    data=img_path.read_bytes(),
                    mime_type=mime,
                )
            )
    for data_url in (inline_png_b64_images or [])[:2]:
        if isinstance(data_url, str) and "," in data_url:
            header, b64_part = data_url.split(",", 1)
            mime = "image/jpeg" if "jpeg" in header else "image/png"
            parts.append(
                types.Part.from_bytes(
                    data=base64.b64decode(b64_part),
                    mime_type=mime,
                )
            )

    last_error: Optional[Exception] = None
    for model_name in settings.gemini_model_chain:
        try:
            resp = await asyncio.to_thread(
                client.models.generate_content,
                model=model_name,
                contents=parts,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.32,
                    response_mime_type="application/json",
                ),
            )
            raw_text = getattr(resp, "text", None) or ""
            if not raw_text.strip():
                raise ValueError(f"Empty response from {model_name}")
            return _extract_json_payload(raw_text)
        except Exception as exc:
            last_error = exc
            print(
                f"[ADMIN FORGE] Model {model_name} failed ({type(exc).__name__}: {exc}), trying next fallback...",
                flush=True,
            )

    raise RuntimeError(
        f"Semua model Gemini gagal menghasilkan kode Forge: {last_error}"
    )


def _run_local_node_forge_compile(source_tsx: str) -> dict[str, Any]:
    worker_dir = REPO_ROOT / "apps" / "render-worker"
    tsx_bin = worker_dir / "node_modules" / ".bin" / "tsx.cmd"
    if not tsx_bin.is_file():
        tsx_bin = worker_dir / "node_modules" / ".bin" / "tsx"

    inline_script = (
        "import { compileForgeTsx } from './src/forgeCompiler.ts';"
        "let raw = '';"
        "process.stdin.setEncoding('utf8');"
        "process.stdin.on('data', (c) => { raw += c; });"
        "process.stdin.on('end', async () => {"
        "  const input = JSON.parse(raw || '{}');"
        "  const res = await compileForgeTsx(input.sourceTsx || '');"
        "  process.stdout.write(JSON.stringify({ ...res, previewFrames: [] }));"
        "});"
    )
    cmd = (
        [str(tsx_bin), "-e", inline_script]
        if tsx_bin.is_file()
        else ["npx", "tsx", "-e", inline_script]
    )
    proc = subprocess.run(
        cmd,
        input=json.dumps({"sourceTsx": source_tsx}),
        capture_output=True,
        text=True,
        cwd=str(worker_dir),
        timeout=30,
        check=False,
    )
    if proc.returncode != 0 and not proc.stdout.strip():
        return {
            "ok": False,
            "compiledJs": "",
            "errors": [
                f"LOCAL_COMPILER_ERROR: {(proc.stderr or proc.stdout or 'Unknown compiler failure')[:600]}"
            ],
            "warnings": [],
            "imports": [],
            "compileMs": 0,
            "previewFrames": [],
        }
    return json.loads(proc.stdout.strip())


async def compile_via_render_worker(
    *,
    source_tsx: str,
    slug: str = "forge-preview",
    props_schema: Optional[dict[str, Any]] = None,
    sample_props: Optional[dict[str, Any]] = None,
    width: int = 1080,
    height: int = 1920,
    fps: int = 60,
    duration_in_frames: int = 180,
    render_previews: bool = True,
) -> dict[str, Any]:
    """
    Compile & AST-scan `.tsx` via render-worker `/internal/forge/compile` (or `/scan`).
    Falls back cleanly to local `compileForgeTsx` when render-worker HTTP server is offline
    and `render_previews` is False.
    """
    endpoint = "/internal/forge/compile" if render_previews else "/internal/forge/scan"
    url = f"{settings.render_still_url.rstrip('/')}{endpoint}"
    payload = {
        "sourceTsx": source_tsx,
        "slug": slug,
        "propsSchema": props_schema or {},
        "sampleProps": sample_props or {},
        "width": width,
        "height": height,
        "fps": fps,
        "durationInFrames": duration_in_frames,
        "renderPreviews": render_previews,
    }

    try:
        async with httpx.AsyncClient(timeout=45.0, trust_env=False) as client:
            res = await client.post(
                url,
                json=payload,
                headers={"X-Internal-Secret": settings.internal_api_secret},
            )
            if res.status_code == 200:
                return res.json()
            if res.status_code == 404 and not render_previews:
                return await asyncio.to_thread(_run_local_node_forge_compile, source_tsx)
            try:
                err_data = res.json()
                return {
                    "ok": False,
                    "compiledJs": "",
                    "errors": err_data.get("errors")
                    or [err_data.get("error") or f"HTTP {res.status_code}"],
                    "warnings": err_data.get("warnings") or [],
                    "imports": err_data.get("imports") or [],
                    "compileMs": err_data.get("compileMs") or 0,
                    "previewFrames": [],
                }
            except Exception:
                return {
                    "ok": False,
                    "compiledJs": "",
                    "errors": [f"Render worker returned HTTP {res.status_code}"],
                    "warnings": [],
                    "imports": [],
                    "compileMs": 0,
                    "previewFrames": [],
                }
    except (httpx.HTTPError, OSError):
        if render_previews:
            return {
                "ok": False,
                "compiledJs": "",
                "errors": [
                    "Render worker (:8010) tidak aktif — jalankan dev:all untuk render preview still."
                ],
                "warnings": [],
                "imports": [],
                "compileMs": 0,
                "previewFrames": [],
            }
        local_res = await asyncio.to_thread(_run_local_node_forge_compile, source_tsx)
        if not local_res.get("ok") and any(
            "LOCAL_COMPILER_ERROR" in str(e) for e in (local_res.get("errors") or [])
        ):
            local_res["errors"] = [
                "Render worker (:8010) tidak aktif — jalankan dev:all",
                *(local_res.get("errors") or []),
            ]
        elif local_res.get("ok"):
            local_res.setdefault("warnings", []).append(
                "Render worker (:8010) offline — dikompilasi menggunakan esbuild lokal."
            )
        return local_res


async def generate_or_iterate_forged_module(
    *,
    prompt: str,
    module_kind: CustomModuleKind,
    aspect_ratio: str = "9:16",
    scraped_media: Optional[ScrapedMedia] = None,
    existing_module: Optional[dict[str, Any]] = None,
    render_previews: bool = False,
    max_fix_attempts: int = 3,
    on_progress: Optional[Callable[[str, int, str], None]] = None,
) -> dict[str, Any]:
    """
    Generate or iterate a React/Remotion TSX module with:
    1. Real reference video compression + 3 keyframe extraction + Gemini Files API Vision Deconstruction
       (NEVER silently skipped when `scraped_media` is provided!).
    2. Auto-Compile & Self-Fix Loop (up to `max_fix_attempts`).
    3. 1x Forge Visual QA Check comparing rendered snapshots vs reference keyframes when available.
    """
    def _emit(stage: str, pct: int, msg: str) -> None:
        print(f"[{stage}] {msg}", flush=True)
        if on_progress:
            try:
                on_progress(stage, pct, msg)
            except Exception:
                pass

    if aspect_ratio == "16:9":
        width, height = 1920, 1080
    elif aspect_ratio == "1:1":
        width, height = 1080, 1080
    elif aspect_ratio == "4:5":
        width, height = 1080, 1350
    else:
        width, height = 1080, 1920

    use_gemini = _has_real_gemini_key()
    reference_frames: list[Path] = []
    audio_url: Optional[str] = (
        scraped_media.public_audio_url if scraped_media is not None else None
    )
    duration_in_frames = 240
    vision_analysis: Optional[dict[str, Any]] = None
    vision_summary_text: Optional[str] = None
    qa_report: Optional[dict[str, Any]] = None

    # =========================================================================
    # STEP 1: Real Reference Compression + 3 Keyframes + Gemini Vision Deconstruction
    # STRICT RULE: If reference video was supplied, NEVER silently skip failures!
    # =========================================================================
    if scraped_media is not None:
        video_path = scraped_media.video_path
        if not video_path.is_file():
            raise RuntimeError(
                f"Video referensi tidak ditemukan setelah download: {video_path}"
            )

        _emit(
            "VISION_ANALYSIS",
            20,
            f"Memeriksa durasi & mengekstrak 3 keyframe referensi dari {video_path.name}...",
        )
        src_w, src_h, duration_sec = await asyncio.to_thread(
            _probe_video_duration_and_dims,
            video_path,
            scraped_media.duration_hint_sec,
        )
        duration_in_frames = compute_forge_target_duration_frames(
            duration_sec, module_kind, fps=60
        )

        target_timestamps = [
            round(duration_sec * 0.20, 3),
            round(duration_sec * 0.50, 3),
            round(duration_sec * 0.80, 3),
        ]
        reference_frames = await asyncio.to_thread(
            extract_reference_keyframes,
            video_path,
            target_timestamps,
            scraped_media.scrape_dir,
            540,
        )
        if not reference_frames:
            raise RuntimeError(
                "FFmpeg gagal mengekstrak keyframe referensi (ref_frame_*.png) dari video."
            )

        compressed_proxy_path: Optional[Path] = None
        try:
            _emit(
                "VISION_ANALYSIS",
                28,
                f"Mengompresi proxy ringan (max 480w, 12fps + audio) dari {src_w}x{src_h} ({duration_sec:.1f}s)...",
            )
            compressed_proxy_path = await asyncio.to_thread(
                compress_video_for_gemini,
                video_path,
            )

            if use_gemini:
                _emit(
                    "VISION_ANALYSIS",
                    34,
                    "Mengunggah video referensi ke Gemini Files API & menjalankan Vision Deconstruction...",
                )
                vision_analysis, vision_model = await asyncio.to_thread(
                    _run_forge_vision_deconstruction_sync,
                    compressed_proxy_path=compressed_proxy_path,
                    duration_sec=duration_sec,
                    user_prompt=prompt,
                )
                summary = str(vision_analysis.get("summary") or "").strip()
                colors = ", ".join(
                    str(c) for c in (vision_analysis.get("dominantHexColors") or [])[:4]
                )
                fx_style = str(vision_analysis.get("visualEffectStyle") or "")[:140]
                font_style = str(vision_analysis.get("typographyStyle") or "")[:100]
                vision_summary_text = (
                    f"Terdeteksi ({vision_model}): {summary} | "
                    f"durasi {duration_sec:.1f}s ({duration_in_frames}f) | "
                    f"warna [{colors}] | efek: {fx_style} | font: {font_style}"
                )
            else:
                # Offline test mode (no GEMINI_API_KEY configured)
                vision_analysis = {
                    "summary": f"Video referensi {src_w}x{src_h}, durasi {duration_sec:.1f}s, {len(reference_frames)} keyframe terekstrak (mode offline).",
                    "dominantHexColors": ["#07080A", "#E6FF2A", "#F4F5F7"],
                    "visualEffectStyle": "SVG layered motion graphics + 3D WorldCamera",
                    "backgroundStyle": "Multi-layer gradient atmosphere",
                    "typographyStyle": "Bold kinetic display sans",
                    "entranceExitMotion": "Smooth spring entrance with camera drift",
                    "onScreenTexts": [],
                    "recommendedSvgFilters": ["feTurbulence", "feGaussianBlur", "feDropShadow"],
                    "recommendedDurationSec": duration_sec,
                }
                vision_summary_text = (
                    f"Terdeteksi (offline probe): video {src_w}x{src_h}, "
                    f"durasi {duration_sec:.1f}s ({duration_in_frames}f), "
                    f"{len(reference_frames)} keyframe terekstrak"
                    + (" + audio permanen siap." if audio_url else ".")
                )

            _emit("VISION", 42, vision_summary_text)
        finally:
            if compressed_proxy_path is not None and compressed_proxy_path.exists():
                try:
                    compressed_proxy_path.unlink(missing_ok=True)
                except OSError:
                    pass

    # =========================================================================
    # STEP 2: Build Rich TSX Instruction & Run Auto-Compile + Self-Fix Loop (max 3x)
    # =========================================================================
    vision_block = (
        f"\n\n=== FORGE VISION DECONSTRUCTION REPORT (MUST MATCH FAITHFULLY) ===\n"
        f"{json.dumps(vision_analysis, ensure_ascii=False, indent=2)}\n"
        f"You MUST reproduce these exact colors, visual effect techniques (SVG filters/layers), "
        f"typography mood, on-screen text styling, and timing!"
        if vision_analysis
        else ""
    )

    if existing_module:
        base_instruction = (
            f"ITERATE / REVISE EXISTING FORGED MODULE:\n"
            f"- Existing slug: {existing_module['slug']}\n"
            f"- Existing name: {existing_module['name']}\n"
            f"- Module kind: {module_kind.value}\n"
            f"- Canvas: {width}x{height} @ 60fps ({duration_in_frames} frames)\n"
            f"- Admin Revision Request: {prompt}\n"
            f"{vision_block}\n\n"
            f"CURRENT propsSchema:\n{json.dumps(existing_module.get('props_schema_json') or {}, indent=2)}\n\n"
            f"CURRENT sourceTsx:\n```tsx\n{existing_module['source_tsx']}\n```\n\n"
            f"Keep the same slug `{existing_module['slug']}` unless explicitly asked to rename, "
            f"preserve working editableSlots, enforce 8% safe text padding (NO distortion/clipping), "
            f"and apply the requested visual/motion revision."
        )
    else:
        base_instruction = (
            f"CREATE A NEW CUSTOM FORGED REMOTION MODULE:\n"
            f"- Module kind: {module_kind.value}\n"
            f"- Target canvas: {width}x{height} @ 60fps ({aspect_ratio}, {duration_in_frames} frames)\n"
            f"- Admin Creative Brief: {prompt}\n"
            f"- Reference keyframes attached: {len(reference_frames)}\n"
            f"{vision_block}\n\n"
            f"Implement rich layered visuals (SVG filters like feTurbulence/feDisplacementMap/feGaussianBlur/feDropShadow, "
            f"multi-stop gradients, particles/shapes, WorldCamera/WorldNode, spring/interpolate) — "
            f"NEVER output a plain dark card with 2 generic text lines. "
            f"Enforce uniform text scaling and >= 8% safe padding so zero letters are clipped or squashed."
        )

    draft: Optional[dict[str, Any]] = None
    last_compile: dict[str, Any] = {}
    fix_attempts = 0
    compiled_ok = False

    for attempt in range(1, max_fix_attempts + 1):
        fix_attempts = attempt
        if attempt == 1:
            _emit(
                "GENERATING_TSX",
                52,
                "Menulis kode React/Remotion (.tsx) kaya visual berdasarkan hasil Vision & prompt..."
                if use_gemini
                else "Menghasilkan komponen React/Remotion (.tsx) (offline mode)...",
            )
            if use_gemini:
                draft = await _call_gemini_for_forge(base_instruction, reference_frames)
            else:
                draft = _build_deterministic_fallback_module(
                    prompt=prompt,
                    module_kind=module_kind,
                    vision_analysis=vision_analysis,
                    existing_source_tsx=existing_module["source_tsx"]
                    if existing_module
                    else None,
                    existing_slug=existing_module["slug"]
                    if existing_module
                    else None,
                    existing_name=existing_module["name"]
                    if existing_module
                    else None,
                    existing_props_schema=existing_module.get("props_schema_json")
                    if existing_module
                    else None,
                )
        else:
            errors_text = "\n".join(f"- {e}" for e in (last_compile.get("errors") or []))
            _emit(
                f"SELF_FIX_{attempt - 1}",
                64 + (attempt - 1) * 8,
                f"Auto Self-Fix #{attempt - 1}: memperbaiki {len(last_compile.get('errors') or [])} error compile/keamanan...",
            )
            repair_prompt = (
                f"The previous TSX failed security/compile/runtime verification:\n{errors_text}\n\n"
                f"Fix ALL errors strictly while preserving the visual design, SVG effects, "
                f"8% safe text margins, and Strict Props Contract.\n"
                f"Previous sourceTsx:\n```tsx\n{(draft or {}).get('sourceTsx', '')}\n```"
            )
            if use_gemini:
                draft = await _call_gemini_for_forge(repair_prompt, reference_frames)
            else:
                draft = _build_deterministic_fallback_module(
                    prompt=prompt,
                    module_kind=module_kind,
                    vision_analysis=vision_analysis,
                    existing_slug=existing_module["slug"]
                    if existing_module
                    else None,
                )

        source_tsx = str((draft or {}).get("sourceTsx") or "").strip()
        props_schema = (
            draft.get("propsSchema")
            if isinstance((draft or {}).get("propsSchema"), dict)
            else {}
        )
        slug = slugify_module_name(
            str(
                (existing_module["slug"] if existing_module else None)
                or (draft or {}).get("slug")
                or (draft or {}).get("name")
                or prompt[:40]
            )
        )

        _emit(
            "ESBUILD",
            76 if attempt == 1 else min(86, 76 + attempt * 4),
            f"Menjalankan AST Security Scanner & kompilasi esbuild (percobaan #{attempt})...",
        )
        last_compile = await compile_via_render_worker(
            source_tsx=source_tsx,
            slug=slug,
            props_schema=props_schema,
            width=width,
            height=height,
            fps=60,
            duration_in_frames=duration_in_frames,
            render_previews=render_previews,
        )

        if last_compile.get("ok"):
            compiled_ok = True
            _emit(
                "ESBUILD",
                88,
                f"AST Security PASS · esbuild selesai dalam {int(last_compile.get('compileMs') or 0)}ms.",
            )
            break

    if not compiled_ok:
        return {
            "ok": False,
            "errors": last_compile.get("errors")
            or ["Gagal mengompilasi modul setelah 3 percobaan self-fix."],
            "fix_attempts": fix_attempts,
            "source_tsx": str((draft or {}).get("sourceTsx") or ""),
            "audio_url": audio_url,
            "duration_in_frames": duration_in_frames,
            "vision_summary": vision_summary_text,
        }

    # =========================================================================
    # STEP 3: 1x Forge Visual QA Check (Compare our_frame_*.png vs ref_frame_*.png)
    # =========================================================================
    final_source_tsx = str((draft or {}).get("sourceTsx") or "").strip()
    final_props_schema = (
        draft.get("propsSchema")
        if isinstance((draft or {}).get("propsSchema"), dict)
        else {}
    )
    final_slug = slugify_module_name(
        str(
            (existing_module["slug"] if existing_module else None)
            or (draft or {}).get("slug")
            or (draft or {}).get("name")
            or prompt[:40]
        )
    )

    if reference_frames and use_gemini:
        # Render 2 verification snapshots if not already rendered
        qa_preview_frames = list(last_compile.get("previewFrames") or [])
        if not qa_preview_frames:
            _emit(
                "VISUAL_QA",
                90,
                "Merender 2 snapshot preview (25% & 65%) via renderStill() untuk Visual QA...",
            )
            snap_res = await compile_via_render_worker(
                source_tsx=final_source_tsx,
                slug=final_slug,
                props_schema=final_props_schema,
                width=width,
                height=height,
                fps=60,
                duration_in_frames=duration_in_frames,
                render_previews=True,
            )
            if snap_res.get("ok") and snap_res.get("previewFrames"):
                qa_preview_frames = list(snap_res["previewFrames"])
                last_compile["previewFrames"] = qa_preview_frames
            else:
                _emit(
                    "VISUAL_QA",
                    91,
                    "Snapshot renderStill dilewati (render-worker :8010 tidak aktif saat QA).",
                )

        if qa_preview_frames:
            try:
                _emit(
                    "VISUAL_QA",
                    92,
                    "Membandingkan snapshot hasil TSX berdampingan dengan keyframe referensi...",
                )
                our_b64_list = [
                    str(f.get("dataUrl") or "")
                    for f in qa_preview_frames[:2]
                    if f.get("dataUrl")
                ]
                qa_prompt = (
                    f"Compare the first {min(2, len(reference_frames))} REFERENCE video frames "
                    f"against the last {len(our_b64_list)} RENDERED TSX frames.\n"
                    f"Admin brief: {prompt}\n"
                    f"Vision summary: {vision_summary_text or ''}"
                )
                qa_res = await _call_gemini_for_forge(
                    qa_prompt,
                    reference_image_paths=reference_frames[:2],
                    system_instruction=FORGE_VISUAL_QA_PROMPT,
                    inline_png_b64_images=our_b64_list,
                )
                qa_passed = bool(qa_res.get("passed", True))
                qa_score = int(qa_res.get("score") or 8)
                qa_issues = [str(i) for i in (qa_res.get("issues") or [])]
                qa_fix = str(qa_res.get("fixInstruction") or "").strip()
                qa_report = {
                    "passed": qa_passed,
                    "score": qa_score,
                    "issues": qa_issues,
                    "revised": False,
                }
                _emit(
                    "VISUAL_QA",
                    94,
                    f"Visual QA skor {qa_score}/10 ({'PASS' if qa_passed else 'PERLU REVISI'})"
                    + (f" — {'; '.join(qa_issues[:2])}" if qa_issues else "."),
                )

                if not qa_passed and qa_fix:
                    _emit(
                        "VISUAL_QA",
                        96,
                        "Menjalankan 1x revisi otomatis TSX berdasarkan temuan Visual QA...",
                    )
                    qa_revision_prompt = (
                        f"VISUAL QA REVISION REQUIRED (score {qa_score}/10):\n"
                        f"Issues detected:\n"
                        + "\n".join(f"- {iss}" for iss in qa_issues)
                        + f"\n\nFix Instruction: {qa_fix}\n\n"
                        f"Revise the TSX below so it faithfully matches the reference frames, "
                        f"has rich visual effects, and ZERO text distortion/clipping.\n"
                        f"Current sourceTsx:\n```tsx\n{final_source_tsx}\n```"
                    )
                    revised_draft = await _call_gemini_for_forge(
                        qa_revision_prompt,
                        reference_image_paths=reference_frames[:2],
                    )
                    rev_tsx = str(revised_draft.get("sourceTsx") or "").strip()
                    rev_schema = (
                        revised_draft.get("propsSchema")
                        if isinstance(revised_draft.get("propsSchema"), dict)
                        else final_props_schema
                    )
                    if rev_tsx:
                        rev_compile = await compile_via_render_worker(
                            source_tsx=rev_tsx,
                            slug=final_slug,
                            props_schema=rev_schema,
                            width=width,
                            height=height,
                            fps=60,
                            duration_in_frames=duration_in_frames,
                            render_previews=False,
                        )
                        if rev_compile.get("ok"):
                            final_source_tsx = rev_tsx
                            final_props_schema = rev_schema
                            last_compile["compiledJs"] = rev_compile.get("compiledJs")
                            last_compile["compileMs"] = rev_compile.get("compileMs", 0)
                            qa_report["revised"] = True
                            _emit(
                                "VISUAL_QA",
                                98,
                                f"Revisi Visual QA berhasil dikompilasi ({rev_compile.get('compileMs', 0)}ms).",
                            )
            except Exception as qa_exc:
                _emit(
                    "VISUAL_QA",
                    95,
                    f"Visual QA non-fatal dilewati: {type(qa_exc).__name__}: {str(qa_exc)[:120]}",
                )

    # Persist reference metadata cleanly inside props_schema_json so reloading from dropdown restores audio/duration
    enriched_schema = dict(final_props_schema or {})
    if audio_url:
        enriched_schema["_referenceAudioUrl"] = audio_url
    if duration_in_frames:
        enriched_schema["_referenceDurationFrames"] = duration_in_frames
    if vision_summary_text:
        enriched_schema["_visionSummary"] = vision_summary_text

    return {
        "ok": True,
        "slug": final_slug,
        "name": str((draft or {}).get("name") or final_slug.replace("-", " ").title())[:160],
        "description": str((draft or {}).get("description") or prompt)[:1000],
        "style_tags": [
            str(t).strip().lower()[:40]
            for t in ((draft or {}).get("styleTags") or [])
            if str(t).strip()
        ][:12],
        "props_schema_json": enriched_schema,
        "source_tsx": final_source_tsx,
        "compiled_js": str(last_compile.get("compiledJs") or ""),
        "preview_frames": last_compile.get("previewFrames") or [],
        "warnings": last_compile.get("warnings") or [],
        "compile_ms": int(last_compile.get("compileMs") or 0),
        "fix_attempts": fix_attempts,
        "audio_url": audio_url,
        "duration_in_frames": duration_in_frames,
        "vision_summary": vision_summary_text,
        "qa_report": qa_report,
        "errors": [],
    }


def build_blueprint_for_forged_module(
    *,
    slug: str,
    title: str,
    props_schema_json: dict[str, Any],
    version: int = 1,
    width: int = 1080,
    height: int = 1920,
    duration_in_frames: int = 240,
) -> dict[str, Any]:
    """
    Create a strict, valid `MotionTemplateBlueprint` v1.0 dict referencing `CUSTOM_FORGED_MODULE`
    (without duplicating compiledJs inside templates — resolved dynamically via `customModulesJs` runtime bundle).
    """
    schema = props_schema_json if isinstance(props_schema_json, dict) else {}
    effective_duration = int(
        schema.get("_referenceDurationFrames") or duration_in_frames or 240
    )
    effective_duration = max(60, min(3600, effective_duration))
    effective_audio = str(
        schema.get("_referenceAudioUrl") or "/defaults/negoro-angin/sample-bgm.mp3"
    )

    photos: list[dict[str, Any]] = []
    for idx, p in enumerate(schema.get("photos") or []):
        if not isinstance(p, dict):
            continue
        slot_id = (
            re.sub(
                r"[^a-z0-9_]+", "_", str(p.get("slotId") or f"photo_{idx + 1}").lower()
            ).strip("_")
            or f"photo_{idx + 1}"
        )
        aspect = str(p.get("aspectHint") or "portrait")
        if aspect not in ("portrait", "square", "landscape"):
            aspect = "portrait"
        photos.append(
            {
                "slotId": slot_id,
                "label": str(p.get("label") or f"Foto {idx + 1}")[:60],
                "defaultUrl": str(
                    p.get("defaultUrl") or "/defaults/negoro-angin/photo-main.jpg"
                ),
                "aspectHint": aspect,
            }
        )

    texts: list[dict[str, Any]] = []
    for idx, t in enumerate(schema.get("texts") or []):
        if not isinstance(t, dict):
            continue
        slot_id = (
            re.sub(
                r"[^a-z0-9_]+", "_", str(t.get("slotId") or f"text_{idx + 1}").lower()
            ).strip("_")
            or f"text_{idx + 1}"
        )
        texts.append(
            {
                "slotId": slot_id,
                "label": str(t.get("label") or f"Teks {idx + 1}")[:60],
                "defaultValue": str(t.get("defaultValue") or title)[:200],
            }
        )

    if not texts:
        texts.append(
            {
                "slotId": "headline",
                "label": "Judul Utama",
                "defaultValue": title[:60],
            }
        )

    assets: list[dict[str, Any]] = []
    for idx, a in enumerate(schema.get("assets") or []):
        if not isinstance(a, dict):
            continue
        slot_id = (
            re.sub(
                r"[^a-z0-9_]+", "_", str(a.get("slotId") or f"asset_{idx + 1}").lower()
            ).strip("_")
            or f"asset_{idx + 1}"
        )
        role = str(a.get("role") or "STICKER")
        if role not in ("DEVICE_FRAME", "STICKER", "BACKGROUND", "LOGO"):
            role = "STICKER"
        assets.append(
            {
                "slotId": slot_id,
                "label": str(a.get("label") or f"Asset {idx + 1}")[:60],
                "role": role,
                "defaultUrl": str(
                    a.get("defaultUrl") or "/defaults/assets/oneremo-logo.svg"
                ),
            }
        )

    default_config = (
        schema.get("defaultConfig")
        if isinstance(schema.get("defaultConfig"), dict)
        else {}
    )

    sample_words = [
        {
            "text": texts[0]["defaultValue"],
            "textSlotId": texts[0]["slotId"],
            "atFrame": 0,
            "endFrame": effective_duration // 2,
            "highlight": True,
        }
    ]
    if len(texts) > 1:
        sample_words.append(
            {
                "text": texts[1]["defaultValue"],
                "textSlotId": texts[1]["slotId"],
                "atFrame": effective_duration // 2,
                "endFrame": effective_duration,
                "highlight": False,
            }
        )

    return {
        "version": "1.0",
        "meta": {
            "title": title[:120],
            "width": width,
            "height": height,
            "fps": 60,
            "durationInFrames": effective_duration,
            "bpm": 120,
            "beatFrames": list(range(0, effective_duration, 30)),
        },
        "theme": {
            "lightBackground": "#F4F5F7",
            "darkBackground": "#07080A",
            "primaryTextLight": "#F4F5F7",
            "primaryTextDark": "#07080A",
            "accentColor": "#E6FF2A",
            "secondaryAccent": "#161921",
            "fontHeading": "Syne",
            "fontBody": "Space Grotesk",
        },
        "editableSlots": {
            "photos": photos,
            "texts": texts,
            "assets": assets,
            "audio": {
                "slotId": "bgm_main",
                "label": "Audio BGM",
                "defaultUrl": effective_audio,
                "startFromSec": 0,
                "volume": 0.9,
            },
        },
        "scenes": [
            {
                "id": "forged_main_scene",
                "module": "CUSTOM_FORGED_MODULE",
                "startFrame": 0,
                "durationInFrames": effective_duration,
                "backgroundTheme": "dark",
                "camera": {
                    "zoomFrom": 1.0,
                    "zoomTo": 1.0,
                    "panX": 0.0,
                    "panY": 0.0,
                    "rotateDeg": 0.0,
                    "easing": "easeOut",
                    "shakePreset": "none",
                },
                "transitionOut": {"type": "cut", "durationFrames": 0},
                "props": {
                    "customModuleSlug": slug,
                    "customModuleVersion": version,
                    "moduleConfig": default_config,
                    "words": sample_words,
                    "photoSlots": [p["slotId"] for p in photos],
                    "textSlots": [t["slotId"] for t in texts],
                    "assetSlots": [a["slotId"] for a in assets],
                },
            }
        ],
    }
