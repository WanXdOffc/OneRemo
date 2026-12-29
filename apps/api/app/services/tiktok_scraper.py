from __future__ import annotations

import asyncio
import logging
import shutil
import subprocess
import time
import uuid
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

import yt_dlp

from app.core.config import REPO_ROOT, settings

logger = logging.getLogger("oneremo.tiktok_scraper")


@lru_cache(maxsize=2)
def resolve_media_binary(name: str) -> str:
    """Resolve ffmpeg/ffprobe from PATH or fallback to Remotion's bundled binary."""
    found = shutil.which(name)
    if found:
        return found

    exe_name = f"{name}.exe" if shutil.which("cmd") else name
    nm_root = REPO_ROOT / "node_modules"
    if nm_root.is_dir():
        for match in nm_root.rglob(exe_name):
            if match.is_file():
                return str(match)

    raise RuntimeError(
        f"Binary '{name}' tidak ditemukan di PATH maupun node_modules Remotion."
    )


@dataclass(frozen=True)
class ScrapedMedia:
    scrape_dir: Path
    video_path: Path
    audio_wav_path: Optional[Path]
    public_audio_url: Optional[str]
    audio_storage_key: Optional[str]
    audio_filename: Optional[str]
    source_title: str
    duration_hint_sec: Optional[float] = None
    audio_local_path: Optional[Path] = None


def _resolve_local_video_source(video_source: str) -> Optional[Path]:
    """Detect if video_source refers to a local file or local /storage/... URL."""
    raw = video_source.strip()
    if not raw:
        return None

    parsed = urlparse(raw)
    if parsed.scheme in ("http", "https"):
        if parsed.hostname in ("localhost", "127.0.0.1") and parsed.path.startswith("/storage/"):
            rel = parsed.path[len("/storage/") :].lstrip("/")
            candidate = (settings.resolved_local_storage_path / rel).resolve()
            if candidate.is_file():
                return candidate
        return None

    if raw.startswith("/storage/"):
        rel = raw[len("/storage/") :].lstrip("/")
        candidate = (settings.resolved_local_storage_path / rel).resolve()
        if candidate.is_file():
            return candidate

    p = Path(raw)
    if p.is_absolute() and p.is_file():
        return p

    rel_repo = (REPO_ROOT / raw).resolve()
    if rel_repo.is_file():
        return rel_repo

    rel_storage = (settings.resolved_local_storage_path / raw).resolve()
    if rel_storage.is_file():
        return rel_storage

    return None


def _extract_audio_tracks_sync(
    video_path: Path,
    wav_path: Path,
    persistent_mp3_path: Path,
) -> tuple[Optional[Path], Optional[Path]]:
    """Extract mono 22050Hz WAV for librosa AND browser-playable MP3 for Studio/Remotion."""
    ffmpeg_bin = resolve_media_binary("ffmpeg")

    # 1. Extract WAV for librosa sub-bass & beat analysis
    wav_proc = subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(video_path),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "22050",
            "-f",
            "wav",
            str(wav_path),
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    valid_wav = (
        wav_path
        if wav_proc.returncode == 0
        and wav_path.is_file()
        and wav_path.stat().st_size > 1000
        else None
    )

    # 2. Extract persistent MP3 (fallback to AAC .m4a if libmp3lame unavailable)
    persistent_mp3_path.parent.mkdir(parents=True, exist_ok=True)
    mp3_proc = subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(video_path),
            "-vn",
            "-c:a",
            "libmp3lame",
            "-q:a",
            "2",
            str(persistent_mp3_path),
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if (
        mp3_proc.returncode == 0
        and persistent_mp3_path.is_file()
        and persistent_mp3_path.stat().st_size > 1000
    ):
        return valid_wav, persistent_mp3_path

    # Fallback codec: AAC inside .m4a if ffmpeg build omits libmp3lame
    m4a_path = persistent_mp3_path.with_suffix(".m4a")
    aac_proc = subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(video_path),
            "-vn",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            str(m4a_path),
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    valid_audio = (
        m4a_path
        if aac_proc.returncode == 0
        and m4a_path.is_file()
        and m4a_path.stat().st_size > 1000
        else None
    )
    return valid_wav, valid_audio


