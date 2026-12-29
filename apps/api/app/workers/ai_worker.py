from __future__ import annotations

import asyncio
import logging
import os
import re
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

from arq import create_pool, cron
from arq.connections import RedisSettings
from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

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
from app.services.lyrics_aligner import align_audio_lyrics
from app.services.tiktok_scraper import cleanup_scrape_dir, scrape_reference_video

logger = logging.getLogger("oneremo.ai_worker")

AI_QUEUE_NAME = "arq:oneremo-ai"
AI_WORKER_HEARTBEAT_KEY = "ai_worker:heartbeat"
AI_WORKER_HEARTBEAT_TTL_SEC = 20
AI_WORKER_HEARTBEAT_INTERVAL_SEC = 10

STALE_QUEUED_TIMEOUT_SEC = 90
STALE_ACTIVE_TIMEOUT_SEC = 300

TERMINAL_AI_STATUSES: tuple[AIJobStatus, ...] = (
    AIJobStatus.DONE,
    AIJobStatus.FAILED,
    AIJobStatus.CANCELLED,
)

ACTIVE_AI_STATUSES: tuple[AIJobStatus, ...] = (
    AIJobStatus.SCRAPING,
    AIJobStatus.ANALYZING,
    AIJobStatus.GENERATING,
    AIJobStatus.POLISHING,
)

# Registry of in-process inline fallback tasks (prevents GC & enables instant cancel)
_INLINE_AI_TASKS: dict[str, asyncio.Task[dict[str, Any]]] = {}


@dataclass(frozen=True)
class WorkerHealthStatus:
    redis_ok: bool
    arq_worker_alive: bool
    execution_mode: str
    effective_mode: str
    active_queued_jobs: int
    queue_name: str
    worker_heartbeat_age_sec: Optional[float] = None
    detail: Optional[str] = None


def describe_redis_target() -> str:
    """Return a password-redacted Redis target string for safe startup/diagnostic logging."""
    raw_url = settings.redis_url.strip()
    parsed = urlparse(raw_url)
    host = parsed.hostname or "localhost"
    port = parsed.port or 6379
    database = int(parsed.path.lstrip("/") or 0) if parsed.path else 0
    use_ssl = parsed.scheme == "rediss" or host.endswith(".upstash.io")
    scheme = "rediss" if use_ssl else "redis"
    return f"{scheme}://{host}:{port}/{database}"


def build_arq_redis_settings(
    *,
    conn_timeout: int = 15,
    conn_retries: int = 5,
    conn_retry_delay: int = 1,
) -> RedisSettings:
    """Parse REDIS_URL (local Redis or Upstash TLS) into ARQ RedisSettings safely."""
    raw_url = settings.redis_url.strip()
    parsed = urlparse(raw_url)
    host = parsed.hostname or "localhost"
    port = parsed.port or 6379
    username = parsed.username or None
    password = parsed.password or None
    database = int(parsed.path.lstrip("/") or 0) if parsed.path else 0

    query_lower = (parsed.query or "").lower()
    use_ssl = (
        parsed.scheme == "rediss"
        or host.endswith(".upstash.io")
        or "ssl=true" in query_lower
        or "tls=true" in query_lower
    )

    return RedisSettings(
        host=host,
        port=port,
        database=database,
        username=username,
        password=password,
        ssl=use_ssl,
        ssl_cert_reqs="none" if use_ssl else None,
        ssl_check_hostname=False if use_ssl else True,
        conn_timeout=conn_timeout,
        conn_retries=conn_retries,
        conn_retry_delay=conn_retry_delay,
    )


async def _write_worker_heartbeat(redis_pool: Any) -> None:
    payload = f"{datetime.now(timezone.utc).isoformat()}|pid={os.getpid()}|queue={AI_QUEUE_NAME}"
    await redis_pool.set(
        AI_WORKER_HEARTBEAT_KEY,
        payload,
        ex=AI_WORKER_HEARTBEAT_TTL_SEC,
    )


