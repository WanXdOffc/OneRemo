"""
Admin AI Code Forge Service (`apps/api/app/services/forge_service.py`).

Handles:
1. Calling render-worker `/internal/forge/compile` and `/internal/forge/scan` with `X-Internal-Secret`
   (with safe local Node/tsx fallback when render-worker daemon isn't running during tests/dev).
2. Generating and iterating bespoke React/Remotion (`.tsx`) components via Gemini with
   Remotion Best Practices + Strict Whitelist + Strict Props Contract.
3. Auto-Compile & Self-Fix Loop (max 3 attempts) feeding AST/compile/runtime errors back to Gemini.
4. Building clean `MotionTemplateBlueprint` objects wrapping `CUSTOM_FORGED_MODULE` for Store & AI Memory.
"""

from __future__ import annotations

import asyncio
import json
import re
import subprocess
import uuid
from pathlib import Path
from typing import Any, Callable, Optional

import httpx

from app.core.config import REPO_ROOT, settings
from app.models import CustomModuleKind
from app.services.storage import get_storage_provider

FORGE_SYSTEM_PROMPT = """
You are OneRemo's Principal Remotion Motion Graphics Engineer inside the Admin AI Code Forge.
Your job is to write production-grade, visually breathtaking, 60fps deterministic React/Remotion `.tsx` components.

=== MANDATORY SECURITY & IMPORT WHITELIST ===
You may ONLY import from these exact modules:
1. `react` (e.g. `import React from "react";`)
2. `remotion` (`AbsoluteFill`, `Img`, `Sequence`, `useCurrentFrame`, `useVideoConfig`, `spring`, `interpolate`, `Easing`)
3. `@remotion/google-fonts/*` (e.g. `import { loadFont } from "@remotion/google-fonts/Syne";`)
4. `@remotion/layout-utils` (`fitText`, `measureText`)
5. `@oneremo/primitives` (`WorldCamera`, `WorldNode`, `AutoFitText`, `TreatedPhoto`, `KineticText`, `MotionTile`, `StickerCutout`, `ProceduralBackground`, `StopMotionWrapper`, `evaluateKeyframes`, `loadCuratedFont`, `computeBeatPhysics`, `elasticSpring`, `SPRING_ELASTIC_CONFIG`, `SPRING_SMOOTH_CONFIG`)

NEVER use or import: `fs`, `child_process`, `process.env`, `eval`, `Function`, `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage`, `document.cookie`, dynamic `import(...)`, or any third-party package outside the whitelist.

=== MANDATORY REMOTION BEST PRACTICES ===
- 100% deterministic animation driven ONLY by `useCurrentFrame()`, `useVideoConfig()`, `spring()`, `interpolate()`, or `evaluateKeyframes()`.
- NEVER use CSS `transition`, CSS `@keyframes`, `setTimeout`, `setInterval`, `Date.now()`, or `Math.random()`.
- Always clamp `interpolate(..., { extrapolateLeft: "clamp", extrapolateRight: "clamp" })`.
- Design for crisp 1080x1920 vertical (or responsive `width`/`height` from `useVideoConfig()`) with high editorial contrast, depth layers (`WorldCamera`/`WorldNode`), and smooth easing.
- Keep text readable and never clipped: use `<AutoFitText text={...} maxWidth={Math.round(width * 0.84)} maxFontSize={112} minFontSize={36} maxLines={2} font={theme.fontHeading || "Syne"} textColor={theme.primaryTextLight || "#F4F5F7"} atFrame={6} animation="char_spring_bounce" />` with explicit safe margins (`>= 64px`). NEVER pass `NaN` or undefined numeric values to CSS `fontSize`.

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
  words: Array<{ text: string; atFrame: number; endFrame?: number; emphasis?: boolean }>;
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
  "styleTags": ["editorial", "3d-camera", "kinetic"],
  "propsSchema": {
    "photos": [
      { "slotId": "photo_main", "label": "Foto Utama", "defaultUrl": "/defaults/negoro-angin/photo-main.jpg", "aspectHint": "portrait" }
    ],
    "texts": [
      { "slotId": "headline", "label": "Judul Utama", "defaultValue": "FORGED MOTION", "maxLength": 80 },
      { "slotId": "subtitle", "label": "Subjudul", "defaultValue": "60FPS REMOTION ENGINE", "maxLength": 120 }
    ],
    "assets": [],
    "defaultConfig": {
      "accentHex": "#E6FF2A",
      "speed": 1.0
    }
  },
  "sourceTsx": "import React from \\"react\\";\\n..."
}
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


def _build_deterministic_fallback_module(
    *,
    prompt: str,
    module_kind: CustomModuleKind,
    existing_source_tsx: Optional[str] = None,
    existing_slug: Optional[str] = None,
    existing_name: Optional[str] = None,
    existing_props_schema: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """
    Deterministic high-craft fallback React/Remotion component used when GEMINI_API_KEY
    is unconfigured (e.g. automated tests or offline dev). Uses `<WorldCamera>`, `<WorldNode>`,
    `<AutoFitText>`, and `<TreatedPhoto>` from `@oneremo/primitives`.
    """
    lower_prompt = (prompt or "").lower()
    accent_hex = "#E6FF2A"
    if "merah" in lower_prompt or "red" in lower_prompt:
        accent_hex = "#FF3B30"
    elif "biru" in lower_prompt or "blue" in lower_prompt or "cyan" in lower_prompt:
        accent_hex = "#38BDF8"
    elif "kuning" in lower_prompt or "yellow" in lower_prompt or "lime" in lower_prompt:
        accent_hex = "#E6FF2A"
    elif "ungu" in lower_prompt or "purple" in lower_prompt:
        accent_hex = "#A855F7"

    title_words = [
        w for w in re.findall(r"[A-Za-z0-9]+", prompt or "") if len(w) >= 3
    ][:4]
    base_name = existing_name or (
        " ".join(w.capitalize() for w in title_words) if title_words else "Kinetic Curtain Stage"
    )
    slug = existing_slug or slugify_module_name(f"{base_name}-v1")
    is_overlay = module_kind == CustomModuleKind.EFFECT_OVERLAY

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
                "defaultValue": base_name.upper()[:42],
                "maxLength": 80,
            },
            {
                "slotId": "subtitle",
                "label": "Subjudul",
                "defaultValue": "ADMIN CODE FORGE · 60FPS",
                "maxLength": 120,
            },
        ],
        "assets": [],
        "defaultConfig": {
            "accentHex": accent_hex,
            "curtainFrames": 36,
        },
    }

    if existing_source_tsx and "accentHex" in existing_source_tsx:
        # Apply quick color/speed tweak during offline iteration
        patched = re.sub(
            r'accentHex\s*\|\|\s*"#[0-9A-Fa-f]{6}"',
            f'accentHex || "{accent_hex}"',
            existing_source_tsx,
        )
        return {
            "slug": slug,
            "name": base_name,
            "description": f"Iterated custom forged {module_kind.value}: {prompt[:140]}",
            "styleTags": ["forged", "world-camera", "editorial", "60fps"],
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
  const headline = String(
    texts.headline || words[0]?.text || "{base_name.upper()[:42]}"
  );
  const subtitle = String(
    texts.subtitle || words[1]?.text || "FORGED MOTION ENGINE · 60FPS"
  );
  const heroPhoto = photos.photo_main || Object.values(photos)[0];

  const introSpring = spring({{
    frame,
    fps,
    config: {{ damping: 14, stiffness: 120, mass: 0.9 }},
  }});

  const curtainProgress = interpolate(frame, [0, 28], [0, 1], {{
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  }});

  const cameraKeyframes = [
    {{ frame: 0, x: 0, y: 36, z: -220, zoom: 0.94, rotateZ: -1.8, easing: [0.16, 1, 0.3, 1] as [number, number, number, number] }},
    {{ frame: Math.floor(durationInFrames * 0.45), x: 0, y: 0, z: 0, zoom: 1.03, rotateZ: 0, easing: [0.85, 0, 0.15, 1] as [number, number, number, number] }},
    {{ frame: Math.max(1, durationInFrames - 1), x: 0, y: -20, z: 60, zoom: 1.08, rotateZ: 1.2, easing: [0.16, 1, 0.3, 1] as [number, number, number, number] }},
  ];

  const bgColor = theme.darkBackground || "#07080A";
  const fgColor = theme.primaryTextLight || "#F4F5F7";
  const showPhoto = Boolean(heroPhoto) && !{str(is_overlay).lower()};
  const photoW = isLandscape ? Math.round(width * 0.34) : Math.round(width * 0.66);
  const photoH = isLandscape ? Math.round(height * 0.56) : Math.round(height * 0.4);
  const photoX = isLandscape ? -Math.round(width * 0.24) : 0;
  const photoY = isLandscape ? 0 : -Math.round(height * 0.11);
  const textX = isLandscape && showPhoto ? Math.round(width * 0.2) : 0;
  const textY = isLandscape ? 0 : showPhoto ? Math.round(height * 0.24) : 0;
  const textBoxW = isLandscape && showPhoto ? Math.round(width * 0.44) : Math.round(width * 0.86);

  return (
    <AbsoluteFill style={{{{ backgroundColor: bgColor, overflow: "hidden" }}}}>
      <WorldCamera
        cameraKeyframes={{cameraKeyframes}}
        motionBlurIntensity={{1.0}}
        driftIntensity={{0.8}}
      >
        {{/* Background Architectural Grid Layer */}}
        <WorldNode x={{0}} y={{0}} z={{-420}} depthBlur={{2}}>
          <div
            style={{{{
              width: width * 1.4,
              height: height * 1.4,
              backgroundImage: `radial-gradient(circle at 50% 35%, ${{accent}}22 0%, transparent 58%), linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)`,
              backgroundSize: "100% 100%, 72px 72px, 72px 72px",
            }}}}
          />
        </WorldNode>

        {{/* Optional Treated Photo Card */}}
        {{showPhoto && (
          <WorldNode x={{photoX}} y={{photoY}} z={{-60}} rotateZ={{interpolate(introSpring, [0, 1], [-6, -2])}}>
            <div
              style={{{{
                width: photoW,
                height: photoH,
                opacity: introSpring,
                transform: `scale(${{interpolate(introSpring, [0, 1], [0.86, 1])}})`,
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

        {{/* Foreground Kinetic Typography */}}
        <WorldNode x={{textX}} y={{textY}} z={{60}}>
          <div
            style={{{{
              width: textBoxW,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 24,
              textAlign: "center",
            }}}}
          >
            <div
              style={{{{
                border: `2px solid ${{accent}}`,
                backgroundColor: `${{accent}}18`,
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
              maxWidth={{textBoxW}}
              maxFontSize={{isLandscape ? 104 : 118}}
              minFontSize={{44}}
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

      {{/* Split Editorial Curtain Reveal */}}
      <div
        style={{{{
          position: "absolute",
          top: 0,
          left: 0,
          width: "50%",
          height: "100%",
          backgroundColor: "#07080A",
          borderRight: `3px solid ${{accent}}`,
          transform: `translateX(${{-curtainProgress * 105}}%)`,
          pointerEvents: "none",
        }}}}
      />
      <div
        style={{{{
          position: "absolute",
          top: 0,
          right: 0,
          width: "50%",
          height: "100%",
          backgroundColor: "#07080A",
          borderLeft: `3px solid ${{accent}}`,
          transform: `translateX(${{curtainProgress * 105}}%)`,
          pointerEvents: "none",
        }}}}
      />
    </AbsoluteFill>
  );
}}
'''
    return {
        "slug": slug,
        "name": base_name,
        "description": f"Admin-forged {module_kind.value} component: {(prompt or base_name)[:160]}",
        "styleTags": ["forged", "world-camera", "editorial", "60fps"],
        "propsSchema": props_schema,
        "sourceTsx": source_tsx,
    }


async def _call_gemini_for_forge(
    user_prompt: str,
    reference_image_paths: Optional[list[Path]] = None,
) -> dict[str, Any]:
    """Call Gemini API across configured 4-tier model chain to generate/fix Forge TSX JSON."""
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

    last_error: Optional[Exception] = None
    for model_name in settings.gemini_model_chain:
        try:
            resp = await asyncio.to_thread(
                client.models.generate_content,
                model=model_name,
                contents=parts,
                config=types.GenerateContentConfig(
                    system_instruction=FORGE_SYSTEM_PROMPT,
                    temperature=0.35,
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
    """
    Fallback in-process compilation using render-worker's `compileForgeTsx` via `tsx`
    when the render-worker HTTP server (:8010) is not running (e.g. pytest or local CLI).
    """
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
    Falls back cleanly to local `compileForgeTsx` when render-worker HTTP server is offline.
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
            if res.status_code == 404:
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
        # Seamless fallback to local esbuild + AST scanner in render-worker package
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


def _extract_audio_and_duration_from_video(
    video_path: Path,
) -> tuple[Optional[str], int]:
    """
    Extract permanent MP3 audio track and durationInFrames (60fps) from a reference video
    via FFmpeg/ffprobe so the Forge live preview plays the reference audio seamlessly.
    """
    duration_frames = 240
    try:
        probe = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(video_path),
            ],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        raw_sec = float((probe.stdout or "").strip() or "0")
        if raw_sec > 1.0:
            duration_frames = max(120, min(1800, int(round(raw_sec * 60))))
    except Exception:
        pass

    audio_url: Optional[str] = None
    try:
        tmp_mp3 = video_path.parent / f"forge_audio_{uuid.uuid4().hex[:8]}.mp3"
        proc = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(video_path),
                "-vn",
                "-acodec",
                "libmp3lame",
                "-b:a",
                "192k",
                str(tmp_mp3),
            ],
            capture_output=True,
            text=True,
            timeout=25,
            check=False,
        )
        if proc.returncode == 0 and tmp_mp3.is_file() and tmp_mp3.stat().st_size > 1000:
            storage = get_storage_provider()
            key = f"uploads/forge_audio/{tmp_mp3.name}"
            audio_url = storage.save_bytes(
                tmp_mp3.read_bytes(), key, content_type="audio/mpeg"
            )
            try:
                tmp_mp3.unlink()
            except OSError:
                pass
    except Exception:
        pass

    return audio_url, duration_frames


async def generate_or_iterate_forged_module(
    *,
    prompt: str,
    module_kind: CustomModuleKind,
    aspect_ratio: str = "9:16",
    reference_video_path: Optional[Path] = None,
    existing_module: Optional[dict[str, Any]] = None,
    render_previews: bool = False,
    max_fix_attempts: int = 3,
    on_progress: Optional[Callable[[str, int, str], None]] = None,
) -> dict[str, Any]:
    """
    Generate or iterate a React/Remotion TSX module with an automatic
    AST-scan + esbuild compile + self-fix loop (up to `max_fix_attempts`).
    """
    def _emit(stage: str, pct: int, msg: str) -> None:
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

    reference_frames: list[Path] = []
    audio_url: Optional[str] = None
    duration_in_frames = 240

    if reference_video_path and reference_video_path.is_file():
        _emit(
            "VISION_ANALYSIS",
            22,
            "Mengekstrak keyframe visual & track audio dari video referensi...",
        )
        try:
            from app.services.tiktok_scraper import extract_reference_keyframes

            kf_dir = reference_video_path.parent / "forge_keyframes"
            kf_dir.mkdir(parents=True, exist_ok=True)
            reference_frames = await asyncio.to_thread(
                extract_reference_keyframes,
                reference_video_path,
                kf_dir,
                max_frames=4,
            )
            audio_url, duration_in_frames = await asyncio.to_thread(
                _extract_audio_and_duration_from_video,
                reference_video_path,
            )
            _emit(
                "VISION_ANALYSIS",
                35,
                f"Ekstraksi selesai: {len(reference_frames)} keyframe visual"
                + (
                    f" + audio permanen ({duration_in_frames}f @ 60fps)."
                    if audio_url
                    else "."
                ),
            )
        except Exception as exc:
            _emit("VISION_ANALYSIS", 35, f"Analisis video referensi dilewati: {exc}")

    use_gemini = _has_real_gemini_key()

    if existing_module:
        base_instruction = (
            f"ITERATE / REVISE EXISTING FORGED MODULE:\n"
            f"- Existing slug: {existing_module['slug']}\n"
            f"- Existing name: {existing_module['name']}\n"
            f"- Module kind: {module_kind.value}\n"
            f"- Canvas: {width}x{height} @ 60fps ({duration_in_frames} frames)\n"
            f"- Admin Revision Request: {prompt}\n\n"
            f"CURRENT propsSchema:\n{json.dumps(existing_module.get('props_schema_json') or {}, indent=2)}\n\n"
            f"CURRENT sourceTsx:\n```tsx\n{existing_module['source_tsx']}\n```\n\n"
            f"Keep the same slug `{existing_module['slug']}` unless explicitly asked to rename, "
            f"preserve working editableSlots, and apply the requested visual/motion revision."
        )
    else:
        base_instruction = (
            f"CREATE A NEW CUSTOM FORGED REMOTION MODULE:\n"
            f"- Module kind: {module_kind.value}\n"
            f"- Target canvas: {width}x{height} @ 60fps ({aspect_ratio}, {duration_in_frames} frames)\n"
            f"- Admin Creative Brief: {prompt}\n"
            f"- Reference frames attached: {len(reference_frames)}\n"
            f"Produce a polished, fluid, motion-graphics-grade component using @oneremo/primitives "
            f"(WorldCamera/WorldNode/AutoFitText/TreatedPhoto/KineticText/evaluateKeyframes where fitting)."
        )

    draft: Optional[dict[str, Any]] = None
    last_compile: dict[str, Any] = {}
    fix_attempts = 0

    for attempt in range(1, max_fix_attempts + 1):
        fix_attempts = attempt
        if attempt == 1:
            _emit(
                "GENERATING_TSX",
                48,
                "Menulis kode komponen React/Remotion (.tsx) via AI..."
                if use_gemini
                else "Menghasilkan komponen React/Remotion (.tsx) (offline fallback)...",
            )
            if use_gemini:
                try:
                    draft = await _call_gemini_for_forge(base_instruction, reference_frames)
                except Exception as exc:
                    _emit(
                        "GENERATING_TSX",
                        55,
                        f"Gemini API fallback aktif ({type(exc).__name__}); menggunakan template deterministik.",
                    )
                    draft = _build_deterministic_fallback_module(
                        prompt=prompt,
                        module_kind=module_kind,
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
                draft = _build_deterministic_fallback_module(
                    prompt=prompt,
                    module_kind=module_kind,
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
                62 + (attempt - 1) * 10,
                f"Auto Self-Fix #{attempt - 1}: memperbaiki {len(last_compile.get('errors') or [])} error compile/keamanan...",
            )
            repair_prompt = (
                f"The previous TSX failed security/compile/runtime verification:\n{errors_text}\n\n"
                f"Fix ALL errors strictly while keeping the visual design and Strict Props Contract.\n"
                f"Previous sourceTsx:\n```tsx\n{(draft or {}).get('sourceTsx', '')}\n```"
            )
            if use_gemini:
                try:
                    draft = await _call_gemini_for_forge(repair_prompt)
                except Exception:
                    draft = _build_deterministic_fallback_module(
                        prompt=prompt,
                        module_kind=module_kind,
                        existing_slug=existing_module["slug"]
                        if existing_module
                        else None,
                    )
            else:
                draft = _build_deterministic_fallback_module(
                    prompt=prompt,
                    module_kind=module_kind,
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
            "COMPILING_ESBUILD",
            78 if attempt == 1 else min(92, 78 + attempt * 5),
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
            _emit(
                "COMPILING_ESBUILD",
                94,
                f"AST Security PASS · esbuild selesai dalam {int(last_compile.get('compileMs') or 0)}ms.",
            )
            return {
                "ok": True,
                "slug": slug,
                "name": str((draft or {}).get("name") or slug.replace("-", " ").title())[:160],
                "description": str((draft or {}).get("description") or prompt)[:1000],
                "style_tags": [
                    str(t).strip().lower()[:40]
                    for t in ((draft or {}).get("styleTags") or [])
                    if str(t).strip()
                ][:12],
                "props_schema_json": props_schema,
                "source_tsx": source_tsx,
                "compiled_js": str(last_compile.get("compiledJs") or ""),
                "preview_frames": last_compile.get("previewFrames") or [],
                "warnings": last_compile.get("warnings") or [],
                "compile_ms": int(last_compile.get("compileMs") or 0),
                "fix_attempts": fix_attempts,
                "audio_url": audio_url,
                "duration_in_frames": duration_in_frames,
                "errors": [],
            }

    return {
        "ok": False,
        "errors": last_compile.get("errors")
        or ["Gagal mengompilasi modul setelah 3 percobaan self-fix."],
        "fix_attempts": fix_attempts,
        "source_tsx": str((draft or {}).get("sourceTsx") or ""),
        "audio_url": audio_url,
        "duration_in_frames": duration_in_frames,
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

    photos: list[dict[str, Any]] = []
    for idx, p in enumerate(schema.get("photos") or []):
        if not isinstance(p, dict):
            continue
        slot_id = re.sub(r"[^a-z0-9_]+", "_", str(p.get("slotId") or f"photo_{idx + 1}").lower()).strip("_") or f"photo_{idx + 1}"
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
        slot_id = re.sub(r"[^a-z0-9_]+", "_", str(t.get("slotId") or f"text_{idx + 1}").lower()).strip("_") or f"text_{idx + 1}"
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
        slot_id = re.sub(r"[^a-z0-9_]+", "_", str(a.get("slotId") or f"asset_{idx + 1}").lower()).strip("_") or f"asset_{idx + 1}"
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
            "endFrame": duration_in_frames // 2,
            "highlight": True,
        }
    ]
    if len(texts) > 1:
        sample_words.append(
            {
                "text": texts[1]["defaultValue"],
                "textSlotId": texts[1]["slotId"],
                "atFrame": duration_in_frames // 2,
                "endFrame": duration_in_frames,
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
            "durationInFrames": duration_in_frames,
            "bpm": 120,
            "beatFrames": [0, 30, 60, 90, 120, 150, 180, 210],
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
                "defaultUrl": "/defaults/negoro-angin/sample-bgm.mp3",
                "startFromSec": 0,
                "volume": 0.9,
            },
        },
        "scenes": [
            {
                "id": "forged_main_scene",
                "module": "CUSTOM_FORGED_MODULE",
                "startFrame": 0,
                "durationInFrames": duration_in_frames,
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
