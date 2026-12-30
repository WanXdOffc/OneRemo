"""
Admin AI Code Forge Router (`apps/api/app/routers/admin_forge.py`)
+ Async Forge Job Queue & Polling (`POST /generate`, `POST /iterate`, `GET /jobs/{job_id}`)
+ Runtime Bundle Endpoint (`GET /api/custom-modules/runtime-bundle`).
"""

from __future__ import annotations

import asyncio
import base64
import hmac
import re
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, AsyncIterator, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal, get_db
from app.deps import log_admin_action, require_admin
from app.models import (
    AIMotionRecipe,
    CustomModule,
    CustomModuleKind,
    CustomModuleStatus,
    RecipeStatus,
    RecipeType,
    Template,
    TemplateCategory,
    TemplateSourceType,
    TemplateStatus,
    User,
    UserAsset,
)
from app.schemas.blueprint import MotionTemplateBlueprint
from app.services.catalog_registry import (
    register_forged_module_in_catalog,
    unregister_forged_module_from_catalog,
)
from app.services.forge_service import (
    build_blueprint_for_forged_module,
    compile_via_render_worker,
    generate_or_iterate_forged_module,
    slugify_module_name,
)
from app.services.recipe_memory import (
    build_embedding_source_text,
    generate_recipe_embedding,
    sanitize_recipe_payload,
)
from app.services.storage import get_storage_provider
from app.services.tiktok_scraper import (
    ScrapedMedia,
    cleanup_scrape_dir,
    scrape_reference_video,
)

router = APIRouter(prefix="/api/admin/forge", tags=["Admin AI Code Forge"])
runtime_router = APIRouter(
    prefix="/api/custom-modules", tags=["Custom Modules Runtime"]
)


# =============================================================================
# Async Forge Job State Store (in-memory live telemetry + task references)
# =============================================================================


@dataclass
class ForgeJobState:
    job_id: str
    admin_id: str
    mode: Literal["GENERATE", "ITERATE"]
    status: Literal["QUEUED", "RUNNING", "DONE", "FAILED"] = "QUEUED"
    stage: str = "QUEUED"
    progress_percent: int = 0
    progress_log: list[str] = field(default_factory=list)
    fix_attempts: int = 0
    compile_ms: int = 0
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    error_message: Optional[str] = None
    audio_url: Optional[str] = None
    duration_in_frames: int = 240
    vision_summary: Optional[str] = None
    qa_report: Optional[dict[str, Any]] = None
    preview_frames: list[dict[str, Any]] = field(default_factory=list)
    module: Optional[dict[str, Any]] = None
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def push(self, stage: str, progress_percent: int, message: str) -> None:
        self.stage = stage
        self.progress_percent = max(0, min(100, int(progress_percent)))
        if stage not in ("DONE", "FAILED", "QUEUED"):
            self.status = "RUNNING"
        ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
        self.progress_log.append(f"[{ts}] [{stage}] {message}")
        if len(self.progress_log) > 60:
            self.progress_log = self.progress_log[-60:]
        self.updated_at = datetime.now(timezone.utc).isoformat()

    def to_dict(self) -> dict[str, Any]:
        return {
            "job_id": self.job_id,
            "mode": self.mode,
            "status": self.status,
            "stage": self.stage,
            "progress_percent": self.progress_percent,
            "progress_log": list(self.progress_log),
            "fix_attempts": self.fix_attempts,
            "compile_ms": self.compile_ms,
            "warnings": list(self.warnings),
            "errors": list(self.errors),
            "error_message": self.error_message,
            "audio_url": self.audio_url,
            "duration_in_frames": self.duration_in_frames,
            "vision_summary": self.vision_summary,
            "qa_report": self.qa_report,
            "preview_frames": list(self.preview_frames),
            "module": self.module,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }


_FORGE_JOBS: dict[str, ForgeJobState] = {}
_FORGE_TASKS: set[asyncio.Task[Any]] = set()
_MAX_CACHED_JOBS = 150


def _store_forge_job(job: ForgeJobState) -> None:
    _FORGE_JOBS[job.job_id] = job
    if len(_FORGE_JOBS) > _MAX_CACHED_JOBS:
        oldest_key = next(iter(_FORGE_JOBS))
        if oldest_key != job.job_id:
            _FORGE_JOBS.pop(oldest_key, None)


