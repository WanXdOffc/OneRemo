from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import log_admin_action, require_admin
from app.models import (
    AIMotionRecipe,
    AssetFileType,
    Project,
    RecipeFeedback,
    RenderJob,
    Template,
    User,
    UserAsset,
    UserRole,
)
from app.services.storage import get_storage_provider

router = APIRouter(
    prefix="/api/admin/moderation",
    tags=["Admin: Content Moderation"],
    dependencies=[Depends(require_admin)],
)


class ModerationDeleteOptions(BaseModel):
    also_ban_user: bool = False
    ban_reason: Optional[str] = Field(default=None, max_length=500)


class ModerationProjectItem(BaseModel):
    id: UUID
    user_id: UUID
    user_email: Optional[str] = None
    user_name: Optional[str] = None
    user_is_banned: bool = False
    template_id: UUID
    title: str
    preview_urls: list[str]
    render_count: int
    latest_render_mp4_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ModerationAssetItem(BaseModel):
    id: UUID
    user_id: UUID
    user_email: Optional[str] = None
    user_name: Optional[str] = None
    user_is_banned: bool = False
    file_type: AssetFileType
    role: str
    original_name: str
    storage_key: str
    public_url: str
    cutout_url: Optional[str] = None
    created_at: datetime


class ModerationRenderItem(BaseModel):
    id: UUID
    user_id: UUID
    user_email: Optional[str] = None
    project_id: UUID
    status: str
    output_mp4_url: Optional[str] = None
    expires_at: Optional[datetime] = None
    created_at: datetime


class ModerationMediaResponse(BaseModel):
    projects: list[ModerationProjectItem]
    assets: list[ModerationAssetItem]
    renders: list[ModerationRenderItem]


def extract_storage_key_from_url(url: Optional[str]) -> Optional[str]:
    """Safely convert a local/public storage URL into a relative storage_key. NEVER returns `defaults/...`."""
    if not url or not isinstance(url, str):
        return None
    u = url.strip()
    if not u:
        return None
    if u.startswith("/defaults/") or "/defaults/" in u:
        return None

    base = settings.public_storage_base_url.rstrip("/")
    if u.startswith(base + "/"):
        key = u[len(base) + 1 :].split("?", 1)[0].lstrip("/")
    elif "/storage/" in u:
        key = u.split("/storage/", 1)[1].split("?", 1)[0].lstrip("/")
    elif not u.startswith(("http://", "https://", "data:", "blob:", "/")):
        key = u.lstrip("/")
    else:
        return None

    norm = key.replace("\\", "/")
    if not norm or ".." in norm or norm.startswith("defaults/"):
        return None
    return norm


def collect_urls_from_json(node: Any, out: set[str]) -> None:
    """Recursively collect string URLs/paths inside a JSON payload."""
    if isinstance(node, str):
        s = node.strip()
        if "/storage/" in s or s.startswith("uploads/") or s.startswith("renders/"):
            out.add(s)
    elif isinstance(node, list):
        for item in node:
            collect_urls_from_json(item, out)
    elif isinstance(node, dict):
        for val in node.values():
            collect_urls_from_json(val, out)


async def _delete_storage_keys_safe(keys: set[str]) -> list[str]:
    """Delete physical storage keys via StorageProvider (strictly skipping `defaults/`)."""
    storage = get_storage_provider()
    deleted: list[str] = []
    for key in sorted(keys):
        clean = key.replace("\\", "/").lstrip("/")
        if not clean or ".." in clean or clean.startswith("defaults/"):
            continue
        try:
            await storage.delete(clean)
            deleted.append(clean)
        except Exception as exc:
            print(
                f"[ADMIN MODERATION] Non-fatal file delete skip for key='{clean}': {exc}",
                flush=True,
            )
    return deleted


async def _maybe_ban_offender(
    db: AsyncSession,
    *,
    user_id: UUID,
    admin_user: User,
    also_ban_user: bool,
    ban_reason: Optional[str],
) -> bool:
    if not also_ban_user or user_id == admin_user.id:
        return False
    u_res = await db.execute(select(User).where(User.id == user_id))
    offender = u_res.scalar_one_or_none()
    if offender is None or offender.role == UserRole.ADMIN:
        return False
    offender.is_banned = True
    offender.ban_reason = (
        (ban_reason or "").strip()
        or "Pelanggaran konten / media yang dilarang."
    )
    offender.banned_at = datetime.now(timezone.utc)
    await db.flush()
    return True


