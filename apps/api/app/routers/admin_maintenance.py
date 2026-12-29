from __future__ import annotations

import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import log_admin_action, require_admin
from app.models import (
    AdminAuditLog,
    AIJob,
    AIJobStatus,
    Project,
    RenderJob,
    RenderJobStatus,
    Template,
    User,
    UserAsset,
)
from app.routers.admin_moderation import (
    collect_urls_from_json,
    extract_storage_key_from_url,
)
from app.services.storage import get_storage_provider
from app.services.system_settings import get_system_setting

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin: Maintenance & Audit Logs"],
    dependencies=[Depends(require_admin)],
)


class StorageCategoryStats(BaseModel):
    count: int
    size_mb: float
    sample_paths: list[str] = []


class StorageAuditResponse(BaseModel):
    retention_policy: dict[str, Any]
    temp_scrape: StorageCategoryStats
    expired_renders: StorageCategoryStats
    orphan_files: StorageCategoryStats
    old_failed_ai_jobs_count: int
    old_failed_render_jobs_count: int
    total_reclaimable_mb: float


class MaintenanceCleanupRequest(BaseModel):
    clean_temp_scrape: bool = False
    clean_expired_renders: bool = False
    clean_orphan_files: bool = False
    clean_old_failed_jobs: bool = False


class MaintenanceCleanupResponse(BaseModel):
    deleted_files_count: int
    freed_mb: float
    deleted_db_rows: int
    details: dict[str, Any]


class AuditLogItem(BaseModel):
    id: UUID
    admin_id: UUID
    admin_email: Optional[str] = None
    admin_name: Optional[str] = None
    action: str
    target_type: str
    target_id: Optional[str] = None
    before_json: Optional[dict[str, Any]] = None
    after_json: Optional[dict[str, Any]] = None
    created_at: datetime


class AuditLogListResponse(BaseModel):
    items: list[AuditLogItem]
    total: int
    limit: int
    offset: int


def _is_protected_key(rel_key: str) -> bool:
    """Hard safety guard: NEVER allow deletion inside `defaults/` or outside storage root."""
    norm = rel_key.replace("\\", "/").lstrip("/")
    return (
        not norm
        or ".." in norm
        or norm == "defaults"
        or norm.startswith("defaults/")
    )