@asynccontextmanager
async def _open_bg_db(app_instance: Any) -> AsyncIterator[AsyncSession]:
    """
    Open an async DB session for background Forge jobs.
    Honors FastAPI `dependency_overrides[get_db]` in automated tests; otherwise uses `AsyncSessionLocal`.
    """
    override = getattr(app_instance, "dependency_overrides", {}).get(get_db)
    if override is not None:
        agen = override()
        db = await agen.__anext__()
        try:
            yield db
        finally:
            try:
                await agen.aclose()
            except Exception:
                pass
        return

    async with AsyncSessionLocal() as db:
        yield db


# =============================================================================
# Request / Response Schemas
# =============================================================================


class CustomModuleResponse(BaseModel):
    id: UUID
    slug: str
    name: str
    module_kind: CustomModuleKind
    description: str
    style_tags: list[str]
    source_tsx: str
    compiled_js: str
    props_schema_json: dict[str, Any]
    preview_image_url: Optional[str] = None
    status: CustomModuleStatus
    version: int
    created_by: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime


class ForgeCompileApiRequest(BaseModel):
    source_tsx: str = Field(min_length=1)
    slug: Optional[str] = None
    props_schema_json: dict[str, Any] = Field(default_factory=dict)
    sample_props: dict[str, Any] = Field(default_factory=dict)
    width: int = Field(default=1080)
    height: int = Field(default=1920)
    fps: int = Field(default=60)
    duration_in_frames: int = Field(default=240, ge=60, le=1800)
    render_previews: bool = False


class ForgeGenerateRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=4000)
    module_kind: CustomModuleKind = CustomModuleKind.SCENE_MODULE
    aspect_ratio: Literal["9:16", "1:1", "4:5", "16:9"] = "9:16"
    video_url: Optional[str] = None
    uploaded_video_asset_id: Optional[UUID] = None
    existing_module_id: Optional[UUID] = None
    render_previews: bool = False


class ForgeModuleUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description: Optional[str] = None
    module_kind: Optional[CustomModuleKind] = None
    style_tags: Optional[list[str]] = None
    source_tsx: Optional[str] = None
    props_schema_json: Optional[dict[str, Any]] = None
    status: Optional[CustomModuleStatus] = None
    render_previews: bool = False


class ForgePromoteRequest(BaseModel):
    mode: Literal["TO_AI_REGISTRY", "TO_STORE_CATALOG"]
    store_title: Optional[str] = Field(default=None, max_length=160)
    store_description: Optional[str] = None
    store_category: TemplateCategory = TemplateCategory.SHOWCASE
    price_idr: int = Field(default=39000, ge=0)
    original_price_idr: Optional[int] = Field(default=None, ge=0)
    is_featured: bool = False


def _serialize_module(mod: CustomModule) -> CustomModuleResponse:
    return CustomModuleResponse(
        id=mod.id,
        slug=mod.slug,
        name=mod.name,
        module_kind=mod.module_kind,
        description=mod.description,
        style_tags=list(mod.style_tags or []),
        source_tsx=mod.source_tsx,
        compiled_js=mod.compiled_js,
        props_schema_json=dict(mod.props_schema_json or {}),
        preview_image_url=mod.preview_image_url,
        status=mod.status,
        version=mod.version,
        created_by=mod.created_by,
        created_at=mod.created_at,
        updated_at=mod.updated_at,
    )


def _sanitize_preview_image_url(value: Any) -> Optional[str]:
    """Strict guard ensuring `preview_image_url` written to PostgreSQL is ALWAYS `str | None`."""
    if value is None:
        return None
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned if cleaned else None
    print(
        f"[ADMIN FORGE] WARNING: Invalid preview_image_url type ({type(value).__name__}); forcing None to protect TSX save.",
        flush=True,
    )
    return None


