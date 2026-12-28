from __future__ import annotations

import hmac
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import (
    Project,
    RenderJob,
    RenderJobStatus,
    User,
    UserRole,
    UserTemplate,
)
from app.schemas.api import (
    RenderCreateRequest,
    RenderJobResponse,
    RenderStatusUpdateRequest,
    RenderStatusUpdateResponse,
)
from app.services.recipe_memory import record_implicit_render_signal
from app.services.render_queue import enqueue_render_job

router = APIRouter(prefix="/api/renders", tags=["Renders"])
internal_router = APIRouter(prefix="/internal/renders", tags=["Internal Renders"])


def _serialize_render_job(job: RenderJob) -> RenderJobResponse:
    project = job.project if "project" in job.__dict__ else None
    template = (
        project.template
        if project is not None and "template" in project.__dict__
        else None
    )
    return RenderJobResponse(
        id=job.id,
        user_id=job.user_id,
        project_id=job.project_id,
        project_title=project.title if project is not None else None,
        template_title=template.title if template is not None else None,
        status=job.status,
        progress_percent=job.progress_percent,
        output_mp4_url=job.output_mp4_url,
        error_message=job.error_message,
        expires_at=job.expires_at,
        created_at=job.created_at,
    )


def verify_internal_secret(
    x_internal_secret: Optional[str] = Header(default=None, alias="X-Internal-Secret"),
) -> None:
    expected = settings.internal_api_secret or ""
    if not x_internal_secret or not hmac.compare_digest(x_internal_secret, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Internal API secret tidak valid.",
        )


@router.post(
    "",
    response_model=RenderJobResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_render_job(
    body: RenderCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RenderJobResponse:
    # 1. Validate project belongs to current user & load template blueprint
    proj_res = await db.execute(
        select(Project)
        .options(selectinload(Project.template))
        .where(Project.id == body.project_id, Project.user_id == current_user.id)
    )
    project = proj_res.scalar_one_or_none()
    if project is None or project.template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Proyek tidak ditemukan.",
        )

    # 2. Check template ownership in user_templates (or creator/admin)
    is_owner = (
        current_user.role == UserRole.ADMIN
        or project.template.creator_id == current_user.id
    )
    if not is_owner:
        ownership_res = await db.execute(
            select(UserTemplate.id).where(
                UserTemplate.user_id == current_user.id,
                UserTemplate.template_id == project.template_id,
            )
        )
        is_owner = ownership_res.scalar_one_or_none() is not None

    if not is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda belum memiliki akses ke template ini. Silakan beli template terlebih dahulu.",
        )

    # 3. Lock user row & deduct 1 render quota atomically
    user_res = await db.execute(
        select(User).where(User.id == current_user.id).with_for_update()
    )
    locked_user = user_res.scalar_one()
    if locked_user.render_quota_left <= 0:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Kuota render MP4 Anda habis. Silakan top-up kuota render atau upgrade ke Premium.",
        )

    locked_user.render_quota_left -= 1

    job = RenderJob(
        user_id=locked_user.id,
        project_id=project.id,
        status=RenderJobStatus.QUEUED,
        progress_percent=0,
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)

    # 4. Enqueue into BullMQ `remotion-render` queue; auto-refund if enqueue fails
    try:
        await enqueue_render_job(
            render_job_id=str(job.id),
            blueprint_json=project.template.blueprint_json,
            custom_props_json=project.custom_props_json or {},
            max_duration_frames=body.max_duration_frames,
        )
    except Exception as exc:
        # Roll back quota atomically and mark job FAILED
        fail_job_res = await db.execute(
            select(RenderJob).where(RenderJob.id == job.id).with_for_update()
        )
        fail_job = fail_job_res.scalar_one()
        fail_user_res = await db.execute(
            select(User).where(User.id == locked_user.id).with_for_update()
        )
        fail_user = fail_user_res.scalar_one()

        if fail_job.status != RenderJobStatus.FAILED:
            fail_job.status = RenderJobStatus.FAILED
            fail_job.error_message = f"Gagal mengirim job ke Redis Queue: {exc}"
            fail_user.render_quota_left += 1
            await db.commit()

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Antrean render Redis sedang tidak tersedia (kuota Anda telah dikembalikan): {exc}",
        ) from exc

    loaded_res = await db.execute(
        select(RenderJob)
        .options(selectinload(RenderJob.project).selectinload(Project.template))
        .where(RenderJob.id == job.id)
    )
    return _serialize_render_job(loaded_res.scalar_one())


