from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import require_premium_or_admin
from app.models import (
    AIJob,
    AIJobMode,
    AIJobStatus,
    Project,
    Template,
    User,
    UserAsset,
)
from app.schemas.api import (
    AIGenerateRequest,
    AIHealthResponse,
    AIJobCancelResponse,
    AIJobResponse,
    AIStoryboardRequest,
)
from app.services.gemini_ai import StoryboardDraft, generate_storyboard_draft
from app.workers.ai_worker import (
    cancel_ai_job_and_refund,
    check_ai_worker_health,
    dispatch_ai_job,
    recover_stale_ai_jobs,
)

router = APIRouter(prefix="/api/ai", tags=["AI Studio (Premium)"])


async def _load_user_assets(
    db: AsyncSession, user_id: UUID, asset_ids: list[UUID]
) -> list[dict[str, Any]]:
    if not asset_ids:
        return []
    res = await db.execute(
        select(UserAsset).where(
            UserAsset.user_id == user_id,
            UserAsset.id.in_(asset_ids),
        )
    )
    return [
        {
            "id": str(a.id),
            "role": a.role.value,
            "file_type": a.file_type.value,
            "original_name": a.original_name,
            "public_url": a.public_url,
            "width": a.width,
            "height": a.height,
        }
        for a in res.scalars().all()
    ]


async def _serialize_ai_job(db: AsyncSession, job: AIJob) -> AIJobResponse:
    project_id = None
    tpl_title = None
    if job.result_template_id is not None:
        tpl_res = await db.execute(
            select(Template.title).where(Template.id == job.result_template_id)
        )
        tpl_title = tpl_res.scalar_one_or_none()

        proj_res = await db.execute(
            select(Project.id)
            .where(
                Project.user_id == job.user_id,
                Project.template_id == job.result_template_id,
            )
            .order_by(Project.created_at.desc())
            .limit(1)
        )
        project_id = proj_res.scalar_one_or_none()

    return AIJobResponse(
        id=job.id,
        user_id=job.user_id,
        mode=job.mode,
        tiktok_url=job.tiktok_url,
        prompt_text=job.prompt_text,
        attached_asset_ids=[str(x) for x in (job.attached_asset_ids or [])],
        storyboard_json=job.storyboard_json,
        status=job.status,
        result_template_id=job.result_template_id,
        result_template_title=tpl_title,
        recalled_recipe_ids=[str(x) for x in (job.recalled_recipe_ids or [])],
        active_skills=[str(x) for x in (job.active_skills or [])],
        qa_report_json=job.qa_report_json,
        used_freeform_canvas=bool(job.used_freeform_canvas),
        progress_detail=getattr(job, "progress_detail", None),
        project_id=project_id,
        error_message=job.error_message,
        created_at=job.created_at,
        updated_at=getattr(job, "updated_at", None),
        completed_at=job.completed_at,
    )


@router.get("/health", response_model=AIHealthResponse)
async def get_ai_pipeline_health(
    db: AsyncSession = Depends(get_db),
) -> AIHealthResponse:
    """Return Redis connectivity, ARQ worker heartbeat status, execution mode, and queued jobs count."""
    health = await check_ai_worker_health(db)
    return AIHealthResponse(
        redis_ok=health.redis_ok,
        arq_worker_alive=health.arq_worker_alive,
        execution_mode=health.execution_mode,
        effective_mode=health.effective_mode,
        active_queued_jobs=health.active_queued_jobs,
        queue_name=health.queue_name,
        worker_heartbeat_age_sec=health.worker_heartbeat_age_sec,
        detail=health.detail,
    )


@router.post("/storyboard", response_model=StoryboardDraft)
async def create_ai_storyboard(
    body: AIStoryboardRequest,
    premium_user: User = Depends(require_premium_or_admin),
    db: AsyncSession = Depends(get_db),
) -> StoryboardDraft:
    """Generate an editable scene-by-scene storyboard draft (PROMPT / HYBRID)."""
    if not (body.prompt_text and body.prompt_text.strip()) and not (
        body.tiktok_url and body.tiktok_url.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Isi prompt teks atau link video referensi terlebih dahulu.",
        )

    assets = await _load_user_assets(db, premium_user.id, body.attached_asset_ids)
    try:
        return await generate_storyboard_draft(
            mode=body.mode.value,
            prompt_text=body.prompt_text,
            tiktok_url=body.tiktok_url,
            user_assets=assets,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gagal membuat storyboard dari Gemini AI: {exc}",
        ) from exc


