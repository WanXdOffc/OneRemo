from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from httpx import ASGITransport, AsyncClient
from pgvector.sqlalchemy import Vector
from sqlalchemy import create_engine, select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.security import create_access_token
from app.main import app
from app.models import (
    AIMotionRecipe,
    CustomModule,
    CustomModuleStatus,
    PlanType,
    RecipeStatus,
    Template,
    TemplateStatus,
    User,
    UserRole,
)
from app.services import catalog_registry
from app.services.forge_service import _run_local_node_forge_compile


@compiles(JSONB, "sqlite")
def _compile_jsonb_sqlite(_type, _compiler, **_kw):
    return "JSON"


@compiles(PG_UUID, "sqlite")
def _compile_uuid_sqlite(_type, _compiler, **_kw):
    return "CHAR(36)"


@compiles(Vector, "sqlite")
def _compile_vector_sqlite(_type, _compiler, **_kw):
    return "TEXT"


class _AsyncSessionShim:
    def __init__(self, sync_session: Session) -> None:
        self._s = sync_session

    def add(self, instance: Any) -> None:
        self._s.add(instance)

    async def execute(self, statement: Any, *args: Any, **kwargs: Any) -> Any:
        return self._s.execute(statement, *args, **kwargs)

    async def flush(self) -> None:
        self._s.flush()

    async def commit(self) -> None:
        self._s.commit()

    async def rollback(self) -> None:
        self._s.rollback()

    async def refresh(self, instance: Any) -> None:
        self._s.refresh(instance)

    async def delete(self, instance: Any) -> None:
        self._s.delete(instance)

    async def close(self) -> None:
        self._s.close()


def _make_test_db():
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, expire_on_commit=False, future=True)
    sync_sess = SessionLocal()
    return engine, sync_sess, _AsyncSessionShim(sync_sess)


def _auth_headers(user: User) -> dict[str, str]:
    tok = create_access_token(
        user_id=user.id,
        email=user.email,
        role=user.role.value,
        plan=user.plan.value,
    )
    return {"Authorization": f"Bearer {tok}"}


def _seed_users(sync_sess: Session) -> tuple[User, User, User]:
    now = datetime.now(timezone.utc)
    free_u = User(
        id=uuid.uuid4(),
        email="free-forge@test.local",
        name="Free User",
        role=UserRole.FREE,
        plan=PlanType.FREE,
    )
    prem_u = User(
        id=uuid.uuid4(),
        email="prem-forge@test.local",
        name="Premium User",
        role=UserRole.PREMIUM,
        plan=PlanType.PREMIUM,
        plan_expires_at=now + timedelta(days=30),
        premium_expires_at=now + timedelta(days=30),
    )
    admin_u = User(
        id=uuid.uuid4(),
        email="admin-forge@test.local",
        name="Admin Forge",
        role=UserRole.ADMIN,
        plan=PlanType.PREMIUM,
    )
    sync_sess.add_all([free_u, prem_u, admin_u])
    sync_sess.commit()
    return free_u, prem_u, admin_u


def test_forge_ast_security_scanner_blocks_dangerous_code() -> None:
    """Verify AST Security Scanner strictly blocks fs, fetch, eval, Function, process.env, localStorage, document.cookie, and dynamic import."""
    malicious_samples = [
        'import fs from "fs"; export default function X() { return fs.readFileSync("/etc/passwd"); }',
        'import React from "react"; export default function X() { fetch("https://evil.test"); return <div />; }',
        'import React from "react"; export default function X() { eval("1+1"); return <div />; }',
        'import React from "react"; export default function X() { const fn = new Function("return 1"); return <div>{fn()}</div>; }',
        'import React from "react"; export default function X() { return <div>{process.env.SECRET}</div>; }',
        'import React from "react"; export default function X() { return <div>{window.localStorage.getItem("k")}</div>; }',
        'import React from "react"; export default function X() { return <div>{document.cookie}</div>; }',
        'import React from "react"; export default function X() { void import("child_process"); return <div />; }',
        'import axios from "axios"; export default function X() { return <div />; }',
    ]

    for sample in malicious_samples:
        res = _run_local_node_forge_compile(sample)
        assert res["ok"] is False, f"Expected security block for: {sample}"
        assert res["compiledJs"] == ""
        assert any("SECURITY:" in e for e in res["errors"]), res["errors"]