async def _save_preview_frame_if_present(
    slug: str, preview_frames: list[dict[str, Any]]
) -> Optional[str]:
    """Persist first base64 PNG preview frame to LocalStorageProvider and return its `public_url: str | None`."""
    if not preview_frames:
        return None
    data_url = str(preview_frames[0].get("dataUrl") or "")
    if not data_url.startswith("data:image/png;base64,"):
        return None
    try:
        raw_bytes = base64.b64decode(data_url.split(",", 1)[1])
        storage = get_storage_provider()
        safe_slug = re.sub(r"[^a-z0-9_-]+", "-", slug.lower())[:64] or "module"
        key = f"forge_previews/{safe_slug}_{uuid.uuid4().hex[:8]}.png"
        stored = await storage.save_bytes(key, raw_bytes, content_type="image/png")
        public_url = getattr(stored, "public_url", stored)
        return _sanitize_preview_image_url(public_url)
    except Exception as exc:
        print(
            f"[ADMIN FORGE] WARNING: Failed to persist preview frame for '{slug}': {exc}",
            flush=True,
        )
        return None


async def _ensure_unique_slug(
    db: AsyncSession, desired_slug: str, exclude_id: Optional[UUID] = None
) -> str:
    base = slugify_module_name(desired_slug)
    candidate = base
    suffix = 2
    while True:
        stmt = select(CustomModule.id).where(CustomModule.slug == candidate)
        if exclude_id is not None:
            stmt = stmt.where(CustomModule.id != exclude_id)
        existing = (await db.execute(stmt)).scalar_one_or_none()
        if existing is None:
            return candidate
        candidate = f"{base[:68]}-{suffix}"
        suffix += 1


async def _scrape_reference_strict(
    db: AsyncSession,
    *,
    job: ForgeJobState,
    video_url: Optional[str],
    uploaded_video_asset_id: Optional[UUID],
) -> Optional[ScrapedMedia]:
    """
    STRICT reference acquisition via `scrape_reference_video` (`app.services.tiktok_scraper`).
    NEVER silently skips when `video_url` or `uploaded_video_asset_id` is provided!
    Raises an actionable RuntimeError so the job immediately halts as FAILED.
    """
    has_asset = uploaded_video_asset_id is not None
    cleaned_url = (video_url or "").strip()
    has_url = bool(cleaned_url)

    if not has_asset and not has_url:
        return None

    scrape_job_key = f"forge_{job.job_id[:12]}"

    if has_asset:
        job.push("SCRAPING", 10, "Membaca video MP4 referensi & mengekstrak audio permanen...")
        asset_res = await db.execute(
            select(UserAsset).where(UserAsset.id == uploaded_video_asset_id)
        )
        asset = asset_res.scalar_one_or_none()
        if asset is None or not asset.storage_key:
            raise RuntimeError(
                "Aset video MP4 referensi tidak ditemukan di database. Silakan unggah ulang MP4."
            )
        candidate = (settings.resolved_local_storage_path / asset.storage_key).resolve()
        if not candidate.is_file():
            raise RuntimeError(
                f"File MP4 referensi tidak ditemukan di storage lokal ({asset.original_name}). Silakan unggah ulang."
            )
        try:
            scraped = await scrape_reference_video(scrape_job_key, str(candidate))
        except Exception as exc:
            raise RuntimeError(
                f"Gagal memproses file MP4 referensi ({asset.original_name}): {exc}"
            ) from exc
        job.push(
            "SCRAPING",
            18,
            f"Video MP4 referensi siap: {asset.original_name}"
            + (
                " · audio permanen terekstrak."
                if scraped.public_audio_url
                else " (tanpa track audio)."
            ),
        )
        return scraped

    # TikTok / URL reference
    if not cleaned_url.startswith(("http://", "https://")):
        raise RuntimeError(
            "URL video referensi tidak valid (harus diawali http:// atau https://). Silakan periksa link atau upload MP4 lokal."
        )

    job.push("SCRAPING", 10, f"Mengunduh video referensi dari URL ({cleaned_url[:64]}) via yt-dlp...")
    try:
        scraped = await asyncio.wait_for(
            scrape_reference_video(scrape_job_key, cleaned_url),
            timeout=50.0,
        )
    except asyncio.TimeoutError as exc:
        raise RuntimeError(
            "Gagal mengunduh link TikTok: timeout melebihi 50 detik. Silakan coba upload MP4 lokal."
        ) from exc
    except Exception as exc:
        raise RuntimeError(
            f"Gagal mengunduh link TikTok: {exc}. Silakan coba upload MP4 lokal."
        ) from exc

    job.push(
        "SCRAPING",
        18,
        f'Video berhasil diunduh: "{scraped.source_title[:50]}"'
        + (
            " · audio permanen tersimpan."
            if scraped.public_audio_url
            else " (tanpa track audio)."
        ),
    )
    return scraped