async def _scan_storage_and_db_hygiene(
    db: AsyncSession,
) -> dict[str, Any]:
    """Read-only hygiene scanner computing temp_scrape, expired renders, orphan files, and old failed jobs."""
    retention = await get_system_setting(db, "retention_policy")
    render_hours = max(1, int(retention.get("render_mp4_hours", 48)))
    failed_days = max(1, int(retention.get("failed_jobs_days", 14)))

    now = datetime.now(timezone.utc)
    render_cutoff = now - timedelta(hours=render_hours)
    failed_cutoff = now - timedelta(days=failed_days)

    base_dir = settings.resolved_local_storage_path.resolve()

    # 1. Scan temp_scrape/
    temp_dir = base_dir / "temp_scrape"
    temp_files: list[tuple[Path, str, int]] = []
    if temp_dir.is_dir():
        for p in temp_dir.rglob("*"):
            if p.is_file():
                try:
                    rel = p.relative_to(base_dir).as_posix()
                    temp_files.append((p, rel, p.stat().st_size))
                except OSError:
                    pass

    # 2. Collect ALL referenced storage keys across DB tables (so active files are NEVER considered orphans)
    active_keys: set[str] = set()

    asset_rows = (
        await db.execute(select(UserAsset.storage_key, UserAsset.cutout_url))
    ).all()
    for s_key, c_url in asset_rows:
        k1 = extract_storage_key_from_url(s_key) or (s_key.replace("\\", "/").lstrip("/") if s_key else None)
        if k1 and not _is_protected_key(k1):
            active_keys.add(k1)
        k2 = extract_storage_key_from_url(c_url)
        if k2 and not _is_protected_key(k2):
            active_keys.add(k2)

    proj_rows = (await db.execute(select(Project.custom_props_json))).scalars().all()
    proj_urls: set[str] = set()
    for cp in proj_rows:
        collect_urls_from_json(cp, proj_urls)
    for u in proj_urls:
        k = extract_storage_key_from_url(u)
        if k and not _is_protected_key(k):
            active_keys.add(k)

    tpl_rows = (
        await db.execute(
            select(
                Template.thumbnail_url,
                Template.preview_video_url,
                Template.blueprint_json,
            )
        )
    ).all()
    tpl_urls: set[str] = set()
    for thumb, prev, bp in tpl_rows:
        if thumb:
            tpl_urls.add(thumb)
        if prev:
            tpl_urls.add(prev)
        collect_urls_from_json(bp, tpl_urls)
    for u in tpl_urls:
        k = extract_storage_key_from_url(u)
        if k and not _is_protected_key(k):
            active_keys.add(k)

    # 3. Inspect RenderJobs: separate active (unexpired) vs expired MP4 renders
    render_rows = (
        await db.execute(select(RenderJob))
    ).scalars().all()
    expired_render_jobs: list[RenderJob] = []
    expired_render_files: list[tuple[Path, str, int]] = []
    expired_render_keys: set[str] = set()

    for rj in render_rows:
        mp4_key = extract_storage_key_from_url(rj.output_mp4_url)
        if not mp4_key or _is_protected_key(mp4_key):
            continue
        exp_ts = rj.expires_at
        if exp_ts is not None and exp_ts.tzinfo is None:
            exp_ts = exp_ts.replace(tzinfo=timezone.utc)
        created_ts = rj.created_at
        if created_ts is not None and created_ts.tzinfo is None:
            created_ts = created_ts.replace(tzinfo=timezone.utc)

        is_expired = (exp_ts is not None and exp_ts < now) or (
            created_ts is not None and created_ts < render_cutoff
        )
        if is_expired:
            expired_render_jobs.append(rj)
            expired_render_keys.add(mp4_key)
            fpath = (base_dir / mp4_key).resolve()
            if fpath.is_file() and base_dir in fpath.parents:
                try:
                    expired_render_files.append((fpath, mp4_key, fpath.stat().st_size))
                except OSError:
                    pass
        else:
            active_keys.add(mp4_key)

    # Also detect expired MP4s sitting directly in renders/ not tied to an unexpired job
    renders_dir = base_dir / "renders"
    if renders_dir.is_dir():
        for p in renders_dir.rglob("*"):
            if not p.is_file():
                continue
            rel = p.relative_to(base_dir).as_posix()
            if rel in active_keys or rel in expired_render_keys or _is_protected_key(rel):
                continue
            try:
                st = p.stat()
                mtime = datetime.fromtimestamp(st.st_mtime, tz=timezone.utc)
                if mtime < render_cutoff:
                    expired_render_keys.add(rel)
                    expired_render_files.append((p, rel, st.st_size))
            except OSError:
                pass

    # 4. Detect orphan files inside uploads/ and renders/ (STRICTLY NEVER defaults/ or temp_scrape/)
    orphan_files: list[tuple[Path, str, int]] = []
    for sub in ("uploads", "renders"):
        sub_dir = base_dir / sub
        if not sub_dir.is_dir():
            continue
        for p in sub_dir.rglob("*"):
            if not p.is_file():
                continue
            rel = p.relative_to(base_dir).as_posix()
            if _is_protected_key(rel):
                continue
            if rel in active_keys or rel in expired_render_keys:
                continue
            try:
                orphan_files.append((p, rel, p.stat().st_size))
            except OSError:
                pass

    # 5. Old FAILED / CANCELLED AIJob & RenderJob rows (> failed_jobs_days)
    old_failed_ai_jobs = (
        await db.execute(
            select(AIJob).where(
                AIJob.status.in_([AIJobStatus.FAILED, AIJobStatus.CANCELLED]),
                AIJob.created_at < failed_cutoff,
            )
        )
    ).scalars().all()
    old_failed_render_jobs = (
        await db.execute(
            select(RenderJob).where(
                RenderJob.status.in_([RenderJobStatus.FAILED, RenderJobStatus.CANCELLED]),
                RenderJob.created_at < failed_cutoff,
            )
        )
    ).scalars().all()

    return {
        "retention_policy": {
            "render_mp4_hours": render_hours,
            "failed_jobs_days": failed_days,
        },
        "temp_files": temp_files,
        "expired_render_jobs": expired_render_jobs,
        "expired_render_files": expired_render_files,
        "orphan_files": orphan_files,
        "old_failed_ai_jobs": list(old_failed_ai_jobs),
        "old_failed_render_jobs": list(old_failed_render_jobs),
        "active_keys_count": len(active_keys),
    }


