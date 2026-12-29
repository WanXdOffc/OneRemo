"""
Word-Level Local Audio Lyrics Aligner powered by `faster-whisper` (CPU `int8`, `base` model).

Extracts deterministic word-level timestamps directly from permanent `.mp3`/`.wav`/`.m4a`
audio tracks so AI-generated kinetic typography & synced lyrics lock tightly to actual vocal
onsets and NEVER fire prematurely during instrumental intros.
"""

from __future__ import annotations

import asyncio
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

DEFAULT_WHISPER_MODEL_SIZE = "base"
DEFAULT_ALIGNER_TIMEOUT_SEC = 45.0

_MODEL_LOCK = threading.Lock()
_CACHED_MODELS: dict[str, Any] = {}


@dataclass(frozen=True)
class AlignedWord:
    word: str
    start_sec: float
    end_sec: float
    start_frame: int
    end_frame: int

    def to_dict(self) -> dict[str, Any]:
        return {
            "word": self.word,
            "startSec": self.start_sec,
            "endSec": self.end_sec,
            "startFrame": self.start_frame,
            "endFrame": self.end_frame,
        }


@dataclass(frozen=True)
class LyricsAlignmentResult:
    aligned_words: list[AlignedWord]
    language: Optional[str] = None
    first_vocal_sec: Optional[float] = None
    first_vocal_frame: Optional[int] = None
    took_sec: float = 0.0
    error: Optional[str] = None

    def to_prompt_list(self, max_words: int = 240) -> list[dict[str, Any]]:
        return [w.to_dict() for w in self.aligned_words[:max_words]]


def _get_whisper_model(model_size: str = DEFAULT_WHISPER_MODEL_SIZE) -> Any:
    """Thread-safe lazy singleton loader for faster-whisper (CPU int8)."""
    with _MODEL_LOCK:
        cached = _CACHED_MODELS.get(model_size)
        if cached is not None:
            return cached

        from faster_whisper import WhisperModel

        model = WhisperModel(
            model_size,
            device="cpu",
            compute_type="int8",
        )
        _CACHED_MODELS[model_size] = model
        return model


