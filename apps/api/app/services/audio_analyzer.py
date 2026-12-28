from __future__ import annotations

import asyncio
import json
import subprocess
import time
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
class EnergySample:
    time_sec: float
    frame: int
    sub_bass_rms: float
    full_rms: float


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
    drop_time_sec: float
    drop_frame: int
    drop_beat_frames: list[int]
    scene_cut_frames: list[int]
    scene_cuts: list[SceneCut]
    energy_curve: list[EnergySample]

    @property
    def target_dimensions(self) -> tuple[int, int, str]:
        """Determine exact Remotion canvas dimensions matching reference video aspect ratio."""
        if abs(self.width - self.height) < 50:
            return 1080, 1080, "1:1"
        if self.width > self.height:
            return 1920, 1080, "16:9"
        return 1080, 1920, "9:16"

    def to_prompt_dict(self) -> dict[str, Any]:
        target_w, target_h, aspect = self.target_dimensions
        return {
            "sourceWidth": self.width,
            "sourceHeight": self.height,
            "targetWidth": target_w,
            "targetHeight": target_h,
            "aspect_ratio": aspect,
            "source_fps": round(self.source_fps, 2),
            "target_fps": 60,
            "duration_sec": round(self.duration_sec, 2),
            "durationInFrames": self.duration_in_frames,
            "bpm": round(self.bpm, 1),
            "dropTimeSec": round(self.drop_time_sec, 2),
            "dropFrame": self.drop_frame,
            "sceneCutFrames": self.scene_cut_frames[:30],
            "beatFrames": self.beat_frames[:160],
            "dropBeatFrames": self.drop_beat_frames[:120],
            "sceneCuts": [asdict(c) for c in self.scene_cuts[:20]],
            "subBassEnergyCurve": [
                {
                    "t": s.time_sec,
                    "frame": s.frame,
                    "subBass": s.sub_bass_rms,
                    "rms": s.full_rms,
                }
                for s in self.energy_curve[:60]
            ],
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

    if not streams:
        raise RuntimeError(f"Tidak ditemukan stream video valid pada {video_path}")

    width = int(streams[0].get("width") or 1080)
    height = int(streams[0].get("height") or 1920)

    raw_fps = streams[0].get("r_frame_rate", "30/1")
    if "/" in str(raw_fps):
        num, den = str(raw_fps).split("/", 1)
        source_fps = float(num) / max(1.0, float(den))
    else:
        source_fps = float(raw_fps or 30.0)

    raw_dur = fmt.get("duration") or streams[0].get("duration")
    if not raw_dur:
        raise RuntimeError(f"Durasi video tidak terbaca dari ffprobe untuk {video_path}")
    duration_sec = max(1.0, min(180.0, float(raw_dur)))
    return width, height, source_fps, duration_sec


def _detect_scenes_sync(
    video_path: Path,
    duration_sec: float,
    target_fps: int = 60,
) -> tuple[list[SceneCut], list[int]]:
    from scenedetect import ContentDetector, SceneManager, open_video

    video = open_video(str(video_path))
    scene_manager = SceneManager()
    scene_manager.add_detector(ContentDetector(threshold=24.0, min_scene_len=12))
    scene_manager.detect_scenes(video=video)
    scene_list = scene_manager.get_scene_list()

    total_frames = max(target_fps, int(round(duration_sec * target_fps)))
    if not scene_list:
        full_scene = SceneCut(
            index=0,
            start_sec=0.0,
            end_sec=round(duration_sec, 3),
            start_frame=0,
            end_frame=total_frames,
            duration_frames=total_frames,
        )
        return [full_scene], [0]

    cuts: list[SceneCut] = []
    cut_frames: list[int] = []
    for idx, (start_tc, end_tc) in enumerate(scene_list):
        s_sec = max(0.0, float(start_tc.get_seconds()))
        e_sec = min(duration_sec, float(end_tc.get_seconds()))
        s_frame = int(round(s_sec * target_fps))
        e_frame = min(total_frames, max(s_frame + 12, int(round(e_sec * target_fps))))
        cuts.append(
            SceneCut(
                index=idx,
                start_sec=round(s_sec, 3),
                end_sec=round(e_sec, 3),
                start_frame=s_frame,
                end_frame=e_frame,
                duration_frames=max(12, e_frame - s_frame),
            )
        )
        cut_frames.append(s_frame)

    return cuts, sorted(set(cut_frames))


def _analyze_audio_and_drop_sync(
    audio_wav_path: Optional[Path],
    duration_sec: float,
    scene_cut_frames: list[int],
    target_fps: int = 60,
) -> tuple[float, list[float], list[int], float, int, list[int], list[EnergySample]]:
    import librosa
    import numpy as np
    from scipy.signal import butter, sosfiltfilt

    total_frames = max(target_fps, int(round(duration_sec * target_fps)))

    if audio_wav_path is None or not audio_wav_path.is_file():
        raise RuntimeError(
            "Audio WAV tidak tersedia dari video referensi sehingga analisis bass drop & beat tidak dapat dilakukan."
        )

    y, sr = librosa.load(str(audio_wav_path), sr=22050, mono=True)
    if y.size < sr // 2:
        raise RuntimeError("Track audio video referensi terlalu pendek atau kosong.")

    # 1. Tempo & Beat Tracking (60fps)
    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    tempo, beat_indices = librosa.beat.beat_track(
        onset_envelope=onset_env, sr=sr
    )
    if isinstance(tempo, np.ndarray):
        bpm_val = float(tempo.flat[0]) if tempo.size > 0 else 128.0
    else:
        bpm_val = float(tempo)
    if bpm_val <= 50.0 or bpm_val >= 230.0:
        bpm_val = 128.0

    beat_times = librosa.frames_to_time(beat_indices, sr=sr)
    beat_times_sec = [
        round(float(t), 3) for t in beat_times if 0.0 <= float(t) < duration_sec
    ]
    beat_frames = sorted(
        {
            min(total_frames - 1, max(0, int(round(t * target_fps))))
            for t in beat_times_sec
        }
    )

    # 2. Sub-Bass (< 150Hz) Low-Pass Filter + RMS Energy Curve per 0.25s
    nyquist = 0.5 * sr
    cutoff_norm = min(0.95, 150.0 / nyquist)
    sos = butter(4, cutoff_norm, btype="lowpass", output="sos")
    y_sub = sosfiltfilt(sos, y)

    step_sec = 0.25
    win_samples = max(1, int(sr * step_sec))
    num_steps = max(4, int(len(y) // win_samples))

    sub_vals: list[float] = []
    full_vals: list[float] = []
    for i in range(num_steps):
        s = i * win_samples
        e = min(len(y), s + win_samples)
        sub_rms = float(np.sqrt(np.mean(y_sub[s:e] ** 2))) if e > s else 0.0
        full_rms = float(np.sqrt(np.mean(y[s:e] ** 2))) if e > s else 0.0
        sub_vals.append(sub_rms)
        full_vals.append(full_rms)

    max_sub = max(sub_vals) or 1e-6
    max_full = max(full_vals) or 1e-6
    sub_norm = [v / max_sub for v in sub_vals]
    full_norm = [v / max_full for v in full_vals]

    energy_curve = [
        EnergySample(
            time_sec=round(i * step_sec, 2),
            frame=min(total_frames - 1, int(round(i * step_sec * target_fps))),
            sub_bass_rms=round(sub_norm[i], 3),
            full_rms=round(full_norm[i], 3),
        )
        for i in range(num_steps)
    ]

    # 3. Bass Drop Detection: largest sustained sub-bass + RMS energy surge
    # Compare 1.5s (6 steps) before vs 1.5s (6 steps) after across [15% .. 78%] of track
    window = 6  # 6 * 0.25s = 1.5s
    start_idx = max(2, int(num_steps * 0.15))
    end_idx = max(start_idx + 1, min(num_steps - 2, int(num_steps * 0.78)))

    best_idx = start_idx
    best_score = -999.0
    for i in range(start_idx, end_idx):
        pre_s = max(0, i - window)
        post_e = min(num_steps, i + window)
        pre_sub = float(np.mean(sub_norm[pre_s:i])) if i > pre_s else 0.0
        post_sub = float(np.mean(sub_norm[i:post_e])) if post_e > i else 0.0
        pre_full = float(np.mean(full_norm[pre_s:i])) if i > pre_s else 0.0
        post_full = float(np.mean(full_norm[i:post_e])) if post_e > i else 0.0

        # Prioritize strong sub-bass kick entrance AND sustained post-drop energy
        delta_sub = post_sub - pre_sub
        delta_full = post_full - pre_full
        local_hit = sub_norm[i] - (sub_norm[i - 1] if i > 0 else 0.0)
        score = (delta_sub * 1.8) + (delta_full * 0.9) + (local_hit * 0.45) + (post_sub * 0.35)

        if score > best_score:
            best_score = score
            best_idx = i

    raw_drop_sec = best_idx * step_sec
    raw_drop_frame = int(round(raw_drop_sec * target_fps))

    # Snap dropFrame to a PySceneDetect cut within ±0.45s if one exists, else nearest beat within ±0.30s
    non_zero_cuts = [cf for cf in scene_cut_frames if cf > target_fps]
    snap_cut = min(
        non_zero_cuts,
        key=lambda cf: abs(cf - raw_drop_frame),
        default=None,
    )
    if snap_cut is not None and abs(snap_cut - raw_drop_frame) <= int(0.45 * target_fps):
        drop_frame = snap_cut
    else:
        snap_beat = min(
            beat_frames,
            key=lambda bf: abs(bf - raw_drop_frame),
            default=raw_drop_frame,
        )
        if abs(snap_beat - raw_drop_frame) <= int(0.30 * target_fps):
            drop_frame = snap_beat
        else:
            drop_frame = raw_drop_frame

    # Ensure sensible intro & drop room (>= 1.5s intro and >= 2.0s drop if video >= 5s)
    if duration_sec >= 5.0:
        min_drop = int(1.5 * target_fps)
        max_drop = max(min_drop + 30, total_frames - int(2.0 * target_fps))
        drop_frame = max(min_drop, min(max_drop, drop_frame))

    drop_time_sec = round(drop_frame / float(target_fps), 2)
    drop_beat_frames = [bf for bf in beat_frames if bf >= drop_frame]
    if not drop_beat_frames:
        # Synthesize beat frames from detected BPM starting cleanly at drop_frame
        step_f = max(18, int(round((60.0 / bpm_val) * target_fps)))
        drop_beat_frames = list(range(drop_frame, total_frames, step_f))

    return (
        round(bpm_val, 1),
        beat_times_sec,
        beat_frames,
        drop_time_sec,
        drop_frame,
        drop_beat_frames,
        energy_curve,
    )


def _analyze_all_sync(
    video_path: Path,
    audio_wav_path: Optional[Path],
    target_fps: int = 60,
) -> MediaAnalysisResult:
    t0 = time.perf_counter()
    width, height, source_fps, duration_sec = _probe_video_sync(video_path)
    duration_in_frames = max(120, int(round(duration_sec * target_fps)))
    scene_cuts, scene_cut_frames = _detect_scenes_sync(
        video_path, duration_sec, target_fps=target_fps
    )
    (
        bpm,
        beat_times_sec,
        beat_frames,
        drop_time_sec,
        drop_frame,
        drop_beat_frames,
        energy_curve,
    ) = _analyze_audio_and_drop_sync(
        audio_wav_path,
        duration_sec,
        scene_cut_frames,
        target_fps=target_fps,
    )

    elapsed = time.perf_counter() - t0
    print(
        f"[audio-analyzer] Done in {elapsed:.2f}s | {width}x{height} {duration_sec:.2f}s ({duration_in_frames}f @ 60fps) "
        f"| BPM={bpm:.1f} | dropTimeSec={drop_time_sec:.2f}s (dropFrame={drop_frame}) "
        f"| sceneCuts={scene_cut_frames[:10]} | totalBeats={len(beat_frames)} | dropBeats={len(drop_beat_frames)}",
        flush=True,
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
        drop_time_sec=drop_time_sec,
        drop_frame=drop_frame,
        drop_beat_frames=drop_beat_frames,
        scene_cut_frames=scene_cut_frames,
        scene_cuts=scene_cuts,
        energy_curve=energy_curve,
    )


async def analyze_reference_media(
    video_path: Path,
    audio_wav_path: Optional[Path],
    target_fps: int = 60,
) -> MediaAnalysisResult:
    """Extract video dimensions, PySceneDetect scene cuts, sub-bass energy curve, dropFrame, and librosa BPM + 60fps beats."""
    return await asyncio.to_thread(
        _analyze_all_sync, video_path, audio_wav_path, target_fps
    )
