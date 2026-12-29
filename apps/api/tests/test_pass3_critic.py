from __future__ import annotations

import asyncio
import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from PIL import Image

from app.core.config import REPO_ROOT, settings
from app.schemas.blueprint import MotionTemplateBlueprint
from app.services.gemini_ai import (
    _run_vision_pass_3_critic_sync,
    pick_representative_frames,
    request_fast_stills,
)
from app.services.tiktok_scraper import cleanup_scrape_dir, extract_reference_keyframes


def _load_sample_blueprint() -> MotionTemplateBlueprint:
    raw = json.loads(
        (REPO_ROOT / "shared" / "examples" / "negoro-angin.golden.json").read_text(
            encoding="utf-8"
        )
    )
    return MotionTemplateBlueprint.model_validate(raw)


def test_pick_representative_frames_spreads_across_scenes() -> None:
    bp = _load_sample_blueprint()
    pairs = pick_representative_frames(bp, max_frames=4)
    assert 1 <= len(pairs) <= 4
    frames = [f for f, _ in pairs]
    assert frames == sorted(frames)
    assert all(0 <= f < bp.meta.durationInFrames for f in frames)


def test_extract_reference_keyframes_and_safe_cleanup() -> None:
    """Extract 3 lightweight <=540px PNG keyframes via FFmpeg and confirm temp_scrape cleanup."""
    sample_videos = list((REPO_ROOT / "contoh video").glob("*.mp4"))
    assert sample_videos, "No local sample .mp4 found in contoh video/"
    video_path = sample_videos[0]

    temp_dir = settings.resolved_local_storage_path / "temp_scrape" / "pytest_pass3_kf"
    try:
        paths = extract_reference_keyframes(
            video_path=video_path,
            target_timestamps_sec=[0.5, 2.0, 4.0],
            out_dir=temp_dir,
            max_dim=540,
        )
        assert len(paths) == 3
        for p in paths:
            assert p.is_file()
            with Image.open(p) as im:
                assert max(im.width, im.height) <= 540
    finally:
        cleanup_scrape_dir(temp_dir)
    assert not temp_dir.exists()


def test_request_fast_stills_graceful_fallback_when_offline() -> None:
    bp = _load_sample_blueprint()
    with patch.object(settings, "render_still_url", "http://127.0.0.1:59999"):
        paths = asyncio.run(
            request_fast_stills(
                job_id="offline_test",
                blueprint=bp,
                frames=[30, 90],
                timeout_sec=1.5,
            )
        )
    assert paths == []


def test_pass3_critic_auto_polishes_and_falls_back_safely(tmp_path: Path) -> None:
    bp = _load_sample_blueprint()

    # Create tiny dummy our_frame & ref_frame images
    our_img = tmp_path / "our_frame_00.jpg"
    ref_img = tmp_path / "ref_frame_00.png"
    Image.new("RGB", (270, 480), (20, 24, 36)).save(our_img, format="JPEG")
    Image.new("RGB", (270, 480), (240, 232, 215)).save(ref_img, format="PNG")

    # 1. Valid auto-polish revision when overallScore < 8
    revised_dict = bp.model_dump(mode="json", exclude_none=True)
    revised_dict["meta"]["title"] = "Negoro Angin Polished"
    fake_resp = SimpleNamespace(
        text=json.dumps(
            {
                "overallScore": 6,
                "referenceMatchScore": 7,
                "visualIssues": ["Text contrast slightly low on scene 1"],
                "shouldRevise": True,
                "revisedBlueprint": revised_dict,
            }
        )
    )

    with (
        patch("app.services.gemini_ai._create_genai_client", return_value=object()),
        patch(
            "app.services.gemini_ai._call_gemini_transparent",
            return_value=(fake_resp, "gemini-test-model"),
        ),
    ):
        polished, qa = _run_vision_pass_3_critic_sync(
            pass2_blueprint=bp,
            our_frame_paths=[our_img],
            ref_frame_paths=[ref_img],
            sampled_pairs=[(60, 1.0)],
            user_assets=[],
            reference_audio_url=None,
            no_text=False,
            analysis=None,
            observation=None,
            model_chain=["gemini-test-model"],
        )

    assert qa["overall_score"] == 6
    assert qa["reference_match_score"] == 7
    assert qa["revised"] is True
    assert polished.meta.title == "Negoro Angin Polished"

    # 2. Invalid revisedBlueprint safely falls back to Pass 2 blueprint
    bad_resp = SimpleNamespace(
        text=json.dumps(
            {
                "overallScore": 5,
                "referenceMatchScore": 5,
                "visualIssues": ["Broken layout"],
                "shouldRevise": True,
                "revisedBlueprint": {"version": "999.0", "bad_field": True},
            }
        )
    )
    with (
        patch("app.services.gemini_ai._create_genai_client", return_value=object()),
        patch(
            "app.services.gemini_ai._call_gemini_transparent",
            return_value=(bad_resp, "gemini-test-model"),
        ),
    ):
        kept, qa2 = _run_vision_pass_3_critic_sync(
            pass2_blueprint=bp,
            our_frame_paths=[our_img],
            ref_frame_paths=[],
            sampled_pairs=[(60, 1.0)],
            user_assets=[],
            reference_audio_url=None,
            no_text=False,
            analysis=None,
            observation=None,
            model_chain=["gemini-test-model"],
        )

    assert qa2["revised"] is False
    assert kept.meta.title == bp.meta.title