# =============================================================================
# Background Pipeline Executor for Async Forge Jobs
# =============================================================================


async def _execute_forge_job(
    *,
    job: ForgeJobState,
    body: ForgeGenerateRequest,
    admin_id: UUID,
    app_instance: Any,
) -> None:
    scraped_media: Optional[ScrapedMedia] = None
    try:
        async with _open_bg_db(app_instance) as db:
            existing_row: Optional[CustomModule] = None
            existing_dict: Optional[dict[str, Any]] = None

            if body.existing_module_id is not None:
                existing_row = (
                    await db.execute(
                        select(CustomModule).where(
                            CustomModule.id == body.existing_module_id
                        )
                    )
                ).scalar_one_or_none()
                if existing_row is None:
                    job.status = "FAILED"
                    job.stage = "FAILED"
                    job.error_message = "Modul existing untuk iterasi tidak ditemukan."
                    job.errors = [job.error_message]
                    job.push("FAILED", 100, job.error_message)
                    return
                existing_dict = {
                    "slug": existing_row.slug,
                    "name": existing_row.name,
                    "source_tsx": existing_row.source_tsx,
                    "props_schema_json": existing_row.props_schema_json,
                }

            # STRICT: fails fast if video_url / uploaded_video_asset_id cannot be scraped/read!
            scraped_media = await _scrape_reference_strict(
                db,
                job=job,
                video_url=body.video_url,
                uploaded_video_asset_id=body.uploaded_video_asset_id,
            )

            gen = await generate_or_iterate_forged_module(
                prompt=body.prompt,
                module_kind=body.module_kind,
                aspect_ratio=body.aspect_ratio,
                scraped_media=scraped_media,
                existing_module=existing_dict,
                render_previews=body.render_previews,
                max_fix_attempts=3,
                on_progress=job.push,
            )

            job.fix_attempts = int(gen.get("fix_attempts") or 1)
            job.audio_url = gen.get("audio_url")
            job.duration_in_frames = int(gen.get("duration_in_frames") or 240)
            job.vision_summary = gen.get("vision_summary")
            job.qa_report = gen.get("qa_report")

            if not gen.get("ok"):
                err_list = [str(e) for e in (gen.get("errors") or [])]
                summary = (
                    err_list[0]
                    if err_list
                    else "AI gagal menghasilkan kode TSX yang lolos AST security scan & compile."
                )
                job.status = "FAILED"
                job.stage = "FAILED"
                job.errors = err_list or [summary]
                job.error_message = summary
                job.push("FAILED", 100, summary)
                return

            preview_url = _sanitize_preview_image_url(
                await _save_preview_frame_if_present(
                    gen["slug"], gen.get("preview_frames") or []
                )
            )

            if existing_row is not None:
                before_snapshot = {
                    "version": existing_row.version,
                    "status": existing_row.status.value,
                }
                existing_row.name = gen["name"]
                existing_row.description = gen["description"]
                existing_row.module_kind = body.module_kind
                existing_row.style_tags = gen["style_tags"]
                existing_row.source_tsx = gen["source_tsx"]
                existing_row.compiled_js = gen["compiled_js"]
                existing_row.props_schema_json = gen["props_schema_json"]
                if preview_url is not None:
                    existing_row.preview_image_url = preview_url
                existing_row.preview_image_url = _sanitize_preview_image_url(
                    existing_row.preview_image_url
                )
                existing_row.version += 1
                await db.commit()
                await db.refresh(existing_row)

                if existing_row.status in (
                    CustomModuleStatus.PUBLISHED_FOR_AI,
                    CustomModuleStatus.PUBLISHED_STORE,
                ):
                    register_forged_module_in_catalog(
                        slug=existing_row.slug,
                        name=existing_row.name,
                        description=existing_row.description,
                        module_kind=existing_row.module_kind.value,
                        style_tags=list(existing_row.style_tags or []),
                        props_schema_json=dict(existing_row.props_schema_json or {}),
                        version=existing_row.version,
                    )

                await log_admin_action(
                    db,
                    admin_id=admin_id,
                    action="FORGE_ITERATE_MODULE",
                    target_type="custom_module",
                    target_id=str(existing_row.id),
                    before=before_snapshot,
                    after={"slug": existing_row.slug, "version": existing_row.version},
                )
                mod = existing_row
            else:
                unique_slug = await _ensure_unique_slug(db, gen["slug"])
                mod = CustomModule(
                    slug=unique_slug,
                    name=gen["name"],
                    module_kind=body.module_kind,
                    description=gen["description"],
                    style_tags=gen["style_tags"],
                    source_tsx=gen["source_tsx"],
                    compiled_js=gen["compiled_js"],
                    props_schema_json=gen["props_schema_json"],
                    preview_image_url=_sanitize_preview_image_url(preview_url),
                    status=CustomModuleStatus.DRAFT,
                    version=1,
                    created_by=admin_id,
                )
                db.add(mod)
                await db.commit()
                await db.refresh(mod)

                await log_admin_action(
                    db,
                    admin_id=admin_id,
                    action="FORGE_GENERATE_MODULE",
                    target_type="custom_module",
                    target_id=str(mod.id),
                    before=None,
                    after={"slug": mod.slug, "module_kind": mod.module_kind.value},
                )

            job.module = _serialize_module(mod).model_dump(mode="json")
            job.compile_ms = int(gen.get("compile_ms") or 0)
            job.warnings = list(gen.get("warnings") or [])
            job.preview_frames = list(gen.get("preview_frames") or [])
            job.status = "DONE"
            job.push(
                "DONE",
                100,
                f'Modul "{mod.slug}" v{mod.version} siap diputar 60fps ({job.compile_ms}ms).',
            )
    except Exception as exc:
        msg = str(exc)[:600] if isinstance(exc, RuntimeError) else f"{type(exc).__name__}: {str(exc)[:500]}"
        job.status = "FAILED"
        job.stage = "FAILED"
        job.error_message = msg
        job.errors = [msg]
        job.push("FAILED", 100, msg)
    finally:
        if scraped_media is not None:
            cleanup_scrape_dir(scraped_media.scrape_dir)


