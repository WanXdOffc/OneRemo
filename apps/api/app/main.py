from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.services.storage import LocalStorageProvider

app = FastAPI(
    title="OneRemo API",
    version="0.1.0",
    description="Backend API & AI Orchestration for OneRemo Motion Studio",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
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


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "env": settings.app_env,
        "storage_driver": settings.storage_driver,
        "payment_driver": settings.payment_driver,
    }
