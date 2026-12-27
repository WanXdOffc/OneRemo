from collections.abc import AsyncGenerator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings


class Base(DeclarativeBase):
    """Shared SQLAlchemy ORM declarative base for Alembic & models."""


def normalize_async_database_url(raw_url: str) -> tuple[str, dict[str, object]]:
    """Convert standard Neon/Supabase URLs into asyncpg-compatible URL + connect_args."""
    url = raw_url.strip()
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://") :]

    parsed = urlsplit(url)
    query_pairs = dict(parse_qsl(parsed.query, keep_blank_values=True))
    connect_args: dict[str, object] = {}

    sslmode = query_pairs.pop("sslmode", None)
    ssl_param = query_pairs.pop("ssl", None)
    # asyncpg rejects channel_binding in URL query params (common in Neon URLs)
    query_pairs.pop("channel_binding", None)

    if sslmode in {"require", "verify-ca", "verify-full"} or ssl_param in {
        "require",
        "true",
        "1",
    }:
        connect_args["ssl"] = True

    clean_url = urlunsplit(
        (
            parsed.scheme,
            parsed.netloc,
            parsed.path,
            urlencode(query_pairs),
            parsed.fragment,
        )
    )
    return clean_url, connect_args


def build_async_engine() -> AsyncEngine:
    db_url, connect_args = normalize_async_database_url(settings.database_url)
    return create_async_engine(
        db_url,
        echo=settings.app_debug,
        pool_pre_ping=True,
        connect_args=connect_args,
    )


engine = build_async_engine()
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session
