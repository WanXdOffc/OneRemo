"""
Auto Background Removal service (`rembg` with lightweight `u2netp` model + safe fallback).

Produces a clean transparent RGBA PNG ready for `<StickerCutout>` die-cut stickers,
saved permanently at `uploads/cutouts/<uuid>.png`.
"""

from __future__ import annotations

import asyncio
import io
from dataclasses import dataclass
from typing import Any, Optional

_REMBG_SESSION: Optional[Any] = None
_REMBG_INIT_FAILED: bool = False


@dataclass
class CutoutResult:
    png_bytes: bytes
    used_rembg: bool
    note: str


def _get_rembg_session() -> Optional[Any]:
    global _REMBG_SESSION, _REMBG_INIT_FAILED
    if _REMBG_SESSION is not None:
        return _REMBG_SESSION
    if _REMBG_INIT_FAILED:
        return None
    try:
        from rembg import new_session

        _REMBG_SESSION = new_session("u2netp")
        print("[bg-removal] Loaded rembg u2netp session cleanly.", flush=True)
        return _REMBG_SESSION
    except Exception as exc:
        _REMBG_INIT_FAILED = True
        print(
            f"[bg-removal] rembg u2netp unavailable ({type(exc).__name__}: {exc}); using safe Pillow fallback.",
            flush=True,
        )
        return None


def _pillow_safe_fallback_png(raw_bytes: bytes) -> bytes:
    """
    Safe non-crashing fallback when rembg or u2netp weights are unavailable (e.g. offline):
    Converts the image to RGBA PNG; if the image already has transparency it preserves it cleanly,
    otherwise performs a conservative corner-color matte removal so sticker borders still work.
    """
    try:
        from PIL import Image

        with Image.open(io.BytesIO(raw_bytes)) as img:
            rgba = img.convert("RGBA")
            # Preserve existing alpha channel if the image already has transparency
            alpha_extrema = rgba.getchannel("A").getextrema()
            if alpha_extrema[0] < 250:
                buf = io.BytesIO()
                rgba.save(buf, format="PNG")
                return buf.getvalue()

            # Conservative uniform-background corner chroma key (only clears pixels very close to corner bg)
            w, h = rgba.size
            px = rgba.load()
            if px is not None and w >= 4 and h >= 4:
                corners = [
                    px[0, 0][:3],
                    px[w - 1, 0][:3],
                    px[0, h - 1][:3],
                    px[w - 1, h - 1][:3],
                ]
                avg_r = sum(c[0] for c in corners) / 4.0
                avg_g = sum(c[1] for c in corners) / 4.0
                avg_b = sum(c[2] for c in corners) / 4.0
                corner_spread = max(
                    abs(c[0] - avg_r) + abs(c[1] - avg_g) + abs(c[2] - avg_b)
                    for c in corners
                )
                if corner_spread < 45:
                    for y in range(h):
                        for x in range(w):
                            r, g, b, a = px[x, y]
                            dist = abs(r - avg_r) + abs(g - avg_g) + abs(b - avg_b)
                            if dist < 26:
                                px[x, y] = (r, g, b, 0)
                            elif dist < 44:
                                soft_a = int(((dist - 26) / 18.0) * 255)
                                px[x, y] = (r, g, b, min(a, soft_a))

            buf = io.BytesIO()
            rgba.save(buf, format="PNG")
            return buf.getvalue()
    except Exception:
        # Last-resort passthrough if Pillow is unavailable or file is SVG
        return raw_bytes


def _resize_image_max_dim(raw_bytes: bytes, max_dim: int = 1024) -> bytes:
    """Downscale photos exceeding `max_dim` (default 1024px) via Pillow before rembg inference."""
    try:
        from PIL import Image, ImageOps

        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            w, h = img.size
            if max(w, h) <= max_dim:
                return raw_bytes
            scale = max_dim / float(max(w, h))
            new_size = (max(1, int(round(w * scale))), max(1, int(round(h * scale))))
            resized = img.resize(new_size, Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            fmt = "PNG" if resized.mode in ("RGBA", "LA", "P") else "JPEG"
            if fmt == "JPEG":
                resized = resized.convert("RGB")
                resized.save(buf, format="JPEG", quality=92)
            else:
                resized.save(buf, format="PNG")
            return buf.getvalue()
    except Exception:
        return raw_bytes


def remove_background_sync(raw_bytes: bytes, *, max_dim: int = 1024) -> CutoutResult:
    """Resize to <=1024px then run rembg u2netp background removal synchronously with guaranteed safe fallback."""
    prepared_bytes = _resize_image_max_dim(raw_bytes, max_dim=max_dim)
    session = _get_rembg_session()
    if session is not None:
        try:
            from rembg import remove

            output_bytes = remove(prepared_bytes, session=session)
            if isinstance(output_bytes, (bytes, bytearray)) and len(output_bytes) > 0:
                return CutoutResult(
                    png_bytes=bytes(output_bytes),
                    used_rembg=True,
                    note="Background removed via rembg (u2netp, <=1024px).",
                )
        except Exception as exc:
            print(
                f"[bg-removal] rembg inference failed ({type(exc).__name__}: {exc}); using safe fallback.",
                flush=True,
            )

    fallback_png = _pillow_safe_fallback_png(prepared_bytes)
    return CutoutResult(
        png_bytes=fallback_png,
        used_rembg=False,
        note="Safe RGBA fallback PNG generated (rembg model unavailable).",
    )


async def remove_background_to_png(
    raw_bytes: bytes, *, max_dim: int = 1024
) -> CutoutResult:
    """Async wrapper running CPU background removal off the event loop."""
    return await asyncio.to_thread(remove_background_sync, raw_bytes, max_dim=max_dim)
