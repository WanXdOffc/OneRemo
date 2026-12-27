from __future__ import annotations

import struct
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import AssetFileType, AssetRole, User, UserAsset
from app.schemas.api import UserAssetResponse
from app.services.storage import get_storage_provider

router = APIRouter(prefix="/api/assets", tags=["Assets"])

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
        width=width,
        height=height,
    )
    db.add(asset)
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
