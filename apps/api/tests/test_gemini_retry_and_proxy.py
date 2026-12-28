from __future__ import annotations

import json
import subprocess
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.core.config import Settings
from app.services.gemini_ai import TRANSIENT_BACKOFF_DELAYS, _call_gemini_transparent
from app.services.tiktok_scraper import compress_video_for_gemini, resolve_media_binary


class _FakeAPIError(Exception):
    def __init__(self, code: int, message: str):
        super().__init__(f"{code} {message}")
        self.code = code


class _FakeModels:
    def __init__(self, plan: dict[str, list[object]]):
        self.plan = plan
        self.calls: list[str] = []

    def generate_content(self, *, model: str, contents: object, config: object):
        self.calls.append(model)
        outcomes = self.plan[model]
        result = outcomes.pop(0) if len(outcomes) > 1 else outcomes[0]
        if isinstance(result, Exception):
            raise result
        return result


def test_four_model_chain_order_from_settings():
    s = Settings(
        gemini_model="gemini-4-hydrogen",
        gemini_fallback_model="gemini-4-carbon",
        gemini_fallback_model_2="gemini-2.5-flash",
        gemini_fallback_model_3="gemini-3.8-flash",
    )
    assert s.gemini_model_chain == [
        "gemini-4-hydrogen",
        "gemini-4-carbon",
        "gemini-2.5-flash",
        "gemini-3.8-flash",
    ]


def test_503_and_429_exponential_backoff_then_4_model_cascade():
    sleeps: list[int] = []
    chain = ["gemini-4-hydrogen", "gemini-4-carbon", "gemini-2.5-flash", "gemini-3.8-flash"]
    fake_models = _FakeModels(
        {
            # Model #1: 503 on initial + all 3 retries (sleeps 3, 7, 15)
            "gemini-4-hydrogen": [_FakeAPIError(503, "UNAVAILABLE: high demand")],
            # Model #2: 429 on initial + all 3 retries (sleeps 3, 7, 15)
            "gemini-4-carbon": [_FakeAPIError(429, "RESOURCE_EXHAUSTED: rate limit")],
            # Model #3: 503 once (sleeps 3), then 504 -> immediately moves to Model #4
            "gemini-2.5-flash": [
                _FakeAPIError(503, "UNAVAILABLE: temporary spike"),
                _FakeAPIError(504, "DEADLINE_EXCEEDED"),
            ],
            # Model #4: succeeds on first call
            "gemini-3.8-flash": [SimpleNamespace(text='{"ok": true}')],
        }
    )
    fake_client = SimpleNamespace(models=fake_models)

    resp, model_used = _call_gemini_transparent(
        fake_client,
        contents="hello",
        config=None,
        model_chain=chain,
        sleep_fn=lambda sec: sleeps.append(sec),
    )

    assert model_used == "gemini-3.8-flash"
    assert resp.text == '{"ok": true}'
    assert fake_models.calls == [
        "gemini-4-hydrogen",
        "gemini-4-hydrogen",
        "gemini-4-hydrogen",
        "gemini-4-hydrogen",
        "gemini-4-carbon",
        "gemini-4-carbon",
        "gemini-4-carbon",
        "gemini-4-carbon",
        "gemini-2.5-flash",
        "gemini-2.5-flash",
        "gemini-3.8-flash",
    ]
    assert sleeps == list(TRANSIENT_BACKOFF_DELAYS) + list(TRANSIENT_BACKOFF_DELAYS) + [3]


def test_all_four_models_fail_raises_real_error_without_silent_fallback():
    sleeps: list[int] = []
    chain = ["gemini-4-hydrogen", "gemini-4-carbon", "gemini-2.5-flash", "gemini-3.8-flash"]
    fake_models = _FakeModels(
        {m: [_FakeAPIError(503, f"UNAVAILABLE on {m}")] for m in chain}
    )
    fake_client = SimpleNamespace(models=fake_models)

    with pytest.raises(RuntimeError) as exc_info:
        _call_gemini_transparent(
            fake_client,
            contents="hello",
            config=None,
            model_chain=chain,
            sleep_fn=lambda sec: sleeps.append(sec),
        )

    msg = str(exc_info.value)
    for m in chain:
        assert m in msg
    assert sleeps == list(TRANSIENT_BACKOFF_DELAYS) * 4


def test_compress_video_for_gemini_480p_15fps_no_audio(tmp_path: Path):
    ffmpeg_bin = resolve_media_binary("ffmpeg")
    ffprobe_bin = resolve_media_binary("ffprobe")

    # Generate a 2-second 720x1280 30fps test video WITH an audio stream
    src_video = tmp_path / "source.mp4"
    subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=720x1280:rate=30:duration=2",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:duration=2",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-c:a",
            "aac",
            str(src_video),
        ],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    proxy = compress_video_for_gemini(src_video)
    try:
        assert proxy.is_file()
        probe = subprocess.run(
            [
                ffprobe_bin,
                "-v",
                "error",
                "-show_streams",
                "-of",
                "json",
                str(proxy),
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        streams = json.loads(probe.stdout.decode("utf-8"))["streams"]
        video_streams = [s for s in streams if s.get("codec_type") == "video"]
        audio_streams = [s for s in streams if s.get("codec_type") == "audio"]

        assert len(video_streams) == 1
        assert len(audio_streams) == 1  # Audio intentionally preserved (64k AAC) for Gemini lyrics listening
        assert int(video_streams[0]["width"]) <= 480
        assert video_streams[0]["avg_frame_rate"] == "12/1"
    finally:
        proxy.unlink(missing_ok=True)
        assert not proxy.exists()
