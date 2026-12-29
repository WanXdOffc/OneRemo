"""
Self-Growing Motion Knowledge Base (`ai_motion_recipes`) backed by PostgreSQL + pgvector.

Capabilities:
- 768-dim semantic embeddings via Google GenAI (`gemini-embedding-001`, output_dimensionality=768)
  with deterministic local fallback when offline/unconfigured in tests.
- Strict privacy sanitizer removing personal user photo/audio/asset URLs before persistence.
- Hybrid vector + quality-score recall (`0.75 * cosine_similarity + 0.25 * normalized_quality`).
- Idempotent Golden Example seeding (`seed_initial_recipes`) and implicit/explicit quality gate updates.
"""

from __future__ import annotations

import asyncio
import copy
import hashlib
import json
import math
import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import REPO_ROOT, settings
from app.core.database import AsyncSessionLocal
from app.models import (
    AIMotionRecipe,
    Project,
    RecipeFeedback,
    RecipeFeedbackRating,
    RecipeStatus,
    RecipeType,
    Template,
    TemplateSourceType,
)
from app.services.catalog_registry import PHOTO_BLOCKED_MODULES

EXAMPLES_DIR = REPO_ROOT / "shared" / "examples"
EMBEDDING_DIM = 768

DEFAULT_SAFE_PHOTOS: tuple[str, ...] = (
    "/defaults/negoro-angin/photo-main.jpg",
    "/defaults/jedag-jedug/photo-1.png",
    "/defaults/jedag-jedug/photo-2.png",
    "/defaults/jedag-jedug/photo-3.png",
    "/defaults/jj-timur/photo-1.png",
    "/defaults/jj-timur/photo-2.png",
)

DEFAULT_SAFE_ASSETS: dict[str, str] = {
    "DEVICE_FRAME": "/defaults/assets/iphone-pro-silver.png",
    "STICKER": "/defaults/assets/paper-plane-pink.svg",
    "LOGO": "/defaults/assets/oneremo-logo.svg",
    "BACKGROUND": "/defaults/negoro-angin/photo-main.jpg",
}

DEFAULT_SAFE_AUDIO = "/defaults/negoro-angin/sample-bgm.mp3"

_PRIVATE_URL_RE = re.compile(
    r"^(https?://|data:|blob:|/storage/|storage/|local_storage/)", re.IGNORECASE
)


@dataclass
class RecalledRecipe:
    id: str
    title: str
    recipe_type: str
    primary_style: str
    tags: list[str]
    visual_description: str
    recipe_payload_json: dict[str, Any]
    quality_score: float
    cosine_similarity: float
    combined_score: float
    usage_count: int


# =============================================================================
# 1. Privacy & Reusability Sanitizer
# =============================================================================


def _is_safe_default_url(url: str) -> bool:
    u = (url or "").strip()
    return u.startswith("/defaults/") and ".." not in u


def _scrub_nested_private_urls(node: Any, photo_idx: list[int]) -> Any:
    if isinstance(node, list):
        return [_scrub_nested_private_urls(item, photo_idx) for item in node]
    if isinstance(node, dict):
        out: dict[str, Any] = {}
        for k, v in node.items():
            if isinstance(v, str) and _PRIVATE_URL_RE.match(v.strip()):
                low_k = k.lower()
                if "audio" in low_k or v.lower().endswith((".mp3", ".wav", ".m4a", ".ogg")):
                    out[k] = DEFAULT_SAFE_AUDIO
                elif "asset" in low_k or "logo" in low_k or "sticker" in low_k:
                    out[k] = DEFAULT_SAFE_ASSETS["LOGO"]
                else:
                    out[k] = DEFAULT_SAFE_PHOTOS[photo_idx[0] % len(DEFAULT_SAFE_PHOTOS)]
                    photo_idx[0] += 1
            else:
                out[k] = _scrub_nested_private_urls(v, photo_idx)
        return out
    return node