def _download_with_ytdlp_sync(
    url: str, scrape_dir: Path
) -> tuple[Path, str, Optional[float]]:
    ffmpeg_bin = resolve_media_binary("ffmpeg")
    ffmpeg_dir = str(Path(ffmpeg_bin).parent)
    out_template = str(scrape_dir / "video.%(ext)s")

    ydl_opts = {
        "outtmpl": out_template,
        "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "merge_output_format": "mp4",
        "ffmpeg_location": ffmpeg_dir,
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 30,
        "retries": 2,
        "http_headers": {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            )
        },
    }

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=True)
        if not info:
            raise RuntimeError(f"yt-dlp gagal mengambil metadata dari URL: {url}")
        title = str(info.get("title") or info.get("id") or "TikTok Reference")
        duration_hint = (
            float(info["duration"]) if info.get("duration") is not None else None
        )

    mp4_path = scrape_dir / "video.mp4"
    if not mp4_path.is_file():
        candidates = [
            p
            for p in scrape_dir.iterdir()
            if p.is_file() and p.suffix.lower() in {".mp4", ".webm", ".mkv", ".mov"}
        ]
        if not candidates:
            raise RuntimeError(
                f"yt-dlp tidak menghasilkan file video MP4 yang valid untuk URL: {url}"
            )
        chosen = candidates[0]
        if chosen.suffix.lower() != ".mp4":
            subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-i",
                    str(chosen),
                    "-c:v",
                    "libx264",
                    "-c:a",
                    "aac",
                    str(mp4_path),
                ],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=True,
            )
        else:
            chosen.rename(mp4_path)

    if not mp4_path.is_file() or mp4_path.stat().st_size < 10_000:
        raise RuntimeError(
            f"File video hasil download rusak atau terlalu kecil ({url})."
        )

    return mp4_path, title, duration_hint


async def scrape_reference_video(job_id: str, video_source: str) -> ScrapedMedia:
    """Download clean TikTok video via yt-dlp (or copy local video), extract WAV + persistent audio."""
    t0 = time.perf_counter()
    scrape_dir = settings.resolved_local_storage_path / "temp_scrape" / str(job_id)
    scrape_dir.mkdir(parents=True, exist_ok=True)

    local_file = _resolve_local_video_source(video_source)
    if local_file is not None:
        video_path = scrape_dir / "video.mp4"
        await asyncio.to_thread(shutil.copy2, local_file, video_path)
        title = local_file.stem
        duration_hint = None
        source_kind = "LOCAL_FILE"
    else:
        video_path, title, duration_hint = await asyncio.to_thread(
            _download_with_ytdlp_sync, video_source, scrape_dir
        )
        source_kind = "YT_DLP"

    wav_target = scrape_dir / "audio.wav"
    audio_uuid = str(uuid.uuid4())
    persistent_audio_target = (
        settings.resolved_local_storage_path / "uploads" / "audio" / f"{audio_uuid}.mp3"
    )
    audio_wav_path, saved_audio_path = await asyncio.to_thread(
        _extract_audio_tracks_sync, video_path, wav_target, persistent_audio_target
    )

    public_audio_url: Optional[str] = None
    audio_storage_key: Optional[str] = None
    audio_filename: Optional[str] = None
    if saved_audio_path is not None and saved_audio_path.is_file():
        audio_storage_key = saved_audio_path.relative_to(
            settings.resolved_local_storage_path
        ).as_posix()
        public_audio_url = (
            f"{settings.public_storage_base_url.rstrip('/')}/{audio_storage_key}"
        )
        safe_title = "".join(
            ch if ch.isalnum() or ch in (" ", "-", "_") else "_" for ch in title
        ).strip()[:60] or "reference_audio"
        audio_filename = f"{safe_title}{saved_audio_path.suffix}"

    elapsed = time.perf_counter() - t0
    size_mb = video_path.stat().st_size / (1024 * 1024)
    print(
        f"[tiktok-scraper] job={job_id} kind={source_kind} done in {elapsed:.2f}s "
        f"(video={size_mb:.2f}MB, wav={'yes' if audio_wav_path else 'no'}, "
        f"permanent_audio={public_audio_url or 'none'})",
        flush=True,
    )
    logger.info(
        "[tiktok-scraper] job=%s done in %.2fs (%.2fMB)",
        job_id,
        elapsed,
        size_mb,
    )

    return ScrapedMedia(
        scrape_dir=scrape_dir,
        video_path=video_path,
        audio_wav_path=audio_wav_path,
        public_audio_url=public_audio_url,
        audio_storage_key=audio_storage_key,
        audio_filename=audio_filename,
        source_title=title,
        duration_hint_sec=duration_hint,
        audio_local_path=saved_audio_path,
    )