def _to_mb(total_bytes: int) -> float:
    return round(total_bytes / (1024 * 1024), 4)


@router.get("/maintenance/storage-audit", response_model=StorageAuditResponse)
async def audit_storage_and_database(
    db: AsyncSession = Depends(get_db),
) -> StorageAuditResponse:
    """Audit disk usage & stale DB logs across temp_scrape, expired renders, orphans, and old failed jobs."""
    scan = await _scan_storage_and_db_hygiene(db)

    temp_bytes = sum(sz for _, _, sz in scan["temp_files"])
    exp_bytes = sum(sz for _, _, sz in scan["expired_render_files"])
    orphan_bytes = sum(sz for _, _, sz in scan["orphan_files"])

    return StorageAuditResponse(
        retention_policy=scan["retention_policy"],
        temp_scrape=StorageCategoryStats(
            count=len(scan["temp_files"]),
            size_mb=_to_mb(temp_bytes),
            sample_paths=[rel for _, rel, _ in scan["temp_files"][:10]],
        ),
        expired_renders=StorageCategoryStats(
            count=len(scan["expired_render_files"]),
            size_mb=_to_mb(exp_bytes),
            sample_paths=[rel for _, rel, _ in scan["expired_render_files"][:10]],
        ),
        orphan_files=StorageCategoryStats(
            count=len(scan["orphan_files"]),
            size_mb=_to_mb(orphan_bytes),
            sample_paths=[rel for _, rel, _ in scan["orphan_files"][:10]],
        ),
        old_failed_ai_jobs_count=len(scan["old_failed_ai_jobs"]),
        old_failed_render_jobs_count=len(scan["old_failed_render_jobs"]),
        total_reclaimable_mb=_to_mb(temp_bytes + exp_bytes + orphan_bytes),
    )


