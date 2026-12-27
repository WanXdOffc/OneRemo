from __future__ import annotations

import ssl
from typing import Any, Optional
from urllib.parse import urlparse

import redis.asyncio as aioredis
from bullmq import Queue

from app.core.config import settings

RENDER_QUEUE_NAME = "remotion-render"


def _build_redis_client() -> aioredis.Redis:
    """Create an async Redis client compatible with local Redis and Upstash TLS."""
    raw_url = settings.redis_url.strip()
    parsed = urlparse(raw_url)

    # Upstash endpoints require TLS; normalize scheme if user left redis:// for *.upstash.io
    if parsed.hostname and parsed.hostname.endswith(".upstash.io") and parsed.scheme == "redis":
        raw_url = "rediss://" + raw_url[len("redis://") :]

    kwargs: dict[str, Any] = {
        "decode_responses": True,
        "socket_connect_timeout": 10,
        "socket_timeout": 15,
    }
    if raw_url.startswith("rediss://"):
        kwargs["ssl_cert_reqs"] = ssl.CERT_NONE

    return aioredis.from_url(raw_url, **kwargs)


async def enqueue_render_job(
    *,
    render_job_id: str,
    blueprint_json: dict[str, Any],
    custom_props_json: dict[str, Any],
    max_duration_frames: Optional[int] = None,
) -> str:
    """Push a render job into the BullMQ `remotion-render` queue in Redis."""
    redis_client = _build_redis_client()
    queue = Queue(RENDER_QUEUE_NAME, {"connection": redis_client})
    payload: dict[str, Any] = {
        "render_job_id": render_job_id,
        "blueprint_json": blueprint_json,
        "custom_props_json": custom_props_json or {},
    }
    if max_duration_frames is not None:
        payload["max_duration_frames"] = max_duration_frames

    try:
        job = await queue.add(
            "render-mp4",
            payload,
            {
                "jobId": render_job_id,
                "attempts": 1,
                "removeOnComplete": 50,
                "removeOnFail": 100,
            },
        )
        return str(job.id)
    finally:
        await queue.close()
        await redis_client.aclose()
