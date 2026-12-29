from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from app.core.config import settings
from app.models import AIJobStatus
from app.workers import ai_worker


def test_build_arq_redis_settings_upstash_tls_and_local(monkeypatch):
    # 1. Upstash TLS (rediss://)
    monkeypatch.setattr(
        settings,
        "redis_url",
        "rediss://default:secret-token@demo-123.upstash.io:6379/0",
    )
    tls_cfg = ai_worker.build_arq_redis_settings()
    assert tls_cfg.host == "demo-123.upstash.io"
    assert tls_cfg.port == 6379
    assert tls_cfg.ssl is True
    assert tls_cfg.ssl_cert_reqs == "none"
    assert tls_cfg.ssl_check_hostname is False
    assert tls_cfg.conn_timeout == 15
    assert tls_cfg.conn_retries == 5
    assert "secret-token" not in ai_worker.describe_redis_target()

    # 2. Local plain Redis (redis://)
    monkeypatch.setattr(settings, "redis_url", "redis://localhost:6379/2")
    local_cfg = ai_worker.build_arq_redis_settings()
    assert local_cfg.host == "localhost"
    assert local_cfg.database == 2
    assert local_cfg.ssl is False
    assert local_cfg.ssl_cert_reqs is None


def test_dispatch_auto_falls_back_inline_when_worker_offline(monkeypatch):
    monkeypatch.setattr(settings, "ai_execution_mode", "auto")

    async def _fake_probe(*, timeout_sec: float = 4.0):
        return (True, False, None, "Redis ok, worker offline")

    launched: list[str] = []

    def _fake_launch(job_id: str):
        launched.append(job_id)
        return None

    monkeypatch.setattr(ai_worker, "probe_redis_and_worker", _fake_probe)
    monkeypatch.setattr(ai_worker, "launch_inline_ai_job", _fake_launch)

    runner = asyncio.run(ai_worker.dispatch_ai_job("job-offline-1"))
    assert runner == "inline"
    assert launched == ["job-offline-1"]


def test_dispatch_auto_uses_arq_when_worker_alive(monkeypatch):
    monkeypatch.setattr(settings, "ai_execution_mode", "auto")

    async def _fake_probe(*, timeout_sec: float = 4.0):
        return (True, True, 2.1, None)

    enqueued: list[str] = []

    async def _fake_enqueue(job_id: str) -> str:
        enqueued.append(job_id)
        return f"ai-{job_id}"

    monkeypatch.setattr(ai_worker, "probe_redis_and_worker", _fake_probe)
    monkeypatch.setattr(ai_worker, "enqueue_ai_job", _fake_enqueue)

    runner = asyncio.run(ai_worker.dispatch_ai_job("job-online-1"))
    assert runner == "arq"
    assert enqueued == ["job-online-1"]


def test_cancel_ai_job_is_idempotent_no_double_refund():
    job_id = uuid.uuid4()
    user_id = uuid.uuid4()
    fake_job = SimpleNamespace(
        id=job_id,
        user_id=user_id,
        status=AIJobStatus.QUEUED,
        error_message=None,
        updated_at=datetime.now(timezone.utc),
        completed_at=None,
    )
    fake_user = SimpleNamespace(id=user_id, ai_quota_left=10)

    class _FakeScalarResult:
        def __init__(self, obj):
            self._obj = obj

        def scalar_one_or_none(self):
            return self._obj

        def scalar_one(self):
            return self._obj

    class _FakeSession:
        def __init__(self):
            self.calls = 0
            self.commits = 0

        async def execute(self, _stmt):
            self.calls += 1
            # Odd calls fetch job, even calls fetch user
            return _FakeScalarResult(fake_job if self.calls % 2 == 1 else fake_user)

        async def commit(self):
            self.commits += 1

        async def refresh(self, _obj):
            return None

    db = _FakeSession()

    # 1st cancel -> marks CANCELLED & refunds +1
    job1, refunded1, quota1 = asyncio.run(
        ai_worker.cancel_ai_job_and_refund(db, job_id=job_id, user_id=user_id)
    )
    assert job1 is fake_job
    assert job1.status == AIJobStatus.CANCELLED
    assert refunded1 is True
    assert quota1 == 11
    assert fake_user.ai_quota_left == 11

    # 2nd cancel -> idempotent, NO double refund
    job2, refunded2, quota2 = asyncio.run(
        ai_worker.cancel_ai_job_and_refund(db, job_id=job_id, user_id=user_id)
    )
    assert job2 is fake_job
    assert refunded2 is False
    assert quota2 == 11
    assert fake_user.ai_quota_left == 11


def test_pass2_skill_composer_enforces_18k_char_budget():
    from app.services.skill_loader import compose_pass2_skills_block

    res = compose_pass2_skills_block(
        observation=None,
        prompt_text="video kolase paper-craft pop art 3D editorial dengan tipografi stiker, beat cepat, dan freeform canvas",
        has_recalled_recipes=True,
        min_dynamic_skills=3,
        max_dynamic_skills=3,
        max_total_chars=18_000,
        log=False,
    )
    assert len(res.core_ids) == 3
    assert len(res.dynamic_ids) == 3
    assert len(res.prompt_block) <= 18_000
    assert "ANTI-COPY GUARD" in res.prompt_block


def test_auto_cutout_timeout_is_non_blocking_and_keeps_original(monkeypatch, tmp_path):
    from app.services import bg_removal, gemini_ai

    img_file = tmp_path / "photo.jpg"
    img_file.write_bytes(b"fake-jpg-bytes")
    monkeypatch.setattr(settings, "local_storage_dir", str(tmp_path))

    async def _slow_rembg(_raw_bytes, *, max_dim: int = 1024):
        await asyncio.sleep(5.0)
        return bg_removal.CutoutResult(png_bytes=b"png", used_rembg=True, note="slow")

    monkeypatch.setattr(bg_removal, "remove_background_to_png", _slow_rembg)

    progress_updates: list[str] = []

    async def _on_prog(msg: str):
        progress_updates.append(msg)

    assets = [
        {
            "id": None,
            "role": "HERO_PHOTO",
            "original_name": "photo.jpg",
            "storage_key": "photo.jpg",
            "public_url": "http://localhost:8000/storage/photo.jpg",
            "cutout_url": None,
        }
    ]
    out = asyncio.run(
        gemini_ai._auto_generate_hero_cutouts_if_needed(
            assets,
            per_photo_timeout_sec=0.05,
            total_timeout_sec=2.0,
            on_progress=_on_prog,
        )
    )
    assert len(out) == 1
    assert out[0]["cutout_url"] is None
    assert out[0]["public_url"] == "http://localhost:8000/storage/photo.jpg"
    assert any("Auto-Cutout: Memotong background foto 1/1" in p for p in progress_updates)

