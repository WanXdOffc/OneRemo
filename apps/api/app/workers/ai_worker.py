from __future__ import annotations

import logging
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

from arq import create_pool, cron
from arq.connections import RedisSettings
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models import (
    AcquiredVia,
    AIJob,
    AIJobMode,
    AIJobStatus,
    AssetFileType,
    AssetRole,
    Project,
    RenderJob,
    Template,
    TemplateCategory,
    TemplateSourceType,
    User,
    UserAsset,
    UserTemplate,
)
from app.services.audio_analyzer import MediaAnalysisResult, analyze_reference_media
from app.services.gemini_ai import generate_blueprint_from_ai
from app.services.tiktok_scraper import cleanup_scrape_dir, scrape_reference_video

logger = logging.getLogger("oneremo.ai_worker")

AI_QUEUE_NAME = "arq:oneremo-ai"


def build_arq_redis_settings() -> RedisSettings:
    """Parse REDIS_URL (local Redis or Upstash TLS) into ARQ RedisSettings."""
    raw_url = settings.redis_url.strip()
    parsed = urlparse(raw_url)
    host = parsed.hostname or "localhost"
    port = parsed.port or 6379
    username = parsed.username
    password = parsed.password
    database = int(parsed.path.lstrip("/") or 0) if parsed.path else 0

    use_ssl = parsed.scheme == "rediss" or host.endswith(".upstash.io")
    return RedisSettings(
        host=host,
        port=port,
        database=database,
        username=username,
        password=password,
        ssl=use_ssl,
        ssl_cert_reqs="none" if use_ssl else None,
        conn_timeout=15,
        conn_retries=5,
    )


async def enqueue_ai_job(ai_job_id: str) -> str:
    """Enqueue an AI generation job to the Python ARQ Redis worker."""
    pool = await create_pool(build_arq_redis_settings())
    try:
        job = await pool.enqueue_job(
            "run_ai_generate_job",
            ai_job_id,
            _job_id=f"ai-{ai_job_id}",
            _queue_name=AI_QUEUE_NAME,
        )
        return str(job.job_id) if job is not None else f"ai-{ai_job_id}"
    finally:
        await pool.aclose()


def _slugify(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:60] or "ai-template"
    return f"{base}-{uuid.uuid4().hex[:6]}"


def _map_source_type(mode: AIJobMode) -> TemplateSourceType:
    if mode == AIJobMode.TIKTOK_URL:
        return TemplateSourceType.AI_TIKTOK
    if mode == AIJobMode.HYBRID:
        return TemplateSourceType.AI_HYBRID
    return TemplateSourceType.AI_PROMPT


def _map_category(cat_str: str) -> TemplateCategory:
    try:
        return TemplateCategory(cat_str.upper())
    except ValueError:
        return TemplateCategory.SHOWCASE


async def _set_job_status(
    job_uuid: uuid.UUID,
    new_status: AIJobStatus,
    *,
    error_message: Optional[str] = None,
) -> None:
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(AIJob).where(AIJob.id == job_uuid))
        job = res.scalar_one_or_none()
        if job is None:
            return
        job.status = new_status
        if error_message is not None:
            job.error_message = error_message[:1500]
        if new_status in (AIJobStatus.DONE, AIJobStatus.FAILED):
            job.completed_at = datetime.now(timezone.utc)
        await db.commit()


async def _fail_job_and_refund_quota(job_uuid: uuid.UUID, error_message: str) -> None:
    """Mark AI job FAILED and atomically refund 1 AI quota (idempotent)."""
    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(AIJob).where(AIJob.id == job_uuid).with_for_update()
        )
        job = res.scalar_one_or_none()
        if job is None:
            return

        if job.status in (AIJobStatus.DONE, AIJobStatus.FAILED):
            return

        user_res = await db.execute(
            select(User).where(User.id == job.user_id).with_for_update()
        )
        user = user_res.scalar_one_or_none()
        if user is not None:
            user.ai_quota_left += 1
            print(
                f"[ai-worker] Refunded +1 ai_quota_left for user={user.id} "
                f"(new quota={user.ai_quota_left}) after job={job_uuid} FAILED",
                flush=True,
            )

        job.status = AIJobStatus.FAILED
        job.error_message = error_message[:1500]
        job.completed_at = datetime.now(timezone.utc)
        await db.commit()