def sanitize_recipe_payload(blueprint_json: dict[str, Any]) -> dict[str, Any]:
    """
    Strip ALL personal user photo/audio/asset URLs and replace with clean `/defaults/...`
    placeholders while preserving 100% of scene structure, keyframes, curves, fonts, theme, and FX.
    """
    payload = copy.deepcopy(blueprint_json)
    photo_counter = [0]

    # 1. Sanitize editableSlots
    slots = payload.get("editableSlots")
    if isinstance(slots, dict):
        photos = slots.get("photos")
        if isinstance(photos, list):
            for idx, slot in enumerate(photos):
                if isinstance(slot, dict):
                    url = str(slot.get("defaultUrl") or "")
                    if not _is_safe_default_url(url):
                        slot["defaultUrl"] = DEFAULT_SAFE_PHOTOS[idx % len(DEFAULT_SAFE_PHOTOS)]

        assets = slots.get("assets")
        if isinstance(assets, list):
            for slot in assets:
                if isinstance(slot, dict):
                    url = str(slot.get("defaultUrl") or "")
                    if url and not _is_safe_default_url(url):
                        role = str(slot.get("role") or "LOGO").upper()
                        slot["defaultUrl"] = DEFAULT_SAFE_ASSETS.get(
                            role, DEFAULT_SAFE_ASSETS["LOGO"]
                        )

        audio = slots.get("audio")
        if isinstance(audio, dict):
            url = str(audio.get("defaultUrl") or "")
            if url and not _is_safe_default_url(url):
                audio["defaultUrl"] = DEFAULT_SAFE_AUDIO

    # 2. Sanitize any direct image URLs inside FREEFORM_MOTION_CANVAS layers.content
    scenes = payload.get("scenes")
    if isinstance(scenes, list):
        for scene in scenes:
            if not isinstance(scene, dict):
                continue
            props = scene.get("props")
            if scene.get("module") == "FREEFORM_MOTION_CANVAS" and isinstance(props, dict):
                layers = props.get("layers")
                if isinstance(layers, list):
                    for layer in layers:
                        if (
                            isinstance(layer, dict)
                            and layer.get("type") == "image"
                            and isinstance(layer.get("content"), str)
                            and not _is_safe_default_url(layer["content"])
                        ):
                            layer["content"] = DEFAULT_SAFE_PHOTOS[
                                photo_counter[0] % len(DEFAULT_SAFE_PHOTOS)
                            ]
                            photo_counter[0] += 1

    # 3. Final recursive safety sweep for any lingering http(s)/storage/data URLs
    return _scrub_nested_private_urls(payload, photo_counter)


# =============================================================================
# 2. Recipe Metadata Extraction
# =============================================================================


def blueprint_uses_freeform(blueprint_json: dict[str, Any]) -> bool:
    scenes = blueprint_json.get("scenes") or []
    return any(
        isinstance(s, dict) and s.get("module") == "FREEFORM_MOTION_CANVAS"
        for s in scenes
    )