async def _heartbeat_loop(redis_pool: Any) -> None:
    """Periodically refresh `ai_worker:heartbeat` (TTL 20s every 10s) and keep Upstash TLS alive."""
    while True:
        try:
            await asyncio.sleep(AI_WORKER_HEARTBEAT_INTERVAL_SEC)
            await _write_worker_heartbeat(redis_pool)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning(
                "[ai-worker] Transient heartbeat refresh error (%s): %s",
                type(exc).__name__,
                exc,
            )


async def on_worker_startup(ctx: dict[str, Any]) -> None:
    """ARQ startup hook: write initial heartbeat, start refresh loop, and print clear banner."""
    redis_pool = ctx.get("redis")
    if redis_pool is not None:
        try:
            await _write_worker_heartbeat(redis_pool)
            ctx["heartbeat_task"] = asyncio.create_task(_heartbeat_loop(redis_pool))
        except Exception as exc:
            logger.warning("[ai-worker] Initial heartbeat write failed: %s", exc)

    print(
        f"[AI WORKER READY] queue={AI_QUEUE_NAME} redis={describe_redis_target()} "
        f"heartbeat_key={AI_WORKER_HEARTBEAT_KEY} ttl={AI_WORKER_HEARTBEAT_TTL_SEC}s pid={os.getpid()}",
        flush=True,
    )


async def on_worker_shutdown(ctx: dict[str, Any]) -> None:
    """ARQ shutdown hook: stop heartbeat loop and remove heartbeat key so API detects offline immediately."""
    hb_task = ctx.get("heartbeat_task")
    if isinstance(hb_task, asyncio.Task):
        hb_task.cancel()
        try:
            await hb_task
        except asyncio.CancelledError:
            pass

    redis_pool = ctx.get("redis")
    if redis_pool is not None:
        try:
            await redis_pool.delete(AI_WORKER_HEARTBEAT_KEY)
        except Exception:
            pass

    print(f"[AI WORKER SHUTDOWN] queue={AI_QUEUE_NAME} heartbeat cleared", flush=True)


async def probe_redis_and_worker(
    *, timeout_sec: float = 4.0
) -> tuple[bool, bool, Optional[float], Optional[str]]:
    """Fast non-blocking probe checking Redis reachability and ARQ worker heartbeat key."""
    pool = None
    try:
        pool = await asyncio.wait_for(
            create_pool(
                build_arq_redis_settings(
                    conn_timeout=max(2, int(timeout_sec)),
                    conn_retries=1,
                    conn_retry_delay=1,
                )
            ),
            timeout=timeout_sec + 1.0,
        )
        await asyncio.wait_for(pool.ping(), timeout=timeout_sec)
        raw_hb = await asyncio.wait_for(
            pool.get(AI_WORKER_HEARTBEAT_KEY), timeout=timeout_sec
        )
        if not raw_hb:
            return True, False, None, "Redis terhubung, namun ARQ worker belum aktif."

        hb_text = raw_hb.decode("utf-8", errors="ignore") if isinstance(raw_hb, (bytes, bytearray)) else str(raw_hb)
        age_sec: Optional[float] = None
        try:
            ts_str = hb_text.split("|", 1)[0]
            ts = datetime.fromisoformat(ts_str)
            age_sec = max(0.0, round((datetime.now(timezone.utc) - ts).total_seconds(), 1))
        except Exception:
            age_sec = None

        return True, True, age_sec, None
    except Exception as exc:
        return False, False, None, f"{type(exc).__name__}: {exc}"
    finally:
        if pool is not None:
            try:
                await pool.aclose()
            except Exception:
                pass


