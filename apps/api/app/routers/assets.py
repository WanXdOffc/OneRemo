from __future__ import annotations

import struct
import uuid
from pathlib import Path
from urllib.parse import urlparse
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import REPO_ROOT, settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import AssetFileType, AssetRole, User, UserAsset
from app.schemas.api import RembgResponse, UserAssetResponse
from app.services.bg_removal import remove_background_to_png
from app.services.storage import get_storage_provider

router = APIRouter(prefix="/api/assets", tags=["Assets"])
rembg_router = APIRouter(prefix="/api/rembg", tags=["RemBG / Cutout"])

MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"}
VIDEO_EXTS = {".mp4", ".mov", ".webm", ".mkv"}
AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".aac", ".ogg"}


def detect_file_type(content_type: str | None, filename: str) -> AssetFileType:
    ct = (content_type or "").lower()
    ext = Path(filename).suffix.lower()

    if ct.startswith("image/") or ext in IMAGE_EXTS:
        return AssetFileType.IMAGE
    if ct.startswith("video/") or ext in VIDEO_EXTS:
        return AssetFileType.VIDEO
    if ct.startswith("audio/") or ext in AUDIO_EXTS:
        return AssetFileType.AUDIO

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=(
            f"Tipe file tidak didukung ({content_type or ext or 'unknown'}). "
            "Hanya mendukung gambar (JPG/PNG/WEBP/SVG), video (MP4/MOV/WEBM), dan audio (MP3/WAV/M4A)."
        ),
    )


def parse_image_dimensions(data: bytes) -> tuple[int | None, int | None]:
    """Lightweight pure-Python PNG/JPEG/GIF dimension reader (no Pillow required)."""
    # PNG header: 8-byte signature + IHDR chunk (width, height at bytes 16..24)
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = struct.unpack(">II", data[16:24])
        return int(w), int(h)

    # GIF header: GIF87a / GIF89a (little-endian width, height at bytes 6..10)
    if len(data) >= 10 and data[:6] in (b"GIF87a", b"GIF89a"):
        w, h = struct.unpack("<HH", data[6:10])
        return int(w), int(h)

    # JPEG SOF marker scan
    if len(data) >= 4 and data[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            i += 2
            if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
                continue
            if i + 2 > len(data):
                break
            seg_len = struct.unpack(">H", data[i : i + 2])[0]
            if marker in (0xC0, 0xC1, 0xC2) and i + 7 <= len(data):
                h, w = struct.unpack(">HH", data[i + 3 : i + 7])
                return int(w), int(h)
            i += seg_len

    return None, None


@router.post(
    "/upload",
    response_model=UserAssetResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_user_asset(
    file: UploadFile = File(...),
    role: AssetRole = Form(...),
    auto_cutout: bool = Form(default=False),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserAssetResponse:
    original_name = (file.filename or "asset.bin")[:255]
    file_type = detect_file_type(file.content_type, original_name)

    data = await file.read()
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File upload kosong.",
        )
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Ukuran file maksimal 50 MB.",
        )

    ext = Path(original_name).suffix.lower() or ".bin"
    asset_uuid = uuid.uuid4()
    storage_key = f"uploads/{current_user.id}/{asset_uuid}{ext}"

    storage = get_storage_provider()
    stored = await storage.save_bytes(
        storage_key=storage_key,
        data=data,
        content_type=file.content_type,
    )

    cutout_url: str | None = None
    if auto_cutout and file_type == AssetFileType.IMAGE and ext != ".svg":
        cutout_res = await remove_background_to_png(data)
        cutout_key = f"uploads/cutouts/{uuid.uuid4()}.png"
        stored_cutout = await storage.save_bytes(
            storage_key=cutout_key,
            data=cutout_res.png_bytes,
            content_type="image/png",
        )
        cutout_url = stored_cutout.public_url

    width, height = (
        parse_image_dimensions(data) if file_type == AssetFileType.IMAGE else (None, None)
    )

    asset = UserAsset(
        id=asset_uuid,
        user_id=current_user.id,
        file_type=file_type,
        role=role,
        original_name=original_name,
        storage_key=stored.storage_key,
        public_url=stored.public_url,
        cutout_url=cutout_url,
        width=width,
        height=height,
    )
    db.add(asset)
    await db.commit()
    await db.refresh(asset)

    return UserAssetResponse.model_validate(asset)


@router.post(
    "/{asset_id}/remove-bg",
    response_model=UserAssetResponse,
)
async def remove_asset_background(
    asset_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserAssetResponse:
    """Generate a transparent PNG cutout for an existing image asset and save `cutout_url`."""
    res = await db.execute(
        select(UserAsset).where(
            UserAsset.id == asset_id,
            UserAsset.user_id == current_user.id,
        )
    )
    asset = res.scalar_one_or_none()
    if asset is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aset tidak ditemukan.",
        )
    if asset.file_type != AssetFileType.IMAGE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Penghapusan latar belakang hanya mendukung aset gambar.",
        )

    # Read original image bytes from local storage
    local_path = settings.resolved_local_storage_path / asset.storage_key
    if not local_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File gambar asli tidak ditemukan di storage.",
        )

    raw_bytes = local_path.read_bytes()
    cutout_res = await remove_background_to_png(raw_bytes)

    storage = get_storage_provider()
    cutout_key = f"uploads/cutouts/{uuid.uuid4()}.png"
    stored_cutout = await storage.save_bytes(
        storage_key=cutout_key,
        data=cutout_res.png_bytes,
        content_type="image/png",
    )

    asset.cutout_url = stored_cutout.public_url
    await db.commit()
    await db.refresh(asset)
    return UserAssetResponse.model_validate(asset)