def extract_recipe_metadata(
    blueprint_json: dict[str, Any],
    *,
    title_override: Optional[str] = None,
    tags_override: Optional[list[str]] = None,
    visual_description_override: Optional[str] = None,
    primary_style_override: Optional[str] = None,
) -> dict[str, Any]:
    """Derive recipe_type, primary_style, tags, and visual_description from a Blueprint JSON."""
    meta = blueprint_json.get("meta") or {}
    theme = blueprint_json.get("theme") or {}
    global_fx = blueprint_json.get("globalFx") or {}
    color_grade = blueprint_json.get("colorGrade") or "none"
    scenes = [s for s in (blueprint_json.get("scenes") or []) if isinstance(s, dict)]
    modules = [str(s.get("module")) for s in scenes if s.get("module")]
    unique_modules = list(dict.fromkeys(modules))

    uses_freeform = "FREEFORM_MOTION_CANVAS" in unique_modules
    recipe_type = (
        RecipeType.FREEFORM_EFFECT
        if uses_freeform
        else RecipeType.FULL_BLUEPRINT
    )

    # Infer primary_style when not explicitly passed
    if primary_style_override:
        primary_style = primary_style_override.strip().upper()[:64]
    elif uses_freeform:
        primary_style = "FREEFORM_CUSTOM"
    elif any(
        m in unique_modules
        for m in ("SCRAPBOOK_COLLAGE_JOURNEY", "POLAROID_TABLE_SHOWCASE", "SUNLIT_MINIMAL_TYPO")
    ):
        primary_style = "SCRAPBOOK_COLLAGE"
    elif any(m in unique_modules for m in ("PHOTO_VELOCITY_CUT", "JJ_MULTICAM_VELOCITY")):
        primary_style = "JJ_VELOCITY"
    elif "CODE_EDITOR_WINDOW" in unique_modules:
        primary_style = "VSCODE_MACRO"
    elif any(m in unique_modules for m in ("KINETIC_3D_GRID_STAGE", "KINETIC_TYPO_SOLO")):
        primary_style = "KINETIC_LYRICS_3D"
    elif any(m in unique_modules for m in ("IOS_CHAT_NOTIFICATION", "NOTES_STORY_TYPING")):
        primary_style = "CHAT_UI_STORY"
    elif any(m in unique_modules for m in ("FILM_STRIP_ROLL", "VHS_RETRO_CAMCORDER")):
        primary_style = "ANALOG_FILM_VHS"
    elif any(m in unique_modules for m in ("PHONE_MOCKUP_STAGE", "VINYL_TURNTABLE", "SYNCED_LYRICS_VIEW")):
        primary_style = "EDITORIAL_PHONE_VINYL"
    else:
        primary_style = "MIXED_MOTION"

    transitions = list(
        dict.fromkeys(
            str((s.get("transitionOut") or {}).get("type"))
            for s in scenes
            if (s.get("transitionOut") or {}).get("type") not in (None, "cut")
        )
    )
    shakes = list(
        dict.fromkeys(
            str((s.get("camera") or {}).get("shakePreset"))
            for s in scenes
            if (s.get("camera") or {}).get("shakePreset") not in (None, "none")
        )
    )

    auto_tags: list[str] = []
    auto_tags.append(primary_style.lower())
    for m in unique_modules[:6]:
        auto_tags.append(m.lower())
    for t in transitions[:4]:
        auto_tags.append(f"transition:{t}")
    for sh in shakes[:3]:
        auto_tags.append(f"shake:{sh}")
    if color_grade and color_grade != "none":
        auto_tags.append(f"grade:{color_grade}")
    if global_fx.get("lightLeak") and global_fx.get("lightLeak") != "none":
        auto_tags.append(f"light_leak:{global_fx['lightLeak']}")
    if theme.get("fontHeading"):
        auto_tags.append(f"font:{str(theme['fontHeading']).lower()}")
    if uses_freeform:
        auto_tags.append("freeform_canvas")
        auto_tags.append("custom_keyframes")

    merged_tags: list[str] = []
    for raw_tag in (tags_override or []) + auto_tags:
        cleaned = str(raw_tag).strip().lower()[:48]
        if cleaned and cleaned not in merged_tags:
            merged_tags.append(cleaned)
    merged_tags = merged_tags[:20]

    title = (title_override or str(meta.get("title") or "AI Motion Recipe")).strip()[:160]

    if visual_description_override and visual_description_override.strip():
        visual_description = visual_description_override.strip()
    else:
        width = meta.get("width", 1080)
        height = meta.get("height", 1920)
        bpm = meta.get("bpm")
        bpm_str = f", {bpm} BPM" if bpm else ""
        visual_description = (
            f"{title} — style {primary_style} ({width}x{height}{bpm_str}, {len(scenes)} scenes). "
            f"Modules: {', '.join(unique_modules) or 'custom'}. "
            f"Typography: {theme.get('fontHeading', 'Playfair Display')} + {theme.get('fontBody', 'DM Sans')}. "
            f"Transitions: {', '.join(transitions) or 'cut'}. "
            f"Color grade: {color_grade}."
        )

    return {
        "title": title,
        "recipe_type": recipe_type,
        "primary_style": primary_style,
        "tags": merged_tags,
        "visual_description": visual_description,
        "uses_freeform_canvas": uses_freeform,
    }


# =============================================================================
# 3. 768-Dim Vector Embeddings (Gemini `gemini-embedding-001` + Safe Offline Fallback)
# =============================================================================


def _l2_normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec))
    if norm <= 1e-12:
        out = [0.0] * len(vec)
        if out:
            out[0] = 1.0
        return out
    return [v / norm for v in vec]


def _deterministic_local_embedding(text_input: str, dim: int = EMBEDDING_DIM) -> list[float]:
    """Deterministic bag-of-tokens + character n-gram projection to 768-dim unit vector (offline/test fallback)."""
    vec = [0.0] * dim
    normalized = re.sub(r"[^a-z0-9_:\-\s]+", " ", (text_input or "").lower()).strip()
    tokens = normalized.split()
    features: list[str] = list(tokens)
    for tok in tokens:
        if len(tok) >= 4:
            for i in range(len(tok) - 2):
                features.append(f"g:{tok[i : i + 3]}")
    if not features:
        features = ["empty"]

    for feat in features:
        digest = hashlib.sha256(feat.encode("utf-8")).digest()
        idx1 = int.from_bytes(digest[0:4], "big") % dim
        idx2 = int.from_bytes(digest[4:8], "big") % dim
        sign1 = 1.0 if (digest[8] & 1) == 0 else -1.0
        sign2 = 1.0 if (digest[9] & 1) == 0 else -1.0
        vec[idx1] += sign1 * 1.0
        vec[idx2] += sign2 * 0.5

    return _l2_normalize(vec)