async def run_ai_generate_job(ctx: dict[str, Any], ai_job_id: str) -> dict[str, Any]:
    """Full asynchronous 3-Pass AI Template Studio pipeline executed by ARQ."""
    job_uuid = uuid.UUID(ai_job_id)
    # Always track temp_scrape/<job_id> so ref_frame_* and our_frame_* are guaranteed cleaned in finally
    scrape_dir: Optional[Path] = (
        settings.resolved_local_storage_path / "temp_scrape" / str(ai_job_id)
    )

    logger.info("[ai-worker] Picked up AI job %s", ai_job_id)

    try:
        # Load job + user-attached assets
        async with AsyncSessionLocal() as db:
            res = await db.execute(select(AIJob).where(AIJob.id == job_uuid))
            job = res.scalar_one_or_none()
            if job is None:
                logger.warning("[ai-worker] AIJob %s not found.", ai_job_id)
                return {"status": "missing"}

            user_id = job.user_id
            mode = job.mode
            tiktok_url = job.tiktok_url
            prompt_text = job.prompt_text
            storyboard_json = job.storyboard_json
            asset_ids = [
                uuid.UUID(str(aid))
                for aid in (job.attached_asset_ids or [])
                if aid
            ]

            user_assets_dicts: list[dict[str, Any]] = []
            if asset_ids:
                a_res = await db.execute(
                    select(UserAsset).where(
                        UserAsset.user_id == user_id,
                        UserAsset.id.in_(asset_ids),
                    )
                )
                for a in a_res.scalars().all():
                    user_assets_dicts.append(
                        {
                            "id": str(a.id),
                            "role": a.role.value,
                            "file_type": a.file_type.value,
                            "original_name": a.original_name,
                            "storage_key": a.storage_key,
                            "public_url": a.public_url,
                            "cutout_url": a.cutout_url,
                            "width": a.width,
                            "height": a.height,
                        }
                    )

        video_path: Optional[Path] = None
        reference_audio_url: Optional[str] = None
        analysis: Optional[MediaAnalysisResult] = None

        # Step 1 & 2: SCRAPING -> ANALYZING (when tiktok_url / reference video provided)
        if tiktok_url and tiktok_url.strip():
            await _set_job_status(job_uuid, AIJobStatus.SCRAPING)
            scraped = await scrape_reference_video(ai_job_id, tiktok_url.strip())
            scrape_dir = scraped.scrape_dir
            video_path = scraped.video_path
            reference_audio_url = scraped.public_audio_url

            # Persist extracted reference audio permanently in user_assets (role=AUDIO_TRACK)
            if scraped.public_audio_url and scraped.audio_storage_key:
                async with AsyncSessionLocal() as db:
                    audio_asset = UserAsset(
                        user_id=user_id,
                        file_type=AssetFileType.AUDIO,
                        role=AssetRole.AUDIO_TRACK,
                        original_name=scraped.audio_filename or "reference_audio.mp3",
                        storage_key=scraped.audio_storage_key,
                        public_url=scraped.public_audio_url,
                    )
                    db.add(audio_asset)
                    await db.commit()
                    print(
                        f"[ai-worker] Saved permanent AUDIO_TRACK UserAsset id={audio_asset.id} url={scraped.public_audio_url}",
                        flush=True,
                    )

            logger.info(
                "[ai-worker] Scraped reference video for %s (%s, audio=%s)",
                ai_job_id,
                scraped.source_title,
                reference_audio_url,
            )

            await _set_job_status(job_uuid, AIJobStatus.ANALYZING)
            analysis = await analyze_reference_media(
                video_path=scraped.video_path,
                audio_wav_path=scraped.audio_wav_path,
                target_fps=60,
            )
            print(
                f"[ai-worker] job={ai_job_id} ANALYSIS SUMMARY: dropTimeSec={analysis.drop_time_sec:.2f}s "
                f"(dropFrame={analysis.drop_frame}), bpm={analysis.bpm}, "
                f"sceneCuts={len(analysis.scene_cut_frames)}, dropBeats={len(analysis.drop_beat_frames)}",
                flush=True,
            )

        # Step 3: GENERATING -> POLISHING (3-Pass Vision + Smart Skill Composer + Pass 3 Critic)
        await _set_job_status(job_uuid, AIJobStatus.GENERATING)

        async def _mark_polishing(active_skills: list[str], recalled_ids: list[str]) -> None:
            async with AsyncSessionLocal() as db:
                res = await db.execute(select(AIJob).where(AIJob.id == job_uuid))
                j = res.scalar_one_or_none()
                if j is not None:
                    j.status = AIJobStatus.POLISHING
                    j.active_skills = active_skills
                    j.recalled_recipe_ids = recalled_ids
                    await db.commit()

        gen_res = await generate_blueprint_from_ai(
            mode=mode.value,
            prompt_text=prompt_text,
            storyboard=storyboard_json,
            analysis=analysis,
            user_assets=user_assets_dicts,
            video_path=video_path,
            reference_audio_url=reference_audio_url,
            job_id=ai_job_id,
            scrape_dir=scrape_dir,
            on_pass3_start=_mark_polishing,
        )
        blueprint = gen_res.blueprint
        category_str = gen_res.category
        description = gen_res.description
        model_used = gen_res.model_used
        recalled_recipe_ids = gen_res.recalled_recipe_ids
        used_freeform_canvas = gen_res.used_freeform_canvas
        active_skills = gen_res.active_skills
        qa_report = gen_res.qa_report

        print(
            f"[ai-worker] job={ai_job_id} GENERATED: model={model_used}, "
            f"scenes={len(blueprint.scenes)}, duration={blueprint.meta.durationInFrames}f, "
            f"skills={len(active_skills)}, recalled={len(recalled_recipe_ids)}, "
            f"used_freeform={used_freeform_canvas}, qa_score={qa_report.get('overall_score')}",
            flush=True,
        )

        blueprint_dict = blueprint.model_dump(mode="json", exclude_none=True)
        thumbnail_url = (
            blueprint.editableSlots.photos[0].defaultUrl
            if blueprint.editableSlots.photos
            else "/defaults/assets/oneremo-logo.svg"
        )

        # Step 4: Save private Template + UserTemplate ownership + initial Studio Project
        async with AsyncSessionLocal() as db:
            tpl = Template(
                slug=_slugify(blueprint.meta.title),
                creator_id=user_id,
                title=blueprint.meta.title[:160],
                description=description,
                category=_map_category(category_str),
                source_type=_map_source_type(mode),
                is_public_store=False,
                price_idr=0,
                thumbnail_url=thumbnail_url,
                blueprint_json=blueprint_dict,
            )
            db.add(tpl)
            await db.flush()

            await db.execute(
                pg_insert(UserTemplate)
                .values(
                    user_id=user_id,
                    template_id=tpl.id,
                    acquired_via=AcquiredVia.AI_GENERATED,
                )
                .on_conflict_do_nothing(constraint="uq_user_templates_user_template")
            )

            project = Project(
                user_id=user_id,
                template_id=tpl.id,
                title=blueprint.meta.title[:160],
                custom_props_json={},
            )
            db.add(project)
            await db.flush()

            job_res = await db.execute(select(AIJob).where(AIJob.id == job_uuid))
            locked_job = job_res.scalar_one()
            locked_job.result_template_id = tpl.id
            locked_job.recalled_recipe_ids = recalled_recipe_ids
            locked_job.active_skills = active_skills
            locked_job.qa_report_json = qa_report
            locked_job.used_freeform_canvas = used_freeform_canvas
            locked_job.status = AIJobStatus.DONE
            locked_job.completed_at = datetime.now(timezone.utc)
            await db.commit()

            logger.info(
                "[ai-worker] DONE job=%s -> template=%s project=%s",
                ai_job_id,
                tpl.id,
                project.id,
            )
            return {
                "status": "DONE",
                "template_id": str(tpl.id),
                "project_id": str(project.id),
            }

    except Exception as exc:
        logger.exception("[ai-worker] FAILED job=%s: %s", ai_job_id, exc)
        await _fail_job_and_refund_quota(job_uuid, str(exc))
        return {"status": "FAILED", "error": str(exc)}

    finally:
        # ALWAYS clean up temporary scraped video & wav files
        cleanup_scrape_dir(scrape_dir)


async def cleanup_expired_storage(ctx: dict[str, Any]) -> dict[str, int]:
    """Periodic cleanup for stale temp_scrape folders and expired (>48h) MP4 renders."""
    removed_renders = 0
    now = datetime.now(timezone.utc)
    renders_dir = settings.resolved_local_storage_path / "renders"

    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(RenderJob).where(
                RenderJob.expires_at.is_not(None),
                RenderJob.expires_at < now,
                RenderJob.output_mp4_url.is_not(None),
            )
        )
        for job in res.scalars().all():
            mp4_file = renders_dir / f"{job.id}.mp4"
            if mp4_file.is_file():
                try:
                    mp4_file.unlink()
                    removed_renders += 1
                except OSError:
                    pass

    return {"removed_renders": removed_renders}


class WorkerSettings:
    functions = [run_ai_generate_job]
    cron_jobs = [cron(cleanup_expired_storage, minute=0)]
    queue_name = AI_QUEUE_NAME
    redis_settings = build_arq_redis_settings()
    max_jobs = 2
    job_timeout = 420