@router.get("", response_model=list[UserAssetResponse])
async def list_my_assets(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UserAssetResponse]:
    res = await db.execute(
        select(UserAsset)
        .where(UserAsset.user_id == current_user.id)
        .order_by(UserAsset.created_at.desc())
    )
    return [UserAssetResponse.model_validate(a) for a in res.scalars().all()]


def _resolve_local_image_bytes_from_url(image_url: str) -> bytes:
    """Safely load bytes for a local `/storage/...` or `/defaults/...` image URL without SSRF/path traversal."""
    cleaned = image_url.strip()
    parsed = urlparse(cleaned)
    rel_path = parsed.path if parsed.scheme in ("http", "https") else cleaned
    rel_path = rel_path.lstrip("/")

    if rel_path.startswith("storage/"):
        sub = rel_path[len("storage/") :]
        base = settings.resolved_local_storage_path.resolve()
        candidate = (base / sub).resolve()
        if base in candidate.parents and candidate.is_file():
            return candidate.read_bytes()

    if rel_path.startswith("defaults/"):
        base = (REPO_ROOT / "packages" / "remotion" / "public").resolve()
        candidate = (base / rel_path).resolve()
        if base in candidate.parents and candidate.is_file():
            return candidate.read_bytes()

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Sumber gambar tidak ditemukan di local storage atau aset default.",
    )


@rembg_router.post(
    "",
    response_model=RembgResponse,
    summary="Remove Image Background (Transparent Sticker Cutout)",
    description=(
        "Menghapus latar belakang gambar menjadi PNG transparan (menggunakan `rembg` / `u2netp` dengan fallback RGBA aman) "
        "dan menyimpannya ke `local_storage/uploads/cutouts/<uuid>.png`. "
        "Kirim salah satu dari: `file` (upload langsung), `asset_id` (UUID aset milik user), atau `image_url` (URL `/storage/...` atau `/defaults/...`)."
    ),
)
async def rembg_cutout(
    file: UploadFile | None = File(default=None),
    asset_id: UUID | None = Form(default=None),
    image_url: str | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RembgResponse:
    raw_bytes: bytes | None = None
    matched_asset: UserAsset | None = None

    if file is not None:
        raw_bytes = await file.read()
        if not raw_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File gambar kosong.",
            )
        if len(raw_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Ukuran file maksimal 50 MB.",
            )
    elif asset_id is not None:
        res = await db.execute(
            select(UserAsset).where(
                UserAsset.id == asset_id,
                UserAsset.user_id == current_user.id,
            )
        )
        matched_asset = res.scalar_one_or_none()
        if matched_asset is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Aset tidak ditemukan.",
            )
        if matched_asset.file_type != AssetFileType.IMAGE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="RemBG hanya mendukung aset gambar.",
            )
        local_path = settings.resolved_local_storage_path / matched_asset.storage_key
        if not local_path.is_file():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="File gambar asli tidak ditemukan di storage.",
            )
        raw_bytes = local_path.read_bytes()
    elif image_url and image_url.strip():
        # Check if URL matches an existing owned UserAsset so we also persist cutout_url on it
        res = await db.execute(
            select(UserAsset).where(
                UserAsset.user_id == current_user.id,
                UserAsset.public_url == image_url.strip(),
            )
        )
        matched_asset = res.scalar_one_or_none()
        if matched_asset is not None:
            local_path = settings.resolved_local_storage_path / matched_asset.storage_key
            if local_path.is_file():
                raw_bytes = local_path.read_bytes()
        if raw_bytes is None:
            raw_bytes = _resolve_local_image_bytes_from_url(image_url)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Harap kirim salah satu parameter: `file`, `asset_id`, atau `image_url`.",
        )

    cutout_res = await remove_background_to_png(raw_bytes)
    storage = get_storage_provider()
    cutout_key = f"uploads/cutouts/{uuid.uuid4()}.png"
    stored_cutout = await storage.save_bytes(
        storage_key=cutout_key,
        data=cutout_res.png_bytes,
        content_type="image/png",
    )

    if matched_asset is not None:
        matched_asset.cutout_url = stored_cutout.public_url
        await db.commit()
        await db.refresh(matched_asset)

    return RembgResponse(
        cutout_url=stored_cutout.public_url,
        storage_key=stored_cutout.storage_key,
        engine=cutout_res.engine,
        width=cutout_res.width,
        height=cutout_res.height,
        asset_id=matched_asset.id if matched_asset is not None else None,
    )