async def check_ai_worker_health(db: AsyncSession) -> WorkerHealthStatus:
    """Return full AI execution & worker health snapshot for `GET /api/ai/health`."""
    redis_ok, arq_alive, hb_age, detail = await probe_redis_and_worker(timeout_sec=3.5)

    queued_res = await db.execute(
        select(func.count(AIJob.id)).where(AIJob.status == AIJobStatus.QUEUED)
    )
    active_queued = int(queued_res.scalar_one() or 0)

    mode = settings.ai_execution_mode
    if mode == "inline":
        effective = "inline"
    elif mode == "arq":
        effective = "arq"
    else:
        effective = "arq" if (redis_ok and arq_alive) else "inline"

    return WorkerHealthStatus(
        redis_ok=redis_ok,
        arq_worker_alive=arq_alive,
        execution_mode=mode,
        effective_mode=effective,
        active_queued_jobs=active_queued,
        queue_name=AI_QUEUE_NAME,
        worker_heartbeat_age_sec=hb_age,
        detail=detail,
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


def launch_inline_ai_job(ai_job_id: str) -> asyncio.Task[dict[str, Any]]:
    """Run `run_ai_generate_job` asynchronously inside the FastAPI event loop (safe fallback)."""
    existing = _INLINE_AI_TASKS.get(ai_job_id)
    if existing is not None and not existing.done():
        return existing

    async def _runner() -> dict[str, Any]:
        try:
            return await run_ai_generate_job({"runner": "inline"}, ai_job_id)
        finally:
            _INLINE_AI_TASKS.pop(ai_job_id, None)

    task = asyncio.create_task(_runner(), name=f"inline-ai-job-{ai_job_id}")
    _INLINE_AI_TASKS[ai_job_id] = task
    return task


async def dispatch_ai_job(ai_job_id: str) -> str:
    """
    Dispatch AI job respecting `AI_EXECUTION_MODE` (`auto` | `arq` | `inline`):
    - `inline`: always run asynchronously inside FastAPI process.
    - `arq`: strictly enqueue into ARQ Redis queue (raises on Redis error).
    - `auto`: enqueue to ARQ if Redis is healthy & ARQ worker heartbeat is alive;
      otherwise immediately run inline so jobs NEVER stay stuck in QUEUED.
    """
    mode = settings.ai_execution_mode

    if mode == "inline":
        print(
            f"[AI QUEUE FALLBACK] AI_EXECUTION_MODE=inline, running job inline (job_id={ai_job_id})",
            flush=True,
        )
        launch_inline_ai_job(ai_job_id)
        return "inline"

    if mode == "arq":
        await enqueue_ai_job(ai_job_id)
        return "arq"

    # mode == "auto"
    redis_ok, arq_alive, _hb_age, detail = await probe_redis_and_worker(timeout_sec=3.5)
    if redis_ok and arq_alive:
        try:
            await enqueue_ai_job(ai_job_id)
            return "arq"
        except Exception as exc:
            print(
                f"[AI QUEUE FALLBACK] ARQ enqueue failed ({type(exc).__name__}: {exc}), "
                f"running job inline (job_id={ai_job_id})",
                flush=True,
            )
            launch_inline_ai_job(ai_job_id)
            return "inline"

    print(
        f"[AI QUEUE FALLBACK] ARQ worker offline, running job inline "
        f"(job_id={ai_job_id}, redis_ok={redis_ok}, detail={detail})",
        flush=True,
    )
    launch_inline_ai_job(ai_job_id)
    return "inline"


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


async def _is_job_terminated(job_uuid: uuid.UUID) -> bool:
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(AIJob.status).where(AIJob.id == job_uuid))
        cur = res.scalar_one_or_none()
        return cur is None or cur in TERMINAL_AI_STATUSES


async def _set_job_status(
    job_uuid: uuid.UUID,
    new_status: AIJobStatus,
    *,
    progress_detail: Optional[str] = None,
    error_message: Optional[str] = None,
) -> bool:
    """Update AIJob status, progress_detail & updated_at if job is still active (never overwrite terminal)."""
    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(AIJob).where(AIJob.id == job_uuid).with_for_update()
        )
        job = res.scalar_one_or_none()
        if job is None or job.status in TERMINAL_AI_STATUSES:
            return False
        now = datetime.now(timezone.utc)
        job.status = new_status
        job.updated_at = now
        if progress_detail is not None:
            job.progress_detail = progress_detail[:255]
        if error_message is not None:
            job.error_message = error_message[:1500]
        if new_status in TERMINAL_AI_STATUSES:
            job.completed_at = now
        await db.commit()
        return True