def _has_real_gemini_key() -> bool:
    key = (settings.gemini_api_key or "").strip()
    return bool(key) and "your-gemini-api-key" not in key.lower()


def generate_recipe_embedding(
    text_input: str,
    *,
    allow_local_fallback: bool = True,
) -> list[float]:
    """Generate a 768-dim L2-normalized embedding via Google GenAI `gemini-embedding-001`."""
    cleaned = (text_input or "").strip()[:6000]
    if not cleaned:
        cleaned = "motion graphics video recipe"

    if _has_real_gemini_key():
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(
                api_key=settings.gemini_api_key.strip(),
                http_options=types.HttpOptions(timeout=8_000),
            )
            resp = client.models.embed_content(
                model=settings.gemini_embedding_model,
                contents=cleaned,
                config=types.EmbedContentConfig(output_dimensionality=EMBEDDING_DIM),
            )
            embeddings = getattr(resp, "embeddings", None) or []
            if embeddings and getattr(embeddings[0], "values", None):
                values = [float(x) for x in embeddings[0].values]
                if len(values) == EMBEDDING_DIM:
                    return _l2_normalize(values)
        except Exception as exc:
            if not allow_local_fallback:
                raise
            print(
                f"[RECIPE MEMORY] Embedding API fallback to deterministic local vector ({type(exc).__name__}: {exc})",
                flush=True,
            )

    if not allow_local_fallback:
        raise RuntimeError("GEMINI_API_KEY belum dikonfigurasi untuk embedding.")
    return _deterministic_local_embedding(cleaned, EMBEDDING_DIM)


def build_embedding_source_text(
    *,
    title: str,
    primary_style: str,
    tags: list[str],
    visual_description: str,
) -> str:
    tag_str = ", ".join(tags)
    return (
        f"Title: {title}\n"
        f"Style: {primary_style}\n"
        f"Tags: {tag_str}\n"
        f"Description: {visual_description}"
    )


# =============================================================================
# 4. Semantic Vector + Quality Recall (`recall_top_recipes`)
# =============================================================================


def recipe_uses_photo_modules(recipe_payload_json: dict[str, Any]) -> bool:
    """Return True if a stored recipe contains any photo-blocked collage/velocity module or image layers."""
    if not isinstance(recipe_payload_json, dict):
        return False
    scenes = recipe_payload_json.get("scenes") or []
    for scene in scenes:
        if not isinstance(scene, dict):
            continue
        mod = str(scene.get("module") or "")
        if mod in PHOTO_BLOCKED_MODULES:
            return True
        if mod == "FREEFORM_MOTION_CANVAS":
            props = scene.get("props") or {}
            layers = props.get("layers") or []
            if any(
                isinstance(layer, dict) and layer.get("type") == "image"
                for layer in layers
            ):
                return True
    return False


async def recall_top_recipes(
    db: AsyncSession,
    query_text: str,
    primary_style: Optional[str] = None,
    limit: int = 3,
    *,
    increment_usage: bool = True,
    exclude_photo_modules: bool = False,
) -> list[RecalledRecipe]:
    """
    Search VERIFIED recipes (quality_score >= 1.0) in pgvector using combined ranking:
        score = 0.75 * cosine_similarity + 0.25 * normalized_quality_score
    When `exclude_photo_modules=True` (Zero-Photo / Pure-Lyrics mode), filters out ALL
    photo-collage recipes so they are NEVER injected into zero-photo projects.
    Increments `usage_count += 1` for returned recipes when `increment_usage=True`.
    """
    full_query = f"Style: {primary_style or 'ANY'}\nQuery: {query_text}"
    query_vec = await asyncio.to_thread(generate_recipe_embedding, full_query)

    cosine_dist = AIMotionRecipe.embedding.cosine_distance(query_vec)
    cosine_sim = (1.0 - cosine_dist).label("cosine_similarity")
    norm_quality = func.least(
        1.0, func.greatest(0.0, AIMotionRecipe.quality_score / 10.0)
    )
    combined_score = (0.75 * (1.0 - cosine_dist) + 0.25 * norm_quality).label(
        "combined_score"
    )

    safe_limit = max(1, min(limit, 10))
    fetch_limit = max(safe_limit * 5, 15) if exclude_photo_modules else safe_limit

    stmt = (
        select(AIMotionRecipe, cosine_sim, combined_score)
        .where(
            AIMotionRecipe.status == RecipeStatus.VERIFIED,
            AIMotionRecipe.quality_score >= 1.0,
        )
        .order_by(combined_score.desc())
        .limit(fetch_limit)
    )

    rows = (await db.execute(stmt)).all()

    recalled: list[RecalledRecipe] = []
    used_any = False
    for recipe, sim_val, comb_val in rows:
        if exclude_photo_modules and recipe_uses_photo_modules(
            recipe.recipe_payload_json
        ):
            continue
        if increment_usage:
            recipe.usage_count = (recipe.usage_count or 0) + 1
            used_any = True
        recalled.append(
            RecalledRecipe(
                id=str(recipe.id),
                title=recipe.title,
                recipe_type=recipe.recipe_type.value,
                primary_style=recipe.primary_style,
                tags=list(recipe.tags or []),
                visual_description=recipe.visual_description,
                recipe_payload_json=recipe.recipe_payload_json,
                quality_score=float(recipe.quality_score),
                cosine_similarity=round(float(sim_val or 0.0), 4),
                combined_score=round(float(comb_val or 0.0), 4),
                usage_count=int(recipe.usage_count or 0),
            )
        )
        if len(recalled) >= safe_limit:
            break

    if increment_usage and used_any:
        await db.commit()

    return recalled