def _load_audio_16k_mono_float32(audio_path: Path) -> Any:
    """Decode any .mp3/.wav/.m4a audio into 16kHz mono float32 numpy array (avoids PyAV 19 metadata_errors bug)."""
    import subprocess
    import numpy as np

    try:
        import librosa

        y, _ = librosa.load(str(audio_path), sr=16000, mono=True)
        return np.asarray(y, dtype=np.float32)
    except Exception:
        # Fallback via FFmpeg raw f32le PCM pipe
        from app.services.tiktok_scraper import resolve_media_binary

        ffmpeg_bin = resolve_media_binary("ffmpeg")
        proc = subprocess.run(
            [
                ffmpeg_bin,
                "-v",
                "error",
                "-i",
                str(audio_path),
                "-ac",
                "1",
                "-ar",
                "16000",
                "-f",
                "f32le",
                "pipe:1",
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
        )
        return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def _align_audio_lyrics_sync(
    audio_path: Path,
    *,
    fps: int = 60,
    model_size: str = DEFAULT_WHISPER_MODEL_SIZE,
    language: Optional[str] = None,
) -> LyricsAlignmentResult:
    t0 = time.perf_counter()
    if not audio_path.is_file() or audio_path.stat().st_size < 512:
        return LyricsAlignmentResult(
            aligned_words=[],
            took_sec=round(time.perf_counter() - t0, 2),
            error=f"Audio file missing or empty: {audio_path}",
        )

    audio_array = _load_audio_16k_mono_float32(audio_path)
    if getattr(audio_array, "size", 0) < 1600:
        return LyricsAlignmentResult(
            aligned_words=[],
            took_sec=round(time.perf_counter() - t0, 2),
            error=f"Decoded audio too short: {audio_path}",
        )

    model = _get_whisper_model(model_size)

    def _run_transcribe(use_vad: bool) -> tuple[list[AlignedWord], Optional[str]]:
        segments, info = model.transcribe(
            audio_array,
            word_timestamps=True,
            vad_filter=use_vad,
            beam_size=2,
            condition_on_previous_text=False,
            language=language,
        )
        words_out: list[AlignedWord] = []
        safe_fps = max(1, int(fps))

        for seg in segments:
            seg_words = getattr(seg, "words", None) or []
            if seg_words:
                for w in seg_words:
                    text = str(getattr(w, "word", "") or "").strip()
                    if not text:
                        continue
                    s_sec = max(0.0, float(getattr(w, "start", 0.0) or 0.0))
                    e_sec = max(
                        s_sec + 0.04,
                        float(getattr(w, "end", s_sec + 0.15) or (s_sec + 0.15)),
                    )
                    s_frame = max(0, int(round(s_sec * safe_fps)))
                    e_frame = max(s_frame + 1, int(round(e_sec * safe_fps)))
                    words_out.append(
                        AlignedWord(
                            word=text,
                            start_sec=round(s_sec, 3),
                            end_sec=round(e_sec, 3),
                            start_frame=s_frame,
                            end_frame=e_frame,
                        )
                    )
            else:
                # Fallback to segment-level tokens if word timestamps absent on a segment
                seg_text = str(getattr(seg, "text", "") or "").strip()
                tokens = [tok for tok in seg_text.split() if tok]
                if not tokens:
                    continue
                seg_s = max(0.0, float(getattr(seg, "start", 0.0) or 0.0))
                seg_e = max(seg_s + 0.1, float(getattr(seg, "end", seg_s + 0.5) or (seg_s + 0.5)))
                step = (seg_e - seg_s) / len(tokens)
                for idx, tok in enumerate(tokens):
                    w_s = seg_s + idx * step
                    w_e = max(w_s + 0.04, w_s + step)
                    s_frame = max(0, int(round(w_s * safe_fps)))
                    e_frame = max(s_frame + 1, int(round(w_e * safe_fps)))
                    words_out.append(
                        AlignedWord(
                            word=tok,
                            start_sec=round(w_s, 3),
                            end_sec=round(w_e, 3),
                            start_frame=s_frame,
                            end_frame=e_frame,
                        )
                    )

        detected_lang = getattr(info, "language", None)
        return words_out, (str(detected_lang) if detected_lang else None)

    # Try VAD-filtered transcription first (filters instrumental intro noise); fallback without VAD if empty
    try:
        aligned_words, detected_lang = _run_transcribe(use_vad=True)
    except Exception:
        aligned_words, detected_lang = _run_transcribe(use_vad=False)

    if not aligned_words:
        try:
            aligned_words, detected_lang = _run_transcribe(use_vad=False)
        except Exception as exc:
            return LyricsAlignmentResult(
                aligned_words=[],
                took_sec=round(time.perf_counter() - t0, 2),
                error=f"{type(exc).__name__}: {exc}",
            )

    aligned_words.sort(key=lambda item: (item.start_sec, item.end_sec))
    first_sec = aligned_words[0].start_sec if aligned_words else None
    first_frame = aligned_words[0].start_frame if aligned_words else None
    took = round(time.perf_counter() - t0, 2)

    print(
        f"[LYRICS ALIGNER] Extracted {len(aligned_words)} aligned words from '{audio_path.name}' "
        f"in {took:.2f}s (lang={detected_lang or 'n/a'}, firstVocalSec={first_sec}, firstVocalFrame={first_frame})",
        flush=True,
    )

    return LyricsAlignmentResult(
        aligned_words=aligned_words,
        language=detected_lang,
        first_vocal_sec=first_sec,
        first_vocal_frame=first_frame,
        took_sec=took,
    )


async def align_audio_lyrics(
    audio_path: Path | str | None,
    *,
    fps: int = 60,
    timeout_sec: float = DEFAULT_ALIGNER_TIMEOUT_SEC,
    model_size: str = DEFAULT_WHISPER_MODEL_SIZE,
    language: Optional[str] = None,
) -> LyricsAlignmentResult:
    """
    Asynchronously run word-level audio alignment via `asyncio.to_thread` with a strict
    45s timeout and safe empty fallback on timeout or decode errors (never crashes pipeline).
    """
    if not audio_path:
        return LyricsAlignmentResult(aligned_words=[], error="No audio path provided")

    path_obj = Path(audio_path)
    if not path_obj.is_file():
        return LyricsAlignmentResult(
            aligned_words=[],
            error=f"Audio file not found: {path_obj}",
        )

    t0 = time.perf_counter()
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(
                _align_audio_lyrics_sync,
                path_obj,
                fps=fps,
                model_size=model_size,
                language=language,
            ),
            timeout=timeout_sec,
        )
    except asyncio.TimeoutError:
        took = round(time.perf_counter() - t0, 2)
        print(
            f"[LYRICS ALIGNER] Timeout after {took:.1f}s on '{path_obj.name}'; safely falling back to empty alignedWords.",
            flush=True,
        )
        return LyricsAlignmentResult(
            aligned_words=[],
            took_sec=took,
            error=f"timeout after {timeout_sec:.0f}s",
        )
    except Exception as exc:
        took = round(time.perf_counter() - t0, 2)
        print(
            f"[LYRICS ALIGNER] Failed safely ({type(exc).__name__}: {exc}); falling back to empty alignedWords.",
            flush=True,
        )
        return LyricsAlignmentResult(
            aligned_words=[],
            took_sec=took,
            error=f"{type(exc).__name__}: {exc}",
        )