def test_forge_e2e_rbac_generate_iterate_edit_promote_and_runtime_bundle(monkeypatch) -> None:
    """Full end-to-end Admin AI Code Forge lifecycle test."""
    # Force deterministic offline generator so pytest never makes external Gemini API calls
    monkeypatch.setattr(settings, "gemini_api_key", "")
    catalog_registry.DYNAMIC_FORGED_MODULES.clear()

    engine, sync_sess, async_shim = _make_test_db()
    free_u, prem_u, admin_u = _seed_users(sync_sess)

    async def _override_get_db():
        yield async_shim

    app.dependency_overrides[get_db] = _override_get_db

    async def _run():
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. RBAC: FREE and PREMIUM cannot access /api/admin/forge/*
            for non_admin in (free_u, prem_u):
                r = await client.get(
                    "/api/admin/forge/modules",
                    headers=_auth_headers(non_admin),
                )
                assert r.status_code == 403

            # 2. Admin direct compile check blocks `fetch` & `fs`
            r_bad = await client.post(
                "/api/admin/forge/compile",
                headers=_auth_headers(admin_u),
                json={
                    "source_tsx": 'import fs from "fs"; export default function Bad() { fetch("http://x"); return null; }'
                },
            )
            assert r_bad.status_code == 200
            bad_body = r_bad.json()
            assert bad_body["ok"] is False
            assert any("SECURITY:" in e for e in bad_body["errors"]), f"Got: {bad_body}"

            async def _poll_until_done(job_id: str) -> dict[str, Any]:
                for _ in range(80):
                    r_job = await client.get(
                        f"/api/admin/forge/jobs/{job_id}",
                        headers=_auth_headers(admin_u),
                    )
                    assert r_job.status_code == 200, r_job.text
                    data = r_job.json()
                    if data["status"] in ("DONE", "FAILED"):
                        return data
                    await asyncio.sleep(0.05)
                raise AssertionError(f"Forge job {job_id} timed out during polling")

            # 3. Admin generates a forged module via Async Job + Polling (Prompt-only mode)
            r_gen = await client.post(
                "/api/admin/forge/generate",
                headers={
                    **_auth_headers(admin_u),
                    "Origin": "http://localhost:3000",
                },
                json={
                    "prompt": "Retro curtain reveal with 3D world camera and neon yellow headline",
                    "module_kind": "SCENE_MODULE",
                    "aspect_ratio": "9:16",
                    "render_previews": False,
                },
            )
            assert r_gen.status_code == 202, r_gen.text
            assert r_gen.headers.get("access-control-allow-origin") == "http://localhost:3000"
            queued = r_gen.json()
            assert queued["status"] in ("QUEUED", "RUNNING")
            assert queued["job_id"]

            done_job = await _poll_until_done(queued["job_id"])
            assert done_job["status"] == "DONE", done_job
            assert len(done_job["progress_log"]) >= 2
            mod = done_job["module"]
            assert mod is not None
            assert mod["status"] == CustomModuleStatus.DRAFT.value
            assert mod["version"] == 1
            assert len(mod["compiled_js"]) > 80
            assert "WorldCamera" in mod["source_tsx"]
            mod_id = mod["id"]
            mod_slug = mod["slug"]

            # 3b. Async Job + Polling with TikTok reference URL (gracefully handles scrape + finishes DONE)
            r_tiktok = await client.post(
                "/api/admin/forge/generate",
                headers=_auth_headers(admin_u),
                json={
                    "prompt": "Kinetic neon beat lyrics synced to reference",
                    "module_kind": "SCENE_MODULE",
                    "aspect_ratio": "1:1",
                    "video_url": "https://www.tiktok.com/@demo/video/1234567890",
                    "render_previews": False,
                },
            )
            assert r_tiktok.status_code == 202, r_tiktok.text
            done_tiktok = await _poll_until_done(r_tiktok.json()["job_id"])
            assert done_tiktok["status"] == "DONE", done_tiktok
            assert any("SCRAPING" in line for line in done_tiktok["progress_log"])

            # 4. Admin iterates on existing module via Async Job + Polling -> version increments to 2
            r_iter = await client.post(
                "/api/admin/forge/iterate",
                headers=_auth_headers(admin_u),
                json={
                    "existing_module_id": mod_id,
                    "prompt": "Ganti aksen jadi merah neon dan percepat intro",
                    "module_kind": "SCENE_MODULE",
                    "aspect_ratio": "9:16",
                    "render_previews": False,
                },
            )
            assert r_iter.status_code == 202, r_iter.text
            done_iter = await _poll_until_done(r_iter.json()["job_id"])
            assert done_iter["status"] == "DONE", done_iter
            assert done_iter["module"]["version"] == 2

            # 5. Manual edit with forbidden code -> rejected 422
            r_bad_put = await client.put(
                f"/api/admin/forge/modules/{mod_id}",
                headers=_auth_headers(admin_u),
                json={"source_tsx": 'export default function X(){ return fetch("/steal"); }'},
            )
            assert r_bad_put.status_code == 422

            # 6. Manual valid edit -> compiles cleanly, version increments to 3
            r_good_put = await client.put(
                f"/api/admin/forge/modules/{mod_id}",
                headers=_auth_headers(admin_u),
                json={
                    "source_tsx": mod["source_tsx"].replace("60FPS", "60FPS_V3"),
                    "render_previews": False,
                },
            )
            assert r_good_put.status_code == 200, r_good_put.text
            assert r_good_put.json()["module"]["version"] == 3

            # 7. Promote to AI Premium Registry -> appears in catalog_registry, pgvector recipes, and runtime-bundle
            r_prom_ai = await client.post(
                f"/api/admin/forge/modules/{mod_id}/promote",
                headers=_auth_headers(admin_u),
                json={"mode": "TO_AI_REGISTRY"},
            )
            assert r_prom_ai.status_code == 200, r_prom_ai.text
            prom_ai_data = r_prom_ai.json()
            assert prom_ai_data["module"]["status"] == CustomModuleStatus.PUBLISHED_FOR_AI.value
            assert mod_slug in catalog_registry.DYNAMIC_FORGED_MODULES
            assert mod_slug in catalog_registry.build_director_catalog_prompt()

            # Runtime bundle endpoint exposes compiled JS publicly for Studio & render-worker
            r_bundle = await client.get("/api/custom-modules/runtime-bundle")
            assert r_bundle.status_code == 200
            bundle_data = r_bundle.json()
            assert mod_slug in bundle_data["modules"]
            assert bundle_data["versions"][mod_slug] == 3

            # Verify pgvector recipe created as VERIFIED
            recipes = sync_sess.execute(select(AIMotionRecipe)).scalars().all()
            assert len(recipes) >= 1
            assert any(r.status == RecipeStatus.VERIFIED for r in recipes)

            # 8. Promote to Store Catalog -> creates live Template with CUSTOM_FORGED_MODULE
            r_prom_store = await client.post(
                f"/api/admin/forge/modules/{mod_id}/promote",
                headers=_auth_headers(admin_u),
                json={
                    "mode": "TO_STORE_CATALOG",
                    "store_title": "Retro Curtain Reveal Pro",
                    "store_category": "SHOWCASE",
                    "price_idr": 49000,
                    "original_price_idr": 79000,
                    "is_featured": True,
                },
            )
            assert r_prom_store.status_code == 200, r_prom_store.text
            prom_store_data = r_prom_store.json()
            assert prom_store_data["module"]["status"] == CustomModuleStatus.PUBLISHED_STORE.value
            assert prom_store_data["template_id"] is not None

            tpl = sync_sess.execute(
                select(Template).where(Template.slug == prom_store_data["template_slug"])
            ).scalar_one()
            assert tpl.is_public_store is True
            assert tpl.status == TemplateStatus.PUBLISHED
            assert tpl.price_idr == 49000
            assert tpl.blueprint_json["scenes"][0]["module"] == "CUSTOM_FORGED_MODULE"
            assert tpl.blueprint_json["scenes"][0]["props"]["customModuleSlug"] == mod_slug

            # Clean DB record verification
            db_mod = sync_sess.execute(
                select(CustomModule).where(CustomModule.slug == mod_slug)
            ).scalar_one()
            assert db_mod.version == 3

    try:
        asyncio.run(_run())
    finally:
        app.dependency_overrides.clear()
        catalog_registry.DYNAMIC_FORGED_MODULES.clear()
        sync_sess.close()
        engine.dispose()