@router.post("/maintenance/cleanup", response_model=MaintenanceCleanupResponse)
async def run_maintenance_cleanup(
    body: MaintenanceCleanupRequest,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> MaintenanceCleanupResponse:
    """
    Safely execute selected storage & DB hygiene cleanups.
    NEVER touches `defaults/` or any file referenced by active projects, templates, or user assets.
    Logs every cleanup run into `admin_audit_logs`.
    """
    scan = await _scan_storage_and_db_hygiene(db)
    storage = get_storage_provider()
    base_dir = settings.resolved_local_storage_path.resolve()

    deleted_files_count = 0
    freed_bytes = 0
    deleted_db_rows = 0
    details: dict[str, Any] = {
        "temp_scrape_deleted": 0,
        "expired_renders_deleted": 0,
        "orphan_files_deleted": 0,
        "old_failed_ai_jobs_deleted": 0,
        "old_failed_render_jobs_deleted": 0,
    }

    # (a) Clean temp_scrape/
    if body.clean_temp_scrape:
        for fpath, rel, sz in scan["temp_files"]:
            if _is_protected_key(rel):
                continue
            try:
                await storage.delete(rel)
                deleted_files_count += 1
                freed_bytes += sz
                details["temp_scrape_deleted"] += 1
            except Exception:
                pass
        # Clean empty subdirectories inside temp_scrape/
        temp_dir = base_dir / "temp_scrape"
        if temp_dir.is_dir():
            for child in list(temp_dir.iterdir()):
                if child.is_dir():
                    try:
                        shutil.rmtree(child, ignore_errors=True)
                    except OSError:
                        pass

    # (b) Clean expired render MP4s (> retention hours)
    if body.clean_expired_renders:
        for fpath, rel, sz in scan["expired_render_files"]:
            if _is_protected_key(rel):
                continue
            try:
                await storage.delete(rel)
                deleted_files_count += 1
                freed_bytes += sz
                details["expired_renders_deleted"] += 1
            except Exception:
                pass
        for rj in scan["expired_render_jobs"]:
            rj.output_mp4_url = None

    # (c) Clean orphan files (STRICTLY never defaults/ or active DB-referenced files)
    if body.clean_orphan_files:
        for fpath, rel, sz in scan["orphan_files"]:
            if _is_protected_key(rel):
                continue
            try:
                await storage.delete(rel)
                deleted_files_count += 1
                freed_bytes += sz
                details["orphan_files_deleted"] += 1
            except Exception:
                pass

    # (d) Clean old FAILED / CANCELLED jobs (> failed_jobs_days)
    if body.clean_old_failed_jobs:
        for aj in scan["old_failed_ai_jobs"]:
            await db.delete(aj)
            deleted_db_rows += 1
            details["old_failed_ai_jobs_deleted"] += 1
        for rj in scan["old_failed_render_jobs"]:
            await db.delete(rj)
            deleted_db_rows += 1
            details["old_failed_render_jobs_deleted"] += 1

    freed_mb = _to_mb(freed_bytes)

    await db.flush()
    await log_admin_action(
        db,
        admin_id=admin_user.id,
        action="MAINTENANCE_CLEANUP",
        target_type="system",
        target_id="storage_and_db",
        before=body.model_dump(mode="json"),
        after={
            "deleted_files_count": deleted_files_count,
            "freed_mb": freed_mb,
            "deleted_db_rows": deleted_db_rows,
            "details": details,
        },
    )
    await db.commit()

    return MaintenanceCleanupResponse(
        deleted_files_count=deleted_files_count,
        freed_mb=freed_mb,
        deleted_db_rows=deleted_db_rows,
        details=details,
    )


@router.get("/audit-logs", response_model=AuditLogListResponse)
async def list_admin_audit_logs(
    action: Optional[str] = Query(default=None, max_length=80),
    target_type: Optional[str] = Query(default=None, max_length=40),
    admin_id: Optional[UUID] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> AuditLogListResponse:
    """Return paginated immutable trail of Admin actions."""
    stmt = select(AdminAuditLog)
    count_stmt = select(func.count(AdminAuditLog.id))
    filters = []
    if action and action.strip():
        filters.append(AdminAuditLog.action == action.strip())
    if target_type and target_type.strip():
        filters.append(AdminAuditLog.target_type == target_type.strip())
    if admin_id is not None:
        filters.append(AdminAuditLog.admin_id == admin_id)
    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = int((await db.execute(count_stmt)).scalar_one() or 0)
    rows = (
        await db.execute(
            stmt.order_by(AdminAuditLog.created_at.desc()).offset(offset).limit(limit)
        )
    ).scalars().all()

    admin_ids = list({r.admin_id for r in rows})
    admins_map: dict[UUID, User] = {}
    if admin_ids:
        a_rows = (
            await db.execute(select(User).where(User.id.in_(admin_ids)))
        ).scalars().all()
        admins_map = {u.id: u for u in a_rows}

    items = []
    for r in rows:
        adm = admins_map.get(r.admin_id)
        items.append(
            AuditLogItem(
                id=r.id,
                admin_id=r.admin_id,
                admin_email=adm.email if adm else None,
                admin_name=adm.name if adm else None,
                action=r.action,
                target_type=r.target_type,
                target_id=r.target_id,
                before_json=r.before_json,
                after_json=r.after_json,
                created_at=r.created_at,
            )
        )

    return AuditLogListResponse(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
    )
