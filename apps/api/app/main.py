import traceback
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.types import Receive, Scope, Send

from app.core.config import settings
from app.routers import (
    admin_catalog,
    admin_forge,
    admin_maintenance,
    admin_moderation,
    admin_users,
    ai,
    assets,
    auth,
    billing,
    projects,
    recipes,
    renders,
    store,
)
from app.core.database import AsyncSessionLocal
from app.services.catalog_registry import sync_forged_modules_from_db
from app.services.storage import LocalStorageProvider
from app.workers.ai_worker import recover_stale_ai_jobs


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        recovered = await recover_stale_ai_jobs()
        if recovered > 0:
            print(
                f"[startup] Recovered {recovered} stale AI job(s) and refunded quota.",
                flush=True,
            )
    except Exception as exc:
        print(f"[startup] Non-fatal stale AI job check skipped: {exc}", flush=True)
    try:
        async with AsyncSessionLocal() as db:
            synced = await sync_forged_modules_from_db(db)
            if synced > 0:
                print(
                    f"[startup] Synced {synced} Admin Forged custom module(s) into AI catalog registry.",
                    flush=True,
                )
    except Exception as exc:
        print(f"[startup] Non-fatal custom_modules sync skipped: {exc}", flush=True)
    yield


class CORSStaticFiles(StaticFiles):
    """StaticFiles wrapper guaranteeing CORS, Range (206), HEAD, OPTIONS, and audio/mpeg MIME for Remotion."""

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await super().__call__(scope, receive, send)
            return

        if scope.get("method", "").upper() == "OPTIONS":
            await send(
                {
                    "type": "http.response.start",
                    "status": 204,
                    "headers": [
                        (b"access-control-allow-origin", b"*"),
                        (b"access-control-allow-methods", b"GET, HEAD, OPTIONS"),
                        (b"access-control-allow-headers", b"Range, Content-Type, Accept, Origin"),
                        (b"access-control-expose-headers", b"Content-Length, Content-Range, Accept-Ranges"),
                        (b"cross-origin-resource-policy", b"cross-origin"),
                        (b"access-control-max-age", b"86400"),
                    ],
                }
            )
            await send({"type": "http.response.body", "body": b""})
            return

        req_path = str(scope.get("path", "")).lower()

        async def send_with_cors(message: dict) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                existing = {k.lower() for k, _ in headers}
                cors_pairs = [
                    (b"access-control-allow-origin", b"*"),
                    (b"access-control-allow-methods", b"GET, HEAD, OPTIONS"),
                    (b"access-control-allow-headers", b"Range, Content-Type, Accept, Origin"),
                    (b"access-control-expose-headers", b"Content-Length, Content-Range, Accept-Ranges"),
                    (b"cross-origin-resource-policy", b"cross-origin"),
                    (b"accept-ranges", b"bytes"),
                ]
                for hk, hv in cors_pairs:
                    if hk not in existing:
                        headers.append((hk, hv))
                if req_path.endswith(".mp3"):
                    headers = [
                        (b"content-type", b"audio/mpeg") if k.lower() == b"content-type" else (k, v)
                        for k, v in headers
                    ]
                message = {**message, "headers": headers}
            await send(message)

        await super().__call__(scope, receive, send_with_cors)


app = FastAPI(
    title="OneRemo API",
    version="0.2.0",
    lifespan=lifespan,
    description=(
        "Backend API & AI Orchestration for OneRemo Motion Studio. "
        "Supports Supabase Google Auth, Dev Quick Login (`POST /api/auth/dev-login` in development), "
        "Template Store & Library, Local-First Asset Upload, and Studio Projects."
    ),
)

ALLOWED_CORS_ORIGINS = [
    settings.frontend_url,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def _cors_safe_unhandled_exception_handler(
    request: Request, exc: Exception
) -> JSONResponse:
    """Guarantee CORS headers and actionable JSON detail even on unexpected HTTP 500 errors."""
    print(
        f"[API UNHANDLED 500] {request.method} {request.url.path}: {type(exc).__name__}: {exc}",
        flush=True,
    )
    traceback.print_exc()
    origin = request.headers.get("origin", "")
    headers: dict[str, str] = {"Vary": "Origin"}
    if origin in ALLOWED_CORS_ORIGINS or (
        settings.app_env == "development" and origin.startswith("http://localhost:")
    ):
        headers["Access-Control-Allow-Origin"] = origin
        headers["Access-Control-Allow-Credentials"] = "true"
    return JSONResponse(
        status_code=500,
        content={
            "detail": f"Internal server error ({type(exc).__name__}): {str(exc)[:400]}",
        },
        headers=headers,
    )

if settings.storage_driver == "local":
    local_storage = LocalStorageProvider(
        base_dir=settings.resolved_local_storage_path,
        public_base_url=settings.public_storage_base_url,
    )
    app.mount(
        "/storage",
        CORSStaticFiles(directory=str(local_storage.base_dir)),
        name="storage",
    )

app.include_router(auth.router)
app.include_router(store.router)
app.include_router(assets.router)
app.include_router(assets.rembg_router)
app.include_router(projects.router)
app.include_router(renders.router)
app.include_router(renders.internal_router)
app.include_router(billing.router)
app.include_router(admin_catalog.public_pricing_router)
app.include_router(ai.router)
app.include_router(recipes.router)
app.include_router(admin_users.router)
app.include_router(admin_catalog.router)
app.include_router(admin_moderation.router)
app.include_router(admin_maintenance.router)
app.include_router(admin_forge.router)
app.include_router(admin_forge.runtime_router)


@app.get("/health", tags=["System"])
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "env": settings.app_env,
        "storage_driver": settings.storage_driver,
        "payment_driver": settings.payment_driver,
    }
