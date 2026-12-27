from __future__ import annotations

import asyncio
import json
import subprocess
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Optional

from app.services.tiktok_scraper import resolve_media_binary


@dataclass(frozen=True)
class SceneCut:
    index: int
    start_sec: float
    end_sec: float
    start_frame: int
    end_frame: int
    duration_frames: int


@dataclass(frozen=True)
class MediaAnalysisResult:
    width: int
    height: int
    source_fps: float
    duration_sec: float
    duration_in_frames: int
    bpm: float
    beat_times_sec: list[float]
    beat_frames: list[int]
    scene_cuts: list[SceneCut]

    def to_prompt_dict(self) -> dict[str, Any]:
        return {
            "width": self.width,
            "height": self.height,
            "aspect_ratio": "1:1" if abs(self.width - self.height) < 80 else "9:16",
            "source_fps": round(self.source_fps, 2),
            "target_fps": 60,
            "duration_sec": round(self.duration_sec, 2),
            "duration_in_frames": self.duration_in_frames,
            "bpm": round(self.bpm, 1),
            "beat_frames_count": len(self.beat_frames),
            "beat_frames": self.beat_frames[:120],
            "scene_cuts": [asdict(c) for c in self.scene_cuts[:20]],
        }


def _probe_video_sync(video_path: Path) -> tuple[int, int, float, float]:
    ffprobe_bin = resolve_media_binary("ffprobe")
    cmd = [
        ffprobe_bin,
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height,r_frame_rate,duration",
        "-show_entries",
        "format=duration",
        "-of",
        "json",
        str(video_path),
    ]
    proc = subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    payload = json.loads(proc.stdout)
    streams = payload.get("streams") or []
    fmt = payload.get("format") or {}

    width = int(streams[0].get("width") or 1080) if streams else 1080
    height = int(streams[0].get("height") or 1920) if streams else 1920

    raw_fps = streams[0].get("r_frame_rate", "30/1") if streams else "30/1"
    if "/" in str(raw_fps):
        num, den = str(raw_fps).split("/", 1)
        source_fps = float(num) / max(1.0, float(den))
    else:
        source_fps = float(raw_fps or 30.0)

    raw_dur = (
        fmt.get("duration")
        or (streams[0].get("duration") if streams else None)
        or 15.0
    )
    duration_sec = max(1.0, min(120.0, float(raw_dur)))
    return width, height, source_fps, duration_sec


def _detect_scenes_sync(
    video_path: Path,
    duration_sec: float,
    target_fps: int = 60,
) -> list[SceneCut]:
    from scenedetect import ContentDetector, SceneManager, open_video

    video = open_video(str(video_path))
    scene_manager = SceneManager()
    scene_manager.add_detector(ContentDetector(threshold=27.0, min_scene_len=15))
    scene_manager.detect_scenes(video=video)
    scene_list = scene_manager.get_scene_list()

    total_frames = max(target_fps, int(round(duration_sec * target_fps)))
    if not scene_list:
        return [
            SceneCut(
                index=0,
                start_sec=0.0,
                end_sec=round(duration_sec, 3),
                start_frame=0,
                end_frame=total_frames,
                duration_frames=total_frames,
            )
        ]

    cuts: list[SceneCut] = []
    for idx, (start_tc, end_tc) in enumerate(scene_list):
        s_sec = max(0.0, float(start_tc.get_seconds()))
        e_sec = min(duration_sec, float(end_tc.get_seconds()))
        s_frame = int(round(s_sec * target_fps))
        e_frame = max(s_frame + 15, int(round(e_sec * target_fps)))
        cuts.append(
            SceneCut(
                index=idx,
                start_sec=round(s_sec, 3),
                end_sec=round(e_sec, 3),
                start_frame=s_frame,
                end_frame=min(total_frames, e_frame),
                duration_frames=max(15, min(total_frames, e_frame) - s_frame),
            )
        )
    return cuts


def _analyze_beats_sync(
    audio_wav_path: Optional[Path],
    duration_sec: float,
    target_fps: int = 60,
) -> tuple[float, list[float], list[int]]:
    total_frames = max(target_fps, int(round(duration_sec * target_fps)))

    if audio_wav_path is None or not audio_wav_path.is_file():
        # Synthesize clean 120 BPM fallback beat grid if video has no audio
        bpm = 120.0
        step = 60.0 / bpm
        times: list[float] = []
        t = 0.0
        while t < duration_sec:
            times.append(round(t, 3))
            t += step
        frames = sorted({min(total_frames - 1, int(round(x * target_fps))) for x in times})
        return bpm, times, frames

    import librosa
    import numpy as np

    y, sr = librosa.load(str(audio_wav_path), sr=22050, mono=True)
    if y.size == 0:
        return 120.0, [], []

    tempo, beat_indices = librosa.beat.beat_track(y=y, sr=sr)
    if isinstance(tempo, np.ndarray):
        bpm_val = float(tempo.flat[0]) if tempo.size > 0 else 120.0
    else:
        bpm_val = float(tempo)

    if bpm_val <= 40.0 or bpm_val >= 240.0:
        bpm_val = 120.0

    beat_times = librosa.frames_to_time(beat_indices, sr=sr)
    beat_times_sec = [round(float(t), 3) for t in beat_times if 0.0 <= float(t) < duration_sec]
    beat_frames = sorted(
        {
            min(total_frames - 1, max(0, int(round(t * target_fps))))
            for t in beat_times_sec
        }
    )
    return round(bpm_val, 1), beat_times_sec, beat_frames


def _analyze_all_sync(
    video_path: Path,
    audio_wav_path: Optional[Path],
    target_fps: int = 60,
) -> MediaAnalysisResult:
    width, height, source_fps, duration_sec = _probe_video_sync(video_path)
    duration_in_frames = max(120, int(round(duration_sec * target_fps)))
    scene_cuts = _detect_scenes_sync(video_path, duration_sec, target_fps=target_fps)
    bpm, beat_times_sec, beat_frames = _analyze_beats_sync(
        audio_wav_path, duration_sec, target_fps=target_fps
    )

    return MediaAnalysisResult(
        width=width,
        height=height,
        source_fps=source_fps,
        duration_sec=duration_sec,
        duration_in_frames=duration_in_frames,
        bpm=bpm,
        beat_times_sec=beat_times_sec,
        beat_frames=beat_frames,
        scene_cuts=scene_cuts,
    )


async def analyze_reference_media(
    video_path: Path,
    audio_wav_path: Optional[Path],
    target_fps: int = 60,
) -> MediaAnalysisResult:
    """Extract video dimensions, PySceneDetect scene cuts, and librosa BPM + 60fps beatFrames."""
    return await asyncio.to_thread(
        _analyze_all_sync, video_path, audio_wav_path, target_fps
    )