@router.get("/media", response_model=ModerationMediaResponse)
async def list_moderation_media(
    user_id: Optional[UUID] = Query(default=None),
    kind: Literal["all", "projects", "assets", "renders"] = Query(default="all"),
    file_type: Optional[AssetFileType] = Query(default=None),
    limit: int = Query(default=40, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> ModerationMediaResponse:
    """List recent user projects, uploaded assets, and MP4 renders with preview URLs."""
    projects_out: list[ModerationProjectItem] = []
    assets_out: list[ModerationAssetItem] = []
    renders_out: list[ModerationRenderItem] = []

    user_ids: set[UUID] = set()
    projects_rows: list[Project] = []
    assets_rows: list[UserAsset] = []
    renders_rows: list[RenderJob] = []

    if kind in ("all", "projects"):
        p_stmt = select(Project)
        if user_id is not None:
            p_stmt = p_stmt.where(Project.user_id == user_id)
        projects_rows = list(
            (
                await db.execute(
                    p_stmt.order_by(Project.updated_at.desc()).offset(offset).limit(limit)
                )
            )
            .scalars()
            .all()
        )
        user_ids.update(p.user_id for p in projects_rows)

    if kind in ("all", "assets"):
        a_stmt = select(UserAsset)
        if user_id is not None:
            a_stmt = a_stmt.where(UserAsset.user_id == user_id)
        if file_type is not None:
            a_stmt = a_stmt.where(UserAsset.file_type == file_type)
        assets_rows = list(
            (
                await db.execute(
                    a_stmt.order_by(UserAsset.created_at.desc()).offset(offset).limit(limit)
                )
            )
            .scalars()
            .all()
        )
        user_ids.update(a.user_id for a in assets_rows)

    if kind in ("all", "renders"):
        r_stmt = select(RenderJob)
        if user_id is not None:
            r_stmt = r_stmt.where(RenderJob.user_id == user_id)
        renders_rows = list(
            (
                await db.execute(
                    r_stmt.order_by(RenderJob.created_at.desc()).offset(offset).limit(limit)
                )
            )
            .scalars()
            .all()
        )
        user_ids.update(r.user_id for r in renders_rows)

    users_map: dict[UUID, User] = {}
    if user_ids:
        u_rows = (
            await db.execute(select(User).where(User.id.in_(list(user_ids))))
        ).scalars().all()
        users_map = {u.id: u for u in u_rows}

    # Map renders per project for project preview enrichment
    proj_renders_map: dict[UUID, list[RenderJob]] = {}
    if projects_rows:
        p_ids = [p.id for p in projects_rows]
        pr_rows = (
            await db.execute(
                select(RenderJob)
                .where(RenderJob.project_id.in_(p_ids))
                .order_by(RenderJob.created_at.desc())
            )
        ).scalars().all()
        for rj in pr_rows:
            proj_renders_map.setdefault(rj.project_id, []).append(rj)

    for p in projects_rows:
        owner = users_map.get(p.user_id)
        urls: set[str] = set()
        collect_urls_from_json(p.custom_props_json, urls)
        p_renders = proj_renders_map.get(p.id, [])
        latest_mp4 = next(
            (r.output_mp4_url for r in p_renders if r.output_mp4_url), None
        )
        projects_out.append(
            ModerationProjectItem(
                id=p.id,
                user_id=p.user_id,
                user_email=owner.email if owner else None,
                user_name=owner.name if owner else None,
                user_is_banned=bool(owner.is_banned) if owner else False,
                template_id=p.template_id,
                title=p.title,
                preview_urls=sorted(urls)[:10],
                render_count=len(p_renders),
                latest_render_mp4_url=latest_mp4,
                created_at=p.created_at,
                updated_at=p.updated_at,
            )
        )

    for a in assets_rows:
        owner = users_map.get(a.user_id)
        assets_out.append(
            ModerationAssetItem(
                id=a.id,
                user_id=a.user_id,
                user_email=owner.email if owner else None,
                user_name=owner.name if owner else None,
                user_is_banned=bool(owner.is_banned) if owner else False,
                file_type=a.file_type,
                role=a.role.value,
                original_name=a.original_name,
                storage_key=a.storage_key,
                public_url=a.public_url,
                cutout_url=a.cutout_url,
                created_at=a.created_at,
            )
        )

    for r in renders_rows:
        owner = users_map.get(r.user_id)
        renders_out.append(
            ModerationRenderItem(
                id=r.id,
                user_id=r.user_id,
                user_email=owner.email if owner else None,
                project_id=r.project_id,
                status=r.status.value,
                output_mp4_url=r.output_mp4_url,
                expires_at=r.expires_at,
                created_at=r.created_at,
            )
        )

    return ModerationMediaResponse(
        projects=projects_out,
        assets=assets_out,
        renders=renders_out,
    )


@router.delete("/projects/{project_id}")
async def moderation_hard_delete_project(
    project_id: UUID,
    also_ban_user: bool = Query(default=False),
    ban_reason: Optional[str] = Query(default=None, max_length=500),
    body: Optional[ModerationDeleteOptions] = Body(default=None),
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """
    Atomic Cascading Hard Delete for a user project:
    - Removes associated `render_jobs`, `recipe_feedbacks`, `ai_motion_recipes`, `user_assets` referenced solely by the project, and `projects` row.
    - Deletes physical original uploads, cutout PNGs, and rendered MP4 files from storage (never `defaults/`).
    - Optionally bans the owning user immediately.
    """
    effective_ban = also_ban_user or bool(body.also_ban_user if body else False)
    effective_reason = (body.ban_reason if body and body.ban_reason else None) or ban_reason

    p_res = await db.execute(select(Project).where(Project.id == project_id))
    project = p_res.scalar_one_or_none()
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Proyek tidak ditemukan.",
        )

    owner_id = project.user_id
    template_id = project.template_id
    project_snapshot = {
        "id": str(project.id),
        "user_id": str(owner_id),
        "template_id": str(template_id),
        "title": project.title,
    }

    # 1. Collect all render_jobs & their MP4 keys
    render_rows = (
        await db.execute(select(RenderJob).where(RenderJob.project_id == project.id))
    ).scalars().all()
    storage_keys_to_delete: set[str] = set()
    for rj in render_rows:
        mp4_key = extract_storage_key_from_url(rj.output_mp4_url)
        if mp4_key:
            storage_keys_to_delete.add(mp4_key)

    # 2. Collect user_assets referenced by this project (and private AI template if owned by same user)
    referenced_urls: set[str] = set()
    collect_urls_from_json(project.custom_props_json, referenced_urls)

    tpl = (
        await db.execute(select(Template).where(Template.id == template_id))
    ).scalar_one_or_none()
    is_private_user_tpl = bool(
        tpl is not None and not tpl.is_public_store and tpl.creator_id == owner_id
    )
    if is_private_user_tpl and tpl is not None:
        collect_urls_from_json(tpl.blueprint_json, referenced_urls)

    referenced_keys = {
        k
        for u in referenced_urls
        if (k := extract_storage_key_from_url(u)) is not None
    }

    # Exclude any keys still referenced by OTHER projects of the same user
    other_projects = (
        await db.execute(
            select(Project).where(
                Project.user_id == owner_id, Project.id != project.id
            )
        )
    ).scalars().all()
    other_urls: set[str] = set()
    for op in other_projects:
        collect_urls_from_json(op.custom_props_json, other_urls)
    other_keys = {
        k for u in other_urls if (k := extract_storage_key_from_url(u)) is not None
    }

    deletable_asset_keys = referenced_keys - other_keys
    deleted_assets_count = 0
    if deletable_asset_keys:
        user_assets = (
            await db.execute(
                select(UserAsset).where(UserAsset.user_id == owner_id)
            )
        ).scalars().all()
        for asset in user_assets:
            a_key = extract_storage_key_from_url(asset.storage_key) or asset.storage_key.lstrip("/")
            c_key = extract_storage_key_from_url(asset.cutout_url)
            if a_key in deletable_asset_keys or (c_key and c_key in deletable_asset_keys):
                if a_key and not a_key.startswith("defaults/"):
                    storage_keys_to_delete.add(a_key)
                if c_key and not c_key.startswith("defaults/"):
                    storage_keys_to_delete.add(c_key)
                await db.delete(asset)
                deleted_assets_count += 1

    # 3. Clean up pgvector recipes & feedbacks derived from this project (or its private AI template)
    recipe_filter = (
        or_(
            AIMotionRecipe.source_project_id == project.id,
            AIMotionRecipe.source_template_id == template_id,
        )
        if is_private_user_tpl
        else (AIMotionRecipe.source_project_id == project.id)
    )
    recipes_to_delete = (
        await db.execute(select(AIMotionRecipe).where(recipe_filter))
    ).scalars().all()
    deleted_recipes_count = len(recipes_to_delete)
    for rec in recipes_to_delete:
        await db.delete(rec)

    await db.execute(
        delete(RecipeFeedback).where(RecipeFeedback.project_id == project.id)
    )

    # 4. Delete render_jobs & project
    deleted_renders_count = len(render_rows)
    for rj in render_rows:
        await db.delete(rj)
    await db.delete(project)
    await db.flush()

    # 5. Optional instant user ban
    user_banned = await _maybe_ban_offender(
        db,
        user_id=owner_id,
        admin_user=admin_user,
        also_ban_user=effective_ban,
        ban_reason=effective_reason,
    )

    # 6. Delete physical files via StorageProvider
    deleted_files = await _delete_storage_keys_safe(storage_keys_to_delete)

    summary = {
        "deleted_project_id": str(project_id),
        "deleted_renders_count": deleted_renders_count,
        "deleted_assets_count": deleted_assets_count,
        "deleted_recipes_count": deleted_recipes_count,
        "deleted_files_count": len(deleted_files),
        "deleted_files": deleted_files,
        "user_banned": user_banned,
        "ban_reason": effective_reason if user_banned else None,
    }

    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="MODERATION_DELETE_PROJECT",
        target_type="project",
        target_id=project_id,
        before=project_snapshot,
        after=summary,
    )
    await db.commit()
    return summary


@router.delete("/assets/{asset_id}")
async def moderation_hard_delete_asset(
    asset_id: UUID,
    also_ban_user: bool = Query(default=False),
    ban_reason: Optional[str] = Query(default=None, max_length=500),
    body: Optional[ModerationDeleteOptions] = Body(default=None),
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """
    Atomic Cascading Hard Delete for a user asset:
    - Deletes original uploaded file AND cutout PNG from storage (never `defaults/`).
    - Removes `user_assets` row from DB.
    - Optionally bans the owning user immediately.
    """
    effective_ban = also_ban_user or bool(body.also_ban_user if body else False)
    effective_reason = (body.ban_reason if body and body.ban_reason else None) or ban_reason

    a_res = await db.execute(select(UserAsset).where(UserAsset.id == asset_id))
    asset = a_res.scalar_one_or_none()
    if asset is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aset tidak ditemukan.",
        )

    owner_id = asset.user_id
    before = {
        "id": str(asset.id),
        "user_id": str(owner_id),
        "original_name": asset.original_name,
        "storage_key": asset.storage_key,
        "cutout_url": asset.cutout_url,
    }

    keys_to_delete: set[str] = set()
    orig_key = extract_storage_key_from_url(asset.storage_key) or asset.storage_key.lstrip("/")
    if orig_key and not orig_key.startswith("defaults/"):
        keys_to_delete.add(orig_key)
    cutout_key = extract_storage_key_from_url(asset.cutout_url)
    if cutout_key and not cutout_key.startswith("defaults/"):
        keys_to_delete.add(cutout_key)

    await db.delete(asset)
    await db.flush()

    user_banned = await _maybe_ban_offender(
        db,
        user_id=owner_id,
        admin_user=admin_user,
        also_ban_user=effective_ban,
        ban_reason=effective_reason,
    )

    deleted_files = await _delete_storage_keys_safe(keys_to_delete)

    summary = {
        "deleted_asset_id": str(asset_id),
        "deleted_files_count": len(deleted_files),
        "deleted_files": deleted_files,
        "user_banned": user_banned,
        "ban_reason": effective_reason if user_banned else None,
    }
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="MODERATION_DELETE_ASSET",
        target_type="user_asset",
        target_id=asset_id,
        before=before,
        after=summary,
    )
    await db.commit()
    return summary