async def _set_progress_detail(job_uuid: uuid.UUID, detail: str) -> bool:
    """Update granular `progress_detail` & `updated_at` without changing top-level status."""
    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(AIJob).where(AIJob.id == job_uuid).with_for_update()
        )
        job = res.scalar_one_or_none()
        if job is None or job.status in TERMINAL_AI_STATUSES:
            return False
        job.progress_detail = detail[:255]
        job.updated_at = datetime.now(timezone.utc)
        await db.commit()
        return True


async def _fail_job_and_refund_quota(job_uuid: uuid.UUID, error_message: str) -> bool:
    """Mark AI job FAILED and atomically refund 1 AI quota (strictly idempotent)."""
    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(AIJob).where(AIJob.id == job_uuid).with_for_update()
        )
        job = res.scalar_one_or_none()
        if job is None or job.status in TERMINAL_AI_STATUSES:
            return False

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

        now = datetime.now(timezone.utc)
        job.status = AIJobStatus.FAILED
        job.progress_detail = "Gagal — kuota AI telah dikembalikan."
        job.error_message = error_message[:1500]
        job.updated_at = now
        job.completed_at = now
        await db.commit()
        return True


async def recover_stale_ai_jobs(
    db: Optional[AsyncSession] = None,
    *,
    job_id: Optional[uuid.UUID] = None,
    queued_timeout_sec: int = STALE_QUEUED_TIMEOUT_SEC,
    active_timeout_sec: int = STALE_ACTIVE_TIMEOUT_SEC,
) -> int:
    """
    Auto-recover stuck AI jobs and refund `ai_quota_left += 1` (idempotent):
    - `QUEUED` for > 90s without being picked up
    - `SCRAPING`/`ANALYZING`/`GENERATING`/`POLISHING` for > 5 minutes without status update
    """
    owns_session = db is None
    session = db if db is not None else AsyncSessionLocal()
    recovered = 0
    now = datetime.now(timezone.utc)
    queued_cutoff = now - timedelta(seconds=queued_timeout_sec)
    active_cutoff = now - timedelta(seconds=active_timeout_sec)

    try:
        stale_filter = or_(
            (AIJob.status == AIJobStatus.QUEUED) & (AIJob.created_at < queued_cutoff),
            (AIJob.status.in_(ACTIVE_AI_STATUSES))
            & (func.coalesce(AIJob.updated_at, AIJob.created_at) < active_cutoff),
        )
        stmt = select(AIJob.id).where(stale_filter)
        if job_id is not None:
            stmt = stmt.where(AIJob.id == job_id)

        candidate_ids = list((await session.execute(stmt)).scalars().all())
        if not candidate_ids:
            return 0

        for cid in candidate_ids:
            j_res = await session.execute(
                select(AIJob).where(AIJob.id == cid).with_for_update()
            )
            locked_job = j_res.scalar_one_or_none()
            if locked_job is None or locked_job.status in TERMINAL_AI_STATUSES:
                continue

            # Re-verify staleness under lock
            ref_ts = locked_job.updated_at or locked_job.created_at
            is_stale_queued = (
                locked_job.status == AIJobStatus.QUEUED
                and locked_job.created_at < queued_cutoff
            )
            is_stale_active = (
                locked_job.status in ACTIVE_AI_STATUSES and ref_ts < active_cutoff
            )
            if not (is_stale_queued or is_stale_active):
                continue

            u_res = await session.execute(
                select(User).where(User.id == locked_job.user_id).with_for_update()
            )
            locked_user = u_res.scalar_one_or_none()
            if locked_user is not None:
                locked_user.ai_quota_left += 1

            prev_status = locked_job.status.value
            locked_job.status = AIJobStatus.FAILED
            locked_job.error_message = (
                "Antrean timeout — worker tidak merespons. Kuota AI telah dikembalikan."
                if is_stale_queued
                else "Proses AI melebihi batas waktu tanpa progres. Kuota AI telah dikembalikan."
            )
            locked_job.updated_at = now
            locked_job.completed_at = now
            recovered += 1

            # Cancel any lingering inline task if present
            inline_task = _INLINE_AI_TASKS.pop(str(cid), None)
            if inline_task is not None and not inline_task.done():
                inline_task.cancel()

            print(
                f"[AI STALE RECOVERY] job_id={cid} prev_status={prev_status} -> FAILED "
                f"(+1 ai_quota_left refunded)",
                flush=True,
            )

        if recovered > 0:
            await session.commit()
        return recovered
    finally:
        if owns_session:
            await session.close()