@router.post(
    "/generate",
    response_model=AIJobResponse,
    status_code=status.HTTP_201_CREATED,
)
async def start_ai_generate_job(
    body: AIGenerateRequest,
    premium_user: User = Depends(require_premium_or_admin),
    db: AsyncSession = Depends(get_db),
) -> AIJobResponse:
    """Validate PREMIUM + AI quota, deduct 1 quota atomically, and dispatch to ARQ or inline fallback."""
    if body.mode == AIJobMode.TIKTOK_URL and not (
        body.tiktok_url and body.tiktok_url.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Link TikTok atau path video referensi wajib diisi untuk mode TIKTOK_URL.",
        )
    if body.mode == AIJobMode.PROMPT and not (
        body.prompt_text and body.prompt_text.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prompt teks wajib diisi untuk mode PROMPT.",
        )
    if body.mode == AIJobMode.HYBRID and not (
        (body.tiktok_url and body.tiktok_url.strip())
        or (body.prompt_text and body.prompt_text.strip())
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Isi link video dan/atau prompt untuk mode HYBRID.",
        )

    # Lock user row & deduct 1 AI quota atomically
    user_res = await db.execute(
        select(User).where(User.id == premium_user.id).with_for_update()
    )
    locked_user = user_res.scalar_one()
    if locked_user.ai_quota_left <= 0:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Kuota AI Generate bulanan Anda sudah habis.",
        )

    locked_user.ai_quota_left -= 1

    now = datetime.now(timezone.utc)
    job = AIJob(
        user_id=locked_user.id,
        mode=body.mode,
        tiktok_url=body.tiktok_url.strip() if body.tiktok_url else None,
        prompt_text=body.prompt_text.strip() if body.prompt_text else None,
        attached_asset_ids=[str(aid) for aid in body.attached_asset_ids],
        storyboard_json=body.storyboard_json,
        status=AIJobStatus.QUEUED,
        progress_detail="Masuk antrean ARQ Redis...",
        updated_at=now,
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)

    # Smart dispatch: ARQ Redis if worker alive, automatic inline fallback on mode=auto
    try:
        await dispatch_ai_job(str(job.id))
    except Exception as exc:
        fail_job_res = await db.execute(
            select(AIJob).where(AIJob.id == job.id).with_for_update()
        )
        fail_job = fail_job_res.scalar_one()
        fail_user_res = await db.execute(
            select(User).where(User.id == locked_user.id).with_for_update()
        )
        fail_user = fail_user_res.scalar_one()
        if fail_job.status != AIJobStatus.FAILED:
            fail_now = datetime.now(timezone.utc)
            fail_job.status = AIJobStatus.FAILED
            fail_job.error_message = f"Gagal mengirim job ke ARQ Redis: {exc}"
            fail_job.updated_at = fail_now
            fail_job.completed_at = fail_now
            fail_user.ai_quota_left += 1
            await db.commit()

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Antrean AI Redis tidak tersedia (kuota AI Anda dikembalikan): {exc}",
        ) from exc

    return await _serialize_ai_job(db, job)


@router.get("/jobs", response_model=list[AIJobResponse])
async def list_my_ai_jobs(
    premium_user: User = Depends(require_premium_or_admin),
    db: AsyncSession = Depends(get_db),
) -> list[AIJobResponse]:
    await recover_stale_ai_jobs(db)
    res = await db.execute(
        select(AIJob)
        .where(AIJob.user_id == premium_user.id)
        .order_by(AIJob.created_at.desc())
        .limit(30)
    )
    jobs = list(res.scalars().all())
    return [await _serialize_ai_job(db, j) for j in jobs]


@router.get("/jobs/{job_id}", response_model=AIJobResponse)
async def get_ai_job(
    job_id: UUID,
    premium_user: User = Depends(require_premium_or_admin),
    db: AsyncSession = Depends(get_db),
) -> AIJobResponse:
    await recover_stale_ai_jobs(db, job_id=job_id)
    res = await db.execute(
        select(AIJob).where(
            AIJob.id == job_id,
            AIJob.user_id == premium_user.id,
        )
    )
    job = res.scalar_one_or_none()
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI job tidak ditemukan.",
        )
    return await _serialize_ai_job(db, job)


@router.post("/jobs/{job_id}/cancel", response_model=AIJobCancelResponse)
async def cancel_ai_job(
    job_id: UUID,
    premium_user: User = Depends(require_premium_or_admin),
    db: AsyncSession = Depends(get_db),
) -> AIJobCancelResponse:
    """Cancel an active/queued AI job and idempotently refund 1 AI quota."""
    job, refunded, new_quota = await cancel_ai_job_and_refund(
        db, job_id=job_id, user_id=premium_user.id
    )
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI job tidak ditemukan.",
        )
    serialized = await _serialize_ai_job(db, job)
    return AIJobCancelResponse(
        job=serialized,
        quota_refunded=refunded,
        ai_quota_left=new_quota,
    )
