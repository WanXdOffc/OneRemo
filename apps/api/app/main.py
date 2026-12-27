from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.routers import ai, assets, auth, billing, projects, renders, store
from app.services.storage import LocalStorageProvider

app = FastAPI(
    title="OneRemo API",
    version="0.2.0",
    description=(
        "Backend API & AI Orchestration for OneRemo Motion Studio. "
        "Supports Supabase Google Auth, Dev Quick Login (`POST /api/auth/dev-login` in development), "
        "Template Store & Library, Local-First Asset Upload, and Studio Projects."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if settings.storage_driver == "local":
    local_storage = LocalStorageProvider(
        base_dir=settings.resolved_local_storage_path,
        public_base_url=settings.public_storage_base_url,
    )
    app.mount(
        "/storage",
        StaticFiles(directory=str(local_storage.base_dir)),
        name="storage",
    )

app.include_router(auth.router)
app.include_router(store.router)
app.include_router(assets.router)
app.include_router(projects.router)
app.include_router(renders.router)
app.include_router(renders.internal_router)
app.include_router(billing.router)
app.include_router(ai.router)


@app.get("/health", tags=["System"])
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "env": settings.app_env,
        "storage_driver": settings.storage_driver,
        "payment_driver": settings.payment_driver,
    }
