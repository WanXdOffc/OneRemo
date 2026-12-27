from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path

from app.core.config import settings


@dataclass(frozen=True)
class StoredObject:
    storage_key: str
    public_url: str


class StorageProvider(ABC):
    """Abstract storage layer enabling Local-First -> Cloudflare R2 switch via .env."""

    @abstractmethod
    async def save_bytes(
        self,
        storage_key: str,
        data: bytes,
        content_type: str | None = None,
    ) -> StoredObject:
        raise NotImplementedError

    @abstractmethod
    async def delete(self, storage_key: str) -> None:
        raise NotImplementedError

    @abstractmethod
    def get_public_url(self, storage_key: str) -> str:
        raise NotImplementedError


class LocalStorageProvider(StorageProvider):
    """Local filesystem storage mounted at /storage in FastAPI."""

    DEFAULT_SUBDIRS = ("uploads", "renders", "temp_scrape", "defaults")

    def __init__(self, base_dir: Path, public_base_url: str) -> None:
        self.base_dir = base_dir.resolve()
        self.public_base_url = public_base_url.rstrip("/")
        self.ensure_directories()

    def ensure_directories(self) -> None:
        self.base_dir.mkdir(parents=True, exist_ok=True)
        for subdir in self.DEFAULT_SUBDIRS:
            (self.base_dir / subdir).mkdir(parents=True, exist_ok=True)

    def resolve_path(self, storage_key: str) -> Path:
        clean_key = storage_key.lstrip("/\\")
        target = (self.base_dir / clean_key).resolve()
        if self.base_dir not in target.parents and target != self.base_dir:
            raise ValueError(f"Invalid storage key outside base directory: {storage_key}")
        return target

    async def save_bytes(
        self,
        storage_key: str,
        data: bytes,
        content_type: str | None = None,
    ) -> StoredObject:
        target = self.resolve_path(storage_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        normalized_key = target.relative_to(self.base_dir).as_posix()
        return StoredObject(
            storage_key=normalized_key,
            public_url=self.get_public_url(normalized_key),
        )

    async def delete(self, storage_key: str) -> None:
        target = self.resolve_path(storage_key)
        if target.is_file():
            target.unlink()

    def get_public_url(self, storage_key: str) -> str:
        clean_key = storage_key.lstrip("/").replace("\\", "/")
        return f"{self.public_base_url}/{clean_key}"


def get_storage_provider() -> StorageProvider:
    if settings.storage_driver == "local":
        return LocalStorageProvider(
            base_dir=settings.resolved_local_storage_path,
            public_base_url=settings.public_storage_base_url,
        )
    raise NotImplementedError(
        f"STORAGE_DRIVER='{settings.storage_driver}' will be implemented in Wave 4."
    )