def _enqueue_forge_job(
    *,
    mode: Literal["GENERATE", "ITERATE"],
    body: ForgeGenerateRequest,
    admin: User,
    request: Request,
) -> dict[str, Any]:
    job_id = str(uuid.uuid4())
    job = ForgeJobState(
        job_id=job_id,
        admin_id=str(admin.id),
        mode=mode,
        status="QUEUED",
        stage="QUEUED",
        progress_percent=5,
    )
    job.push(
        "QUEUED",
        5,
        "Job Forge diterima — memulai pipeline AI Code Forge..."
        if mode == "GENERATE"
        else "Job iterasi diterima — memuat versi modul sebelumnya...",
    )
    _store_forge_job(job)

    task = asyncio.create_task(
        _execute_forge_job(
            job=job,
            body=body,
            admin_id=admin.id,
            app_instance=request.app,
        )
    )
    _FORGE_TASKS.add(task)
    task.add_done_callback(_FORGE_TASKS.discard)
    return job.to_dict()


# =============================================================================
# 1. Public / Internal Runtime Bundle (`GET /api/custom-modules/runtime-bundle`)
# =============================================================================


@runtime_router.get("/runtime-bundle")
async def get_custom_modules_runtime_bundle(
    include_drafts: bool = Query(default=False),
    x_internal_secret: Optional[str] = Header(default=None, alias="X-Internal-Secret"),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    is_internal = bool(
        x_internal_secret
        and settings.internal_api_secret
        and hmac.compare_digest(x_internal_secret, settings.internal_api_secret)
    )
    allowed_statuses = [
        CustomModuleStatus.PUBLISHED_FOR_AI,
        CustomModuleStatus.PUBLISHED_STORE,
    ]
    if is_internal or include_drafts:
        allowed_statuses.append(CustomModuleStatus.DRAFT)

    res = await db.execute(
        select(CustomModule).where(CustomModule.status.in_(allowed_statuses))
    )
    rows = res.scalars().all()
    modules_map: dict[str, str] = {}
    versions_map: dict[str, int] = {}
    for row in rows:
        if row.compiled_js:
            modules_map[row.slug] = row.compiled_js
            versions_map[row.slug] = row.version

    return {
        "modules": modules_map,
        "versions": versions_map,
        "count": len(modules_map),
    }


# =============================================================================
# 2. Admin Forge Endpoints (Protected by `require_admin`)
# =============================================================================


@router.get("/modules", response_model=list[CustomModuleResponse])
async def list_forge_modules(
    status_filter: Optional[CustomModuleStatus] = Query(default=None, alias="status"),
    module_kind: Optional[CustomModuleKind] = Query(default=None),
    q: Optional[str] = Query(default=None),
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[CustomModuleResponse]:
    stmt = select(CustomModule).order_by(CustomModule.updated_at.desc())
    if status_filter is not None:
        stmt = stmt.where(CustomModule.status == status_filter)
    if module_kind is not None:
        stmt = stmt.where(CustomModule.module_kind == module_kind)
    rows = (await db.execute(stmt)).scalars().all()
    if q and q.strip():
        needle = q.strip().lower()
        rows = [
            r
            for r in rows
            if needle in r.slug.lower()
            or needle in r.name.lower()
            or needle in (r.description or "").lower()
        ]
    return [_serialize_module(r) for r in rows]


@router.get("/modules/{module_id}", response_model=CustomModuleResponse)
async def get_forge_module(
    module_id: UUID,
    _admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> CustomModuleResponse:
    mod = (
        await db.execute(select(CustomModule).where(CustomModule.id == module_id))
    ).scalar_one_or_none()
    if mod is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Custom module tidak ditemukan.",
        )
    return _serialize_module(mod)


@router.post("/compile")
async def compile_forge_source(
    body: ForgeCompileApiRequest,
    _admin: User = Depends(require_admin),
) -> dict[str, Any]:
    """Direct AST security scan + esbuild compilation (< 50ms) for the live Admin Code Editor."""
    result = await compile_via_render_worker(
        source_tsx=body.source_tsx,
        slug=body.slug or "forge-live-preview",
        props_schema=body.props_schema_json,
        sample_props=body.sample_props,
        width=body.width,
        height=body.height,
        fps=body.fps,
        duration_in_frames=body.duration_in_frames,
        render_previews=body.render_previews,
    )
    return {
        "ok": bool(result.get("ok")),
        "compiled_js": str(result.get("compiledJs") or ""),
        "errors": list(result.get("errors") or []),
        "warnings": list(result.get("warnings") or []),
        "imports": list(result.get("imports") or []),
        "compile_ms": int(result.get("compileMs") or 0),
        "preview_frames": list(result.get("previewFrames") or []),
    }


@router.post("/generate", status_code=status.HTTP_202_ACCEPTED)
async def forge_generate_module(
    body: ForgeGenerateRequest,
    request: Request,
    admin: User = Depends(require_admin),
) -> dict[str, Any]:
    """Async job entrypoint (< 50ms): queues background Forge TSX generation + compile + self-fix."""
    return _enqueue_forge_job(
        mode="GENERATE",
        body=body,
        admin=admin,
        request=request,
    )


@router.post("/iterate", status_code=status.HTTP_202_ACCEPTED)
async def forge_iterate_module(
    body: ForgeGenerateRequest,
    request: Request,
    admin: User = Depends(require_admin),
) -> dict[str, Any]:
    """Async job entrypoint (< 50ms): queues background Forge TSX revision on an existing module."""
    if body.existing_module_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="existing_module_id wajib diisi untuk endpoint /iterate.",
        )
    return _enqueue_forge_job(
        mode="ITERATE",
        body=body,
        admin=admin,
        request=request,
    )


@router.get("/jobs/{job_id}")
async def get_forge_job_status(
    job_id: str,
    _admin: User = Depends(require_admin),
) -> dict[str, Any]:
    """Live polling endpoint for async Forge generate/iterate jobs."""
    job = _FORGE_JOBS.get(job_id)
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Forge job '{job_id}' tidak ditemukan atau sudah kadaluwarsa.",
        )
    return job.to_dict()