# =============================================================================
# 5. Recipe Upsert & Implicit Render Quality Signal
# =============================================================================


async def get_or_create_recipe_for_project(
    db: AsyncSession,
    project: Project,
    *,
    creator_user_id: Optional[uuid.UUID] = None,
    custom_title: Optional[str] = None,
    custom_tags: Optional[list[str]] = None,
    note: Optional[str] = None,
    initial_status: RecipeStatus = RecipeStatus.CANDIDATE,
) -> AIMotionRecipe:
    """Find existing recipe linked to project/template or extract, sanitize, embed, and persist a new one."""
    existing_res = await db.execute(
        select(AIMotionRecipe)
        .where(
            (AIMotionRecipe.source_project_id == project.id)
            | (AIMotionRecipe.source_template_id == project.template_id)
        )
        .order_by(AIMotionRecipe.created_at.desc())
        .limit(1)
    )
    existing = existing_res.scalar_one_or_none()
    if existing is not None:
        if custom_title and custom_title.strip():
            existing.title = custom_title.strip()[:160]
        if custom_tags:
            merged = list(dict.fromkeys([t.strip().lower() for t in custom_tags if t.strip()] + list(existing.tags or [])))
            existing.tags = merged[:20]
        if note and note.strip() and note.strip() not in existing.visual_description:
            existing.visual_description = f"{existing.visual_description} | Note: {note.strip()[:240]}"
            emb_text = build_embedding_source_text(
                title=existing.title,
                primary_style=existing.primary_style,
                tags=list(existing.tags or []),
                visual_description=existing.visual_description,
            )
            existing.embedding = await asyncio.to_thread(
                generate_recipe_embedding, emb_text
            )
        return existing

    # Load template blueprint if needed
    tpl = project.template if "template" in project.__dict__ and project.template is not None else None
    if tpl is None:
        tpl_res = await db.execute(
            select(Template).where(Template.id == project.template_id)
        )
        tpl = tpl_res.scalar_one()

    sanitized = sanitize_recipe_payload(tpl.blueprint_json)
    meta = extract_recipe_metadata(
        sanitized,
        title_override=custom_title or project.title or tpl.title,
        tags_override=custom_tags,
        visual_description_override=(
            f"{tpl.description} | Note: {note.strip()[:240]}"
            if note and note.strip()
            else (tpl.description if tpl.description else None)
        ),
    )

    emb_text = build_embedding_source_text(
        title=meta["title"],
        primary_style=meta["primary_style"],
        tags=meta["tags"],
        visual_description=meta["visual_description"],
    )
    embedding = await asyncio.to_thread(generate_recipe_embedding, emb_text)

    recipe = AIMotionRecipe(
        source_template_id=tpl.id,
        source_project_id=project.id,
        creator_user_id=creator_user_id or project.user_id,
        title=meta["title"],
        recipe_type=meta["recipe_type"],
        primary_style=meta["primary_style"],
        tags=meta["tags"],
        visual_description=meta["visual_description"],
        recipe_payload_json=sanitized,
        embedding=embedding,
        status=initial_status,
        quality_score=0.0,
        usage_count=0,
        upvotes=0,
        downvotes=0,
    )
    db.add(recipe)
    await db.flush()
    return recipe