@router.get("/history", response_model=list[RenderJobResponse])
async def list_render_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[RenderJobResponse]:
    res = await db.execute(
        select(RenderJob)
        .options(selectinload(RenderJob.project).selectinload(Project.template))
        .where(RenderJob.user_id == current_user.id)
        .order_by(RenderJob.created_at.desc())
        .limit(50)
    )
    return [_serialize_render_job(j) for j in res.scalars().all()]


@router.get("/{render_id}", response_model=RenderJobResponse)
async def get_render_job(
    render_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RenderJobResponse:
    res = await db.execute(
        select(RenderJob)
        .options(selectinload(RenderJob.project).selectinload(Project.template))
        .where(RenderJob.id == render_id, RenderJob.user_id == current_user.id)
    )
    job = res.scalar_one_or_none()
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Render job tidak ditemukan.",
        )
    return _serialize_render_job(job)


async def _apply_internal_status_update(
    render_id: UUID,
    body: RenderStatusUpdateRequest,
    db: AsyncSession,
) -> RenderStatusUpdateResponse:
    res = await db.execute(
        select(RenderJob)
        .options(selectinload(RenderJob.project).selectinload(Project.template))
        .where(RenderJob.id == render_id)
        .with_for_update()
    )
    job = res.scalar_one_or_none()
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Render job tidak ditemukan.",
        )

    previous_status = job.status
    quota_refunded = False

    # Do not overwrite already finalized DONE/FAILED jobs with stale progress callbacks
    if previous_status in (RenderJobStatus.DONE, RenderJobStatus.FAILED):
        return RenderStatusUpdateResponse(
            job=_serialize_render_job(job),
            quota_refunded=False,
        )

    job.status = body.status
    if body.progress_percent is not None:
        job.progress_percent = body.progress_percent
    if body.output_mp4_url is not None:
        job.output_mp4_url = body.output_mp4_url
    if body.error_message is not None:
        job.error_message = body.error_message

    if body.status == RenderJobStatus.DONE:
        job.progress_percent = 100
        job.expires_at = body.expires_at or (
            datetime.now(timezone.utc)
            + timedelta(hours=settings.render_retention_hours)
        )
        if job.project is not None:
            try:
                await record_implicit_render_signal(db, job.project)
            except Exception as exc:
                print(
                    f"[RECIPE MEMORY] Non-fatal error recording implicit render signal for job={job.id}: {exc}",
                    flush=True,
                )
    elif body.status == RenderJobStatus.FAILED:
        # Automatic idempotent quota refund on FAILED
        user_res = await db.execute(
            select(User).where(User.id == job.user_id).with_for_update()
        )
        owner = user_res.scalar_one_or_none()
        if owner is not None:
            owner.render_quota_left += 1
            quota_refunded = True

    await db.commit()
    await db.refresh(job)

    return RenderStatusUpdateResponse(
        job=_serialize_render_job(job),
        quota_refunded=quota_refunded,
    )


@internal_router.patch(
    "/{render_id}/status",
    response_model=RenderStatusUpdateResponse,
    dependencies=[Depends(verify_internal_secret)],
)
async def update_render_status(
    render_id: UUID,
    body: RenderStatusUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> RenderStatusUpdateResponse:
    return await _apply_internal_status_update(render_id, body, db)


@internal_router.patch(
    "/{render_id}/progress",
    response_model=RenderStatusUpdateResponse,
    dependencies=[Depends(verify_internal_secret)],
)
async def update_render_progress_alias(
    render_id: UUID,
    body: RenderStatusUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> RenderStatusUpdateResponse:
    return await _apply_internal_status_update(render_id, body, db)