@router.put("/modules/{module_id}")
async def update_forge_module(
    module_id: UUID,
    body: ForgeModuleUpdateRequest,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    mod = (
        await db.execute(select(CustomModule).where(CustomModule.id == module_id))
    ).scalar_one_or_none()
    if mod is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Custom module tidak ditemukan.",
        )

    before_snapshot = {
        "name": mod.name,
        "status": mod.status.value,
        "version": mod.version,
    }
    preview_frames: list[dict[str, Any]] = []
    compile_ms = 0
    warnings: list[str] = []

    if body.source_tsx is not None:
        compile_res = await compile_via_render_worker(
            source_tsx=body.source_tsx,
            slug=mod.slug,
            props_schema=body.props_schema_json or mod.props_schema_json,
            render_previews=body.render_previews,
        )
        if not compile_res.get("ok"):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail={
                    "message": "Kode TSX gagal AST security scan atau compile esbuild.",
                    "errors": compile_res.get("errors") or [],
                },
            )
        mod.source_tsx = body.source_tsx
        mod.compiled_js = str(compile_res.get("compiledJs") or "")
        mod.version += 1
        preview_frames = list(compile_res.get("previewFrames") or [])
        compile_ms = int(compile_res.get("compileMs") or 0)
        warnings = list(compile_res.get("warnings") or [])
        saved_preview = _sanitize_preview_image_url(
            await _save_preview_frame_if_present(mod.slug, preview_frames)
        )
        if saved_preview is not None:
            mod.preview_image_url = saved_preview
        mod.preview_image_url = _sanitize_preview_image_url(mod.preview_image_url)

    if body.name is not None:
        mod.name = body.name.strip()
    if body.description is not None:
        mod.description = body.description
    if body.module_kind is not None:
        mod.module_kind = body.module_kind
    if body.style_tags is not None:
        mod.style_tags = body.style_tags
    if body.props_schema_json is not None:
        mod.props_schema_json = body.props_schema_json
    if body.status is not None:
        mod.status = body.status

    await db.commit()
    await db.refresh(mod)

    if mod.status in (
        CustomModuleStatus.PUBLISHED_FOR_AI,
        CustomModuleStatus.PUBLISHED_STORE,
    ):
        register_forged_module_in_catalog(
            slug=mod.slug,
            name=mod.name,
            description=mod.description,
            module_kind=mod.module_kind.value,
            style_tags=list(mod.style_tags or []),
            props_schema_json=dict(mod.props_schema_json or {}),
            version=mod.version,
        )
    else:
        unregister_forged_module_from_catalog(mod.slug)

    await log_admin_action(
        db,
        admin_id=admin.id,
        action="FORGE_UPDATE_MODULE",
        target_type="custom_module",
        target_id=str(mod.id),
        before=before_snapshot,
        after={
            "name": mod.name,
            "status": mod.status.value,
            "version": mod.version,
        },
    )

    return {
        "module": _serialize_module(mod).model_dump(mode="json"),
        "preview_frames": preview_frames,
        "compile_ms": compile_ms,
        "warnings": warnings,
    }