async def cancel_ai_job_and_refund(
    db: AsyncSession,
    *,
    job_id: uuid.UUID,
    user_id: uuid.UUID,
) -> tuple[Optional[AIJob], bool, int]:
    """
    Cancel a non-terminal AI job owned by `user_id` and refund +1 AI quota (strictly idempotent).
    Returns `(job, quota_refunded, new_ai_quota_left)`.
    """
    j_res = await db.execute(
        select(AIJob)
        .where(AIJob.id == job_id, AIJob.user_id == user_id)
        .with_for_update()
    )
    job = j_res.scalar_one_or_none()
    if job is None:
        return None, False, 0

    u_res = await db.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = u_res.scalar_one()

    if job.status in TERMINAL_AI_STATUSES:
        return job, False, int(user.ai_quota_left)

    now = datetime.now(timezone.utc)
    prev_status = job.status.value
    job.status = AIJobStatus.CANCELLED
    job.progress_detail = "Dibatalkan oleh pengguna."
    job.error_message = "Dibatalkan oleh pengguna. Kuota AI telah dikembalikan."
    job.updated_at = now
    job.completed_at = now
    user.ai_quota_left += 1
    await db.commit()
    await db.refresh(job)

    inline_task = _INLINE_AI_TASKS.pop(str(job_id), None)
    if inline_task is not None and not inline_task.done():
        inline_task.cancel()

    print(
        f"[AI JOB CANCELLED] job_id={job_id} prev_status={prev_status} "
        f"user={user_id} refunded=+1 (new quota={user.ai_quota_left})",
        flush=True,
    )
    return job, True, int(user.ai_quota_left)


