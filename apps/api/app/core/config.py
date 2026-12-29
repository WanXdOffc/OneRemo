from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

# Repo root is two levels up from apps/api/app/core/config.py -> apps/api -> root
REPO_ROOT = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(REPO_ROOT / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_debug: bool = True
    frontend_url: str = "http://localhost:3000"
    api_url: str = "http://localhost:8000"
    render_still_url: str = "http://127.0.0.1:8010"

    # Cloud PostgreSQL (Neon / Supabase) & Redis (Upstash)
    database_url: str = (
        "postgresql+asyncpg://USER:PASSWORD@YOUR-NEON-OR-SUPABASE-HOST/DBNAME?ssl=require"
    )
    redis_url: str = "rediss://default:PASSWORD@YOUR-UPSTASH-HOST.upstash.io:6379"

    # Storage Provider
    storage_driver: Literal["local", "r2"] = "local"
    local_storage_dir: str = "./local_storage"
    public_storage_base_url: str = "http://localhost:8000/storage"

    # Payment Provider
    payment_driver: Literal["mock", "midtrans", "xendit"] = "mock"

    # Auth & Security (Supabase Google OAuth + Shared JWT)
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_jwt_secret: str = ""
    google_client_id: str = ""
    google_client_secret: str = ""
    internal_api_secret: str = "dev-internal-secret"
    admin_emails: str = ""

    # AI Studio (4-tier Gemini model chain: primary -> fallback 1 -> fallback 2 -> fallback 3)
    ai_execution_mode: Literal["auto", "arq", "inline"] = "auto"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-4-hydrogen"
    gemini_fallback_model: str = "gemini-4-carbon"
    gemini_fallback_model_2: str = "gemini-2.5-flash"
    gemini_fallback_model_3: str = "gemini-3.8-flash"
    gemini_embedding_model: str = "gemini-embedding-001"

    # Quotas & Retention
    single_template_bonus_renders: int = 5
    premium_monthly_ai_quota: int = 30
    premium_monthly_render_quota: int = 50
    render_retention_hours: int = 48

    @property
    def admin_email_set(self) -> set[str]:
        """Normalized lowercase set of owner/admin emails from ADMIN_EMAILS env var."""
        if not self.admin_emails:
            return set()
        return {
            item.strip().lower()
            for item in self.admin_emails.split(",")
            if item.strip()
        }

    @property
    def gemini_model_chain(self) -> list[str]:
        """Ordered deduplicated list of up to 4 Gemini models (primary -> fallback 1..3)."""
        raw_items = [
            self.gemini_model,
            self.gemini_fallback_model,
            self.gemini_fallback_model_2,
            self.gemini_fallback_model_3,
        ]
        chain: list[str] = []
        for entry in raw_items:
            if not entry:
                continue
            for part in entry.split(","):
                name = part.strip()
                if name and name not in chain:
                    chain.append(name)
        return chain or ["gemini-4-hydrogen", "gemini-4-carbon", "gemini-2.5-flash", "gemini-3.8-flash"]

    @property
    def resolved_local_storage_path(self) -> Path:
        raw = Path(self.local_storage_dir)
        if raw.is_absolute():
            return raw
        return (REPO_ROOT / raw).resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