@router.delete("/modules/{module_id}")
async def delete_forge_module(
    module_id: UUID,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    mod = (
        await db.execute(select(CustomModule).where(CustomModule.id == module_id))
    ).scalar_one_or_none()
    if mod is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Custom module tidak ditemukan.",
        )

    slug = mod.slug
    await db.delete(mod)
    await db.commit()
    unregister_forged_module_from_catalog(slug)

    await log_admin_action(
        db,
        admin_id=admin.id,
        action="FORGE_DELETE_MODULE",
        target_type="custom_module",
        target_id=str(module_id),
        before={"slug": slug},
        after=None,
    )
    return {"deleted": True, "module_id": str(module_id), "slug": slug}


@router.post("/modules/{module_id}/promote")
async def promote_forge_module(
    module_id: UUID,
    body: ForgePromoteRequest,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    mod = (
        await db.execute(select(CustomModule).where(CustomModule.id == module_id))
    ).scalar_one_or_none()
    if mod is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Custom module tidak ditemukan.",
        )
    if not mod.compiled_js or not mod.compiled_js.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Modul belum memiliki compiled_js valid. Compile terlebih dahulu.",
        )

    before_status = mod.status.value
    title = (body.store_title or mod.name).strip()[:160]
    description = (body.store_description or mod.description or title).strip()

    blueprint_dict = build_blueprint_for_forged_module(
        slug=mod.slug,
        title=title,
        props_schema_json=mod.props_schema_json or {},
        version=mod.version,
    )
    validated_bp = MotionTemplateBlueprint.model_validate(blueprint_dict).model_dump(
        mode="json", exclude_none=True
    )

    created_template: Optional[Template] = None

    if body.mode == "TO_STORE_CATALOG":
        mod.status = CustomModuleStatus.PUBLISHED_STORE

        base_tpl_slug = slugify_module_name(f"forged-{mod.slug}")
        tpl_slug = base_tpl_slug
        idx = 2
        while (
            await db.execute(select(Template.id).where(Template.slug == tpl_slug))
        ).scalar_one_or_none() is not None:
            tpl_slug = f"{base_tpl_slug[:70]}-{idx}"
            idx += 1

        created_template = Template(
            slug=tpl_slug,
            title=title,
            description=description,
            category=body.store_category,
            price_idr=body.price_idr,
            original_price_idr=body.original_price_idr,
            is_public_store=True,
            is_featured=body.is_featured,
            status=TemplateStatus.PUBLISHED,
            source_type=TemplateSourceType.STORE,
            creator_id=admin.id,
            thumbnail_url=mod.preview_image_url,
            blueprint_json=validated_bp,
        )
        db.add(created_template)
        await db.flush()
    else:
        if mod.status != CustomModuleStatus.PUBLISHED_STORE:
            mod.status = CustomModuleStatus.PUBLISHED_FOR_AI

    register_forged_module_in_catalog(
        slug=mod.slug,
        name=mod.name,
        description=mod.description,
        module_kind=mod.module_kind.value,
        style_tags=list(mod.style_tags or []),
        props_schema_json=dict(mod.props_schema_json or {}),
        version=mod.version,
    )

    sanitized_payload = sanitize_recipe_payload(validated_bp)
    tags = list(dict.fromkeys([*(mod.style_tags or []), "forged", mod.slug]))[:20]
    visual_desc = (
        f"Admin Forged Custom Module `{mod.slug}` ({mod.module_kind.value}): "
        f"{mod.description or mod.name}. Tags: {', '.join(tags)}."
    )
    emb_text = build_embedding_source_text(
        title=mod.name,
        primary_style="CUSTOM_FORGED",
        tags=tags,
        visual_description=visual_desc,
    )
    embedding = generate_recipe_embedding(emb_text, allow_local_fallback=True)

    recipe = AIMotionRecipe(
        source_template_id=created_template.id if created_template else None,
        creator_user_id=admin.id,
        title=mod.name[:160],
        recipe_type=(
            RecipeType.FREEFORM_EFFECT
            if mod.module_kind == CustomModuleKind.EFFECT_OVERLAY
            else RecipeType.FULL_BLUEPRINT
        ),
        primary_style="CUSTOM_FORGED",
        tags=tags,
        visual_description=visual_desc,
        recipe_payload_json=sanitized_payload,
        embedding=embedding,
        status=RecipeStatus.VERIFIED,
        quality_score=9.5,
        upvotes=1,
    )
    db.add(recipe)
    await db.commit()
    await db.refresh(mod)
    await db.refresh(recipe)
    if created_template is not None:
        await db.refresh(created_template)

    await log_admin_action(
        db,
        admin_id=admin.id,
        action=(
            "FORGE_PROMOTE_STORE"
            if body.mode == "TO_STORE_CATALOG"
            else "FORGE_PROMOTE_AI"
        ),
        target_type="custom_module",
        target_id=str(mod.id),
        before={"status": before_status},
        after={
            "status": mod.status.value,
            "mode": body.mode,
            "recipe_id": str(recipe.id),
            "template_id": str(created_template.id) if created_template else None,
            "template_slug": created_template.slug if created_template else None,
        },
    )

    return {
        "module": _serialize_module(mod).model_dump(mode="json"),
        "promoted_mode": body.mode,
        "recipe_id": str(recipe.id),
        "template_id": str(created_template.id) if created_template else None,
        "template_slug": created_template.slug if created_template else None,
    }