async def run_ai_generate_job(ctx: dict[str, Any], ai_job_id: str) -> dict[str, Any]:
    """Full asynchronous 3-Pass AI Template Studio pipeline executed by ARQ or inline fallback."""
    job_uuid = uuid.UUID(ai_job_id)
    runner_label = str(ctx.get("runner") or "arq")
    # Always track temp_scrape/<job_id> so ref_frame_* and our_frame_* are guaranteed cleaned in finally
    scrape_dir: Optional[Path] = (
        settings.resolved_local_storage_path / "temp_scrape" / str(ai_job_id)
    )

    print(f"[AI WORKER PICKED] job_id={ai_job_id} runner={runner_label}", flush=True)
    logger.info("[ai-worker] Picked up AI job %s (runner=%s)", ai_job_id, runner_label)

    try:
        # Load job + user-attached assets
        async with AsyncSessionLocal() as db:
            res = await db.execute(select(AIJob).where(AIJob.id == job_uuid))
            job = res.scalar_one_or_none()
            if job is None:
                logger.warning("[ai-worker] AIJob %s not found.", ai_job_id)
                return {"status": "missing"}
            if job.status in TERMINAL_AI_STATUSES:
                print(
                    f"[AI WORKER SKIP] job_id={ai_job_id} already {job.status.value}",
                    flush=True,
                )
                return {"status": job.status.value}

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
        audio_local_path: Optional[Path] = None
        analysis: Optional[MediaAnalysisResult] = None
        aligned_words: list[dict[str, Any]] = []

        # Step 1 & 2: SCRAPING -> ANALYZING (when tiktok_url / reference video provided)
        if tiktok_url and tiktok_url.strip():
            if not await _set_job_status(
                job_uuid,
                AIJobStatus.SCRAPING,
                progress_detail="Scraping: Mengunduh video referensi & ekstrak audio permanen...",
            ):
                return {"status": "CANCELLED"}
            t_scrape = time.perf_counter()
            scraped = await scrape_reference_video(ai_job_id, tiktok_url.strip())
            print(
                f"[PIPELINE STEP] Scraping & Audio Extraction took {time.perf_counter() - t_scrape:.2f}s",
                flush=True,
            )
            scrape_dir = scraped.scrape_dir
            video_path = scraped.video_path
            reference_audio_url = scraped.public_audio_url
            audio_local_path = scraped.audio_local_path or scraped.audio_wav_path

            if await _is_job_terminated(job_uuid):
                return {"status": "CANCELLED"}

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

            if not await _set_job_status(
                job_uuid,
                AIJobStatus.ANALYZING,
                progress_detail="Audio Analysis: Mengekstrak BPM, bass drop, beat 60fps & scene cuts...",
            ):
                return {"status": "CANCELLED"}
            t_analyze = time.perf_counter()
            analysis = await analyze_reference_media(
                video_path=scraped.video_path,
                audio_wav_path=scraped.audio_wav_path,
                target_fps=60,
            )
            print(
                f"[PIPELINE STEP] Audio & Beat Analysis took {time.perf_counter() - t_analyze:.2f}s",
                flush=True,
            )
            print(
                f"[ai-worker] job={ai_job_id} ANALYSIS SUMMARY: dropTimeSec={analysis.drop_time_sec:.2f}s "
                f"(dropFrame={analysis.drop_frame}), bpm={analysis.bpm}, "
                f"sceneCuts={len(analysis.scene_cut_frames)}, dropBeats={len(analysis.drop_beat_frames)}",
                flush=True,
            )

        # Fallback to user-uploaded AUDIO_TRACK if no reference video audio was extracted
        if audio_local_path is None:
            for a in user_assets_dicts:
                if a.get("role") == "AUDIO_TRACK" and a.get("storage_key"):
                    cand = settings.resolved_local_storage_path / str(a["storage_key"])
                    if cand.is_file():
                        audio_local_path = cand
                        break

        # Step 2.5: Local Word-Level Lyrics Alignment (faster-whisper CPU int8, 45s timeout)
        if audio_local_path is not None and audio_local_path.is_file():
            await _set_progress_detail(
                job_uuid,
                "Lyrics Aligner: Mengekstrak timestamp lirik per kata (faster-whisper)...",
            )
            align_res = await align_audio_lyrics(
                audio_local_path,
                fps=60,
                timeout_sec=45.0,
            )
            aligned_words = align_res.to_prompt_list()

        # Step 3: GENERATING -> POLISHING (3-Pass Vision + Smart Skill Composer + Pass 3 Critic)
        if not await _set_job_status(
            job_uuid,
            AIJobStatus.GENERATING,
            progress_detail=(
                "Pass 1: Mengunggah video & menunggu Gemini Vision..."
                if video_path is not None
                else "Pass 1: Menyiapkan konteks prompt teks..."
            ),
        ):
            return {"status": "CANCELLED"}

        async def _report_progress(detail: str) -> None:
            await _set_progress_detail(job_uuid, detail)

        async def _check_cancelled() -> bool:
            return await _is_job_terminated(job_uuid)

        async def _mark_polishing(active_skills: list[str], recalled_ids: list[str]) -> None:
            async with AsyncSessionLocal() as db:
                res = await db.execute(
                    select(AIJob).where(AIJob.id == job_uuid).with_for_update()
                )
                j = res.scalar_one_or_none()
                if j is not None and j.status not in TERMINAL_AI_STATUSES:
                    j.status = AIJobStatus.POLISHING
                    j.progress_detail = "Pass 3: Merender snapshot & Visual QA..."
                    j.active_skills = active_skills
                    j.recalled_recipe_ids = recalled_ids
                    j.updated_at = datetime.now(timezone.utc)
                    await db.commit()

        gen_res = await generate_blueprint_from_ai(
            mode=mode.value,
            prompt_text=prompt_text,
            storyboard=storyboard_json,
            analysis=analysis,
            user_assets=user_assets_dicts,
            video_path=video_path,
            reference_audio_url=reference_audio_url,
            aligned_words=aligned_words,
            job_id=ai_job_id,
            scrape_dir=scrape_dir,
            on_progress=_report_progress,
            on_pass3_start=_mark_polishing,
            is_cancelled=_check_cancelled,
        )

        if await _is_job_terminated(job_uuid):
            print(
                f"[AI WORKER ABORT] job_id={ai_job_id} was cancelled before saving result",
                flush=True,
            )
            return {"status": "CANCELLED"}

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
            job_res = await db.execute(
                select(AIJob).where(AIJob.id == job_uuid).with_for_update()
            )
            locked_job = job_res.scalar_one()
            if locked_job.status in TERMINAL_AI_STATUSES:
                return {"status": locked_job.status.value}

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

            now = datetime.now(timezone.utc)
            locked_job.result_template_id = tpl.id
            locked_job.recalled_recipe_ids = recalled_recipe_ids
            locked_job.active_skills = active_skills
            locked_job.qa_report_json = qa_report
            locked_job.used_freeform_canvas = used_freeform_canvas
            locked_job.status = AIJobStatus.DONE
            locked_job.progress_detail = "Selesai — Blueprint 60fps & Proyek Studio siap dibuka."
            locked_job.updated_at = now
            locked_job.completed_at = now
            await db.commit()

            print(
                f"[AI WORKER DONE] job_id={ai_job_id} runner={runner_label} "
                f"template={tpl.id} project={project.id}",
                flush=True,
            )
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

    except asyncio.TimeoutError as exc:
        logger.exception("[ai-worker] TIMEOUT job=%s: %s", ai_job_id, exc)
        await _fail_job_and_refund_quota(
            job_uuid,
            "Pipeline AI melebihi batas waktu (timeout). Kuota AI telah dikembalikan otomatis.",
        )
        return {"status": "FAILED", "error": "timeout"}

    except asyncio.CancelledError:
        # Distinguish user cancellation vs ARQ job_timeout cancellation
        if not await _is_job_terminated(job_uuid):
            await _fail_job_and_refund_quota(
                job_uuid,
                "Job dihentikan karena batas waktu ARQ worker (420s). Kuota AI telah dikembalikan otomatis.",
            )
            print(
                f"[AI WORKER TIMEOUT-CANCEL] job_id={ai_job_id} marked FAILED & refunded +1 quota",
                flush=True,
            )
            return {"status": "FAILED", "error": "arq_timeout"}
        print(f"[AI WORKER CANCELLED] job_id={ai_job_id} task cancelled", flush=True)
        return {"status": "CANCELLED"}

    except Exception as exc:
        logger.exception("[ai-worker] FAILED job=%s: %s", ai_job_id, exc)
        await _fail_job_and_refund_quota(job_uuid, str(exc))
        return {"status": "FAILED", "error": str(exc)}

    finally:
        # ALWAYS clean up temporary scraped video & wav files (never touches uploads/audio/)
        await asyncio.to_thread(cleanup_scrape_dir, scrape_dir)


async def cleanup_expired_storage(ctx: dict[str, Any]) -> dict[str, int]:
    """Periodic cleanup for stale temp_scrape folders, stale AI jobs, and expired (>48h) MP4 renders."""
    removed_renders = 0
    now = datetime.now(timezone.utc)
    renders_dir = settings.resolved_local_storage_path / "renders"

    recovered_jobs = await recover_stale_ai_jobs()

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

    return {"removed_renders": removed_renders, "recovered_stale_jobs": recovered_jobs}


class WorkerSettings:
    functions = [run_ai_generate_job]
    cron_jobs = [cron(cleanup_expired_storage, minute=0)]
    on_startup = on_worker_startup
    on_shutdown = on_worker_shutdown
    queue_name = AI_QUEUE_NAME
    redis_settings = build_arq_redis_settings()
    max_jobs = 2
    job_timeout = 420
    poll_delay = 0.5
    health_check_interval = AI_WORKER_HEARTBEAT_INTERVAL_SEC
    keep_result = 3600