async def record_implicit_render_signal(
    db: AsyncSession,
    project: Project,
) -> Optional[AIMotionRecipe]:
    """
    Implicit Quality Signal: when a render_job for an AI-generated template reaches DONE,
    boost its recipe by +2.0 quality_score (and create/verify it if not downvoted).
    """
    tpl = project.template if "template" in project.__dict__ and project.template is not None else None
    if tpl is None:
        tpl_res = await db.execute(
            select(Template).where(Template.id == project.template_id)
        )
        tpl = tpl_res.scalar_one_or_none()
    if tpl is None:
        return None

    # Only apply automatic implicit boost for AI-generated templates
    if tpl.source_type not in (
        TemplateSourceType.AI_TIKTOK,
        TemplateSourceType.AI_PROMPT,
        TemplateSourceType.AI_HYBRID,
    ):
        return None

    # Skip if user already downvoted this project
    down_res = await db.execute(
        select(RecipeFeedback.id).where(
            RecipeFeedback.project_id == project.id,
            RecipeFeedback.rating == RecipeFeedbackRating.DOWN,
        )
    )
    if down_res.scalar_one_or_none() is not None:
        return None

    recipe = await get_or_create_recipe_for_project(
        db,
        project,
        creator_user_id=project.user_id,
        initial_status=RecipeStatus.VERIFIED,
    )
    if recipe.status == RecipeStatus.REJECTED:
        return recipe

    recipe.quality_score = float(recipe.quality_score or 0.0) + 2.0
    if recipe.quality_score >= 1.0:
        recipe.status = RecipeStatus.VERIFIED

    await db.flush()
    print(
        f"[RECIPE MEMORY] Implicit render DONE signal +2.0 -> recipe='{recipe.title}' "
        f"(id={recipe.id}, score={recipe.quality_score:.1f}, status={recipe.status.value})",
        flush=True,
    )
    return recipe


# =============================================================================
# 6. Idempotent Golden Examples Seeder (`seed_initial_recipes`)
# =============================================================================


async def seed_initial_recipes(
    db: Optional[AsyncSession] = None,
) -> dict[str, int]:
    """
    Idempotently index all Golden Examples in `shared/examples/*.json` as VERIFIED
    recipes with `quality_score = 5.0` so AI Recipe Memory works on day 1.
    """
    owns_session = db is None
    session = db if db is not None else AsyncSessionLocal()

    inserted = 0
    skipped = 0

    try:
        # Ensure pgvector extension exists (safe no-op if already enabled)
        await session.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))

        json_files = sorted(EXAMPLES_DIR.glob("*.json"))
        for path in json_files:
            raw = json.loads(path.read_text(encoding="utf-8"))
            sanitized = sanitize_recipe_payload(raw)
            meta = extract_recipe_metadata(sanitized)

            # Idempotency check by title & golden-seed tag
            seed_tag = f"golden:{path.stem}"
            if seed_tag not in meta["tags"]:
                meta["tags"] = [seed_tag] + meta["tags"][:19]

            existing_res = await session.execute(
                select(AIMotionRecipe).where(
                    AIMotionRecipe.title == meta["title"],
                    AIMotionRecipe.source_template_id.is_(None),
                )
            )
            if existing_res.scalar_one_or_none() is not None:
                skipped += 1
                continue

            emb_text = build_embedding_source_text(
                title=meta["title"],
                primary_style=meta["primary_style"],
                tags=meta["tags"],
                visual_description=meta["visual_description"],
            )
            embedding = await asyncio.to_thread(generate_recipe_embedding, emb_text)

            recipe = AIMotionRecipe(
                source_template_id=None,
                source_project_id=None,
                creator_user_id=None,
                title=meta["title"],
                recipe_type=meta["recipe_type"],
                primary_style=meta["primary_style"],
                tags=meta["tags"],
                visual_description=meta["visual_description"],
                recipe_payload_json=sanitized,
                embedding=embedding,
                status=RecipeStatus.VERIFIED,
                quality_score=5.0,
                usage_count=0,
                upvotes=1,
                downvotes=0,
            )
            session.add(recipe)
            inserted += 1

        await session.commit()
        print(
            f"[RECIPE MEMORY] seed_initial_recipes complete: inserted={inserted}, skipped={skipped}",
            flush=True,
        )
        return {"inserted": inserted, "skipped": skipped, "total_files": len(json_files)}
    finally:
        if owns_session:
            await session.close()
