from __future__ import annotations

import asyncio
import shutil
import subprocess
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

import yt_dlp

from app.core.config import REPO_ROOT, settings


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
    source_title: str
    duration_hint_sec: Optional[float] = None


def _resolve_local_video_source(video_source: str) -> Optional[Path]:
    """Detect if video_source refers to a local file or local /storage/... URL."""
    raw = video_source.strip()
    if not raw:
        return None

    # Handle http://localhost:8000/storage/... or /storage/...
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


def _extract_audio_wav_sync(video_path: Path, wav_path: Path) -> Optional[Path]:
    ffmpeg_bin = resolve_media_binary("ffmpeg")
    cmd = [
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
    ]
    proc = subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if proc.returncode == 0 and wav_path.is_file() and wav_path.stat().st_size > 1000:
        return wav_path
    return None


def _download_with_ytdlp_sync(url: str, scrape_dir: Path) -> tuple[Path, str, Optional[float]]:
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
            raise RuntimeError("yt-dlp tidak menghasilkan file video yang valid.")
        chosen = candidates[0]
        if chosen.suffix.lower() != ".mp4":
            # Transcode to mp4 cleanly
            subprocess.run(
                [ffmpeg_bin, "-y", "-i", str(chosen), "-c:v", "libx264", "-c:a", "aac", str(mp4_path)],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                check=True,
            )
        else:
            chosen.rename(mp4_path)

    return mp4_path, title, duration_hint


async def scrape_reference_video(job_id: str, video_source: str) -> ScrapedMedia:
    """Download TikTok video via yt-dlp (or copy local video file) to temp_scrape and extract audio.wav."""
    scrape_dir = settings.resolved_local_storage_path / "temp_scrape" / str(job_id)
    scrape_dir.mkdir(parents=True, exist_ok=True)

    local_file = _resolve_local_video_source(video_source)
    if local_file is not None:
        video_path = scrape_dir / "video.mp4"
        await asyncio.to_thread(shutil.copy2, local_file, video_path)
        title = local_file.stem
        duration_hint = None
    else:
        video_path, title, duration_hint = await asyncio.to_thread(
            _download_with_ytdlp_sync, video_source, scrape_dir
        )

    wav_target = scrape_dir / "audio.wav"
    audio_wav_path = await asyncio.to_thread(
        _extract_audio_wav_sync, video_path, wav_target
    )

    return ScrapedMedia(
        scrape_dir=scrape_dir,
        video_path=video_path,
        audio_wav_path=audio_wav_path,
        source_title=title,
        duration_hint_sec=duration_hint,
    )


def cleanup_scrape_dir(scrape_dir: Optional[Path]) -> None:
    """Always delete temporary scraped video & wav files."""
    if scrape_dir is not None and scrape_dir.exists():
        shutil.rmtree(scrape_dir, ignore_errors=True)