def compress_video_for_gemini(
    source_video_path: Path,
    output_path: Optional[Path] = None,
) -> Path:
    """Create a lightweight max-480px width, 12fps MP4 proxy WITH AUDIO INTACT (64k AAC) for Gemini Files API.
    Keeping audio ensures Gemini sees layout/motion/colors/text AND hears the lyrics simultaneously.
    Caller MUST delete the returned temporary file in a finally block.
    """
    if not source_video_path.is_file():
        raise FileNotFoundError(
            f"Video referensi tidak ditemukan untuk kompresi Gemini: {source_video_path}"
        )

    ffmpeg_bin = resolve_media_binary("ffmpeg")
    proxy_path = output_path or source_video_path.with_name(
        f"{source_video_path.stem}_gemini_480p.mp4"
    )
    proxy_path.parent.mkdir(parents=True, exist_ok=True)

    t0 = time.perf_counter()
    proc = subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(source_video_path),
            "-c:v",
            "libx264",
            "-vf",
            "scale='min(480,trunc(iw/2)*2)':-2",
            "-r",
            "12",
            "-preset",
            "veryfast",
            "-crf",
            "28",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "64k",
            "-movflags",
            "+faststart",
            str(proxy_path),
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )

    if (
        proc.returncode != 0
        or not proxy_path.is_file()
        or proxy_path.stat().st_size < 1024
    ):
        stderr_tail = (proc.stderr or b"").decode("utf-8", errors="ignore")[-400:]
        proxy_path.unlink(missing_ok=True)
        raise RuntimeError(
            f"FFmpeg gagal mengompresi video proxy 480p 12fps+audio untuk Gemini: {stderr_tail}"
        )

    src_mb = source_video_path.stat().st_size / (1024 * 1024)
    dst_mb = proxy_path.stat().st_size / (1024 * 1024)
    elapsed = time.perf_counter() - t0
    print(
        f"[tiktok-scraper] Compressed Gemini proxy in {elapsed:.2f}s: "
        f"{src_mb:.2f}MB -> {dst_mb:.2f}MB (max 480w, 12fps, aac 64k audio intact)",
        flush=True,
    )
    return proxy_path


def extract_reference_keyframes(
    video_path: Path,
    target_timestamps_sec: list[float],
    out_dir: Path,
    max_dim: int = 540,
) -> list[Path]:
    """Extract 3-4 lightweight PNG keyframes (max 540px) from the reference video at target timestamps.
    Saved into `out_dir` (inside `local_storage/temp_scrape/<job_id>/ref_frame_*.png`) so they are
    automatically cleaned up in `finally` without touching `uploads/audio/`.
    """
    if not video_path.is_file() or not target_timestamps_sec:
        return []

    ffmpeg_bin = resolve_media_binary("ffmpeg")
    out_dir.mkdir(parents=True, exist_ok=True)
    t0 = time.perf_counter()
    extracted: list[Path] = []
    safe_max = max(160, min(720, int(max_dim)))

    for idx, ts in enumerate(target_timestamps_sec[:4]):
        safe_ts = max(0.0, float(ts))
        out_path = out_dir / f"ref_frame_{idx:02d}.png"
        proc = subprocess.run(
            [
                ffmpeg_bin,
                "-y",
                "-ss",
                f"{safe_ts:.3f}",
                "-i",
                str(video_path),
                "-frames:v",
                "1",
                "-vf",
                f"scale='min({safe_max},iw)':'min({safe_max},ih)':force_original_aspect_ratio=decrease",
                str(out_path),
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=False,
        )
        if proc.returncode == 0 and out_path.is_file() and out_path.stat().st_size > 256:
            extracted.append(out_path)

    print(
        f"[tiktok-scraper] Extracted {len(extracted)}/{min(4, len(target_timestamps_sec))} "
        f"reference keyframes (max {safe_max}px) in {time.perf_counter() - t0:.2f}s -> {out_dir}",
        flush=True,
    )
    return extracted


def cleanup_scrape_dir(scrape_dir: Optional[Path]) -> None:
    """ONLY delete temporary files inside local_storage/temp_scrape/ — NEVER touch uploads/audio/."""
    if scrape_dir is None or not scrape_dir.exists():
        return
    temp_root = (settings.resolved_local_storage_path / "temp_scrape").resolve()
    resolved_target = scrape_dir.resolve()
    if temp_root not in resolved_target.parents:
        print(
            f"[tiktok-scraper] Refusing to delete path outside temp_scrape: {resolved_target}",
            flush=True,
        )
        return
    shutil.rmtree(resolved_target, ignore_errors=True)
    print(f"[tiktok-scraper] Cleaned temp_scrape dir: {resolved_target}", flush=True)
