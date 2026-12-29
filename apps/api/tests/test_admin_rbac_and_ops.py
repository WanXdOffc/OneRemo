from __future__ import annotations

import asyncio
import json
import os
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient
from pgvector.sqlalchemy import Vector
from sqlalchemy import JSON, create_engine, select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.deps import upsert_oauth_user
from app.core.security import create_access_token
from app.main import app
from app.models import (
    AdminAuditLog,
    AIJob,
    AIJobMode,
    AIJobStatus,
    AIMotionRecipe,
    AssetFileType,
    AssetRole,
    PlanType,
    Project,
    RecipeStatus,
    RecipeType,
    RenderJob,
    RenderJobStatus,
    SystemSetting,
    Template,
    TemplateCategory,
    TemplateSourceType,
    TemplateStatus,
    Transaction,
    TransactionItemType,
    TransactionStatus,
    User,
    UserAsset,
    UserRole,
    Voucher,
    VoucherDiscountType,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
GOLDEN_PATH = REPO_ROOT / "shared" / "examples" / "negoro-angin.golden.json"


# Allow SQLAlchemy PostgreSQL column types (JSONB, UUID, pgvector Vector) to run cleanly on in-memory SQLite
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
    """Thin async shim around a real in-memory SQLAlchemy Session for deterministic isolated FastAPI tests."""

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


def _make_test_db_session():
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


def _seed_three_role_users(sync_sess: Session) -> tuple[User, User, User]:
    now = datetime.now(timezone.utc)
    free_user = User(
        id=uuid.uuid4(),
        email="free@test.local",
        name="Free Creator",
        role=UserRole.FREE,
        plan=PlanType.FREE,
        ai_quota_left=1,
        render_quota_left=3,
    )
    prem_user = User(
        id=uuid.uuid4(),
        email="premium@test.local",
        name="Premium Creator",
        role=UserRole.PREMIUM,
        plan=PlanType.PREMIUM,
        plan_expires_at=now + timedelta(days=30),
        premium_expires_at=now + timedelta(days=30),
        ai_quota_left=50,
        render_quota_left=50,
    )
    admin_user = User(
        id=uuid.uuid4(),
        email="admin@test.local",
        name="Platform Owner",
        role=UserRole.ADMIN,
        plan=PlanType.PREMIUM,
        ai_quota_left=999,
        render_quota_left=999,
    )
    sync_sess.add_all([free_user, prem_user, admin_user])
    sync_sess.commit()
    return free_user, prem_user, admin_user


def test_alembic_0007_migration_chain_and_defaults() -> None:
    mig_path = (
        REPO_ROOT
        / "apps"
        / "api"
        / "alembic"
        / "versions"
        / "0007_admin_rbac_settings_vouchers_audit.py"
    )
    content = mig_path.read_text(encoding="utf-8")
    assert 'revision: str = "0007_admin_rbac_settings_audit"' in content
    assert 'down_revision: Union[str, Sequence[str], None] = "0006_ai_job_progress_detail"' in content
    for token in (
        "is_banned",
        "ban_reason",
        "banned_at",
        "premium_expires_at",
        "system_settings",
        "pricing_premium_monthly",
        "pricing_free_defaults",
        "retention_policy",
        "vouchers",
        "admin_audit_logs",
        "amount_paid",
        "voucher_code",
        "plan_snapshot_json",
    ):
        assert token in content


def test_rbac_3_roles_realtime_ban_and_admin_emails_promotion(monkeypatch) -> None:
    engine, sync_sess, async_db = _make_test_db_session()
    free_user, prem_user, admin_user = _seed_three_role_users(sync_sess)

    async def _override_get_db():
        yield async_db

    app.dependency_overrides[get_db] = _override_get_db
    monkeypatch.setattr(settings, "admin_emails", "owner@oneremo.id, cofounder@oneremo.id")

    async def _run() -> None:
        # 1. ADMIN_EMAILS auto-promotion on first Supabase Google login
        promoted = await upsert_oauth_user(
            async_db,
            email="Owner@OneRemo.id",
            name="Owner Boss",
            google_id="google-sub-owner-1",
        )
        assert promoted.role == UserRole.ADMIN
        assert promoted.plan == PlanType.PREMIUM

        normal = await upsert_oauth_user(
            async_db,
            email="regular@user.id",
            name="Regular User",
            google_id="google-sub-reg-1",
        )
        assert normal.role == UserRole.FREE
        assert normal.ai_quota_left == 1
        assert normal.render_quota_left == 3

        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 2. FREE & PREMIUM strictly rejected (403) on /api/admin/*
            for non_admin in (free_user, prem_user):
                r1 = await client.get("/api/admin/overview", headers=_auth_headers(non_admin))
                assert r1.status_code == 403
                r2 = await client.get("/api/admin/users", headers=_auth_headers(non_admin))
                assert r2.status_code == 403
                r3 = await client.patch(
                    "/api/admin/settings",
                    json={"key": "pricing_premium_monthly", "value_json": {"price_idr": 1}},
                    headers=_auth_headers(non_admin),
                )
                assert r3.status_code == 403

            # 3. FREE rejected (403) on PREMIUM/ADMIN endpoints; PREMIUM & ADMIN allowed (200)
            assert (await client.get("/api/auth/premium-check", headers=_auth_headers(free_user))).status_code == 403
            assert (await client.get("/api/auth/premium-check", headers=_auth_headers(prem_user))).status_code == 200
            assert (await client.get("/api/auth/premium-check", headers=_auth_headers(admin_user))).status_code == 200

            # 4. ADMIN allowed on /api/admin/overview & /api/admin/users
            ov = await client.get("/api/admin/overview", headers=_auth_headers(admin_user))
            assert ov.status_code == 200
            ov_data = ov.json()
            assert ov_data["users_by_role"]["ADMIN"] == 2
            assert ov_data["users_by_role"]["PREMIUM"] == 1
            assert ov_data["users_by_role"]["FREE"] == 2

            # 5. Admin promotes FREE -> PREMIUM via PATCH /api/admin/users/{id}
            patch_res = await client.patch(
                f"/api/admin/users/{free_user.id}",
                json={"role": "PREMIUM", "ai_quota_left": 75, "render_quota_left": 80},
                headers=_auth_headers(admin_user),
            )
            assert patch_res.status_code == 200
            assert patch_res.json()["role"] == "PREMIUM"
            assert patch_res.json()["ai_quota_left"] == 75

            # 6. Admin bans user -> immediate real-time 403 ACCOUNT_BANNED on next request
            ban_res = await client.post(
                f"/api/admin/users/{prem_user.id}/ban",
                json={"reason": "Spam & pelanggaran hak cipta"},
                headers=_auth_headers(admin_user),
            )
            assert ban_res.status_code == 200
            assert ban_res.json()["is_banned"] is True

            me_banned = await client.get("/api/auth/me", headers=_auth_headers(prem_user))
            assert me_banned.status_code == 403
            assert me_banned.json()["detail"] == {
                "code": "ACCOUNT_BANNED",
                "reason": "Spam & pelanggaran hak cipta",
            }

            # 7. Admin unbans user -> immediately regains 200 access
            unban_res = await client.post(
                f"/api/admin/users/{prem_user.id}/unban",
                headers=_auth_headers(admin_user),
            )
            assert unban_res.status_code == 200
            assert unban_res.json()["is_banned"] is False

            me_ok = await client.get("/api/auth/me", headers=_auth_headers(prem_user))
            assert me_ok.status_code == 200

            # 8. Verify audit logs captured USER_UPDATE, USER_BAN, USER_UNBAN
            logs_res = await client.get("/api/admin/audit-logs", headers=_auth_headers(admin_user))
            assert logs_res.status_code == 200
            actions = {item["action"] for item in logs_res.json()["items"]}
            assert {"USER_UPDATE", "USER_BAN", "USER_UNBAN"}.issubset(actions)

    try:
        asyncio.run(_run())
    finally:
        app.dependency_overrides.clear()
        sync_sess.close()
        engine.dispose()


def test_dynamic_pricing_vouchers_checkout_snapshot_and_catalog_crud() -> None:
    engine, sync_sess, async_db = _make_test_db_session()
    free_user, _prem_user, admin_user = _seed_three_role_users(sync_sess)

    async def _override_get_db():
        yield async_db

    app.dependency_overrides[get_db] = _override_get_db
    golden_bp = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))

    async def _run() -> None:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Public GET /api/pricing returns live default 149000
            p0 = await client.get("/api/pricing")
            assert p0.status_code == 200
            assert p0.json()["premium_monthly"]["price_idr"] == 149000

            # 2. Admin updates dynamic pricing -> GET /api/pricing reflects change immediately
            up = await client.patch(
                "/api/admin/settings",
                json={
                    "key": "pricing_premium_monthly",
                    "value_json": {
                        "price_idr": 179000,
                        "original_price_idr": 249000,
                        "ai_quota": 80,
                        "render_quota": 100,
                        "max_duration_sec": 90,
                        "is_active": True,
                    },
                },
                headers=_auth_headers(admin_user),
            )
            assert up.status_code == 200

            p1 = await client.get("/api/pricing")
            assert p1.status_code == 200
            assert p1.json()["premium_monthly"]["price_idr"] == 179000
            assert p1.json()["premium_monthly"]["ai_quota"] == 80

            # 3. Admin creates 20% promo voucher HEMAT20
            v_res = await client.post(
                "/api/admin/vouchers",
                json={
                    "code": "hemat20",
                    "discount_type": "PERCENT",
                    "discount_value": 20,
                    "max_uses": 5,
                    "is_active": True,
                },
                headers=_auth_headers(admin_user),
            )
            assert v_res.status_code == 201
            assert v_res.json()["code"] == "HEMAT20"

            # 4. Free user checks out Premium with voucher HEMAT20 -> 179000 * 0.8 = 143200 + snapshot saved
            co = await client.post(
                "/api/checkout/premium",
                json={"voucher_code": "hemat20"},
                headers=_auth_headers(free_user),
            )
            assert co.status_code == 201
            tx_data = co.json()["transaction"]
            assert tx_data["amount_idr"] == 143200
            assert tx_data["amount_paid"] == 143200
            assert tx_data["voucher_code"] == "HEMAT20"
            assert tx_data["plan_snapshot_json"]["ai_quota"] == 80
            assert tx_data["plan_snapshot_json"]["base_price_idr"] == 179000

            # 5. Admin later hikes price to 299000 -> old transaction snapshot stays intact on mock-pay!
            await client.patch(
                "/api/admin/settings",
                json={
                    "key": "pricing_premium_monthly",
                    "value_json": {
                        "price_idr": 299000,
                        "original_price_idr": 349000,
                        "ai_quota": 30,
                        "render_quota": 30,
                        "max_duration_sec": 60,
                        "is_active": True,
                    },
                },
                headers=_auth_headers(admin_user),
            )

            pay = await client.post(
                f"/api/dev/mock-pay/{tx_data['id']}",
                headers=_auth_headers(free_user),
            )
            assert pay.status_code == 200
            pay_data = pay.json()
            assert pay_data["transaction"]["amount_paid"] == 143200
            assert pay_data["user"]["role"] == "PREMIUM"
            assert pay_data["user"]["ai_quota_left"] == 80

            # 6. Admin Templates CRUD + AI Recipes moderation
            tpl_create = await client.post(
                "/api/admin/templates",
                json={
                    "slug": "admin-showcase-1",
                    "title": "Admin Featured Template",
                    "description": "Created by admin",
                    "category": "LYRICS",
                    "price_idr": 49000,
                    "original_price_idr": 79000,
                    "is_public_store": True,
                    "is_featured": True,
                    "status": "PUBLISHED",
                    "sort_order": 1,
                    "blueprint_json": golden_bp,
                },
                headers=_auth_headers(admin_user),
            )
            assert tpl_create.status_code == 201
            tpl_id = tpl_create.json()["id"]

            tpl_patch = await client.patch(
                f"/api/admin/templates/{tpl_id}",
                json={"status": "ARCHIVED", "is_featured": False, "price_idr": 39000},
                headers=_auth_headers(admin_user),
            )
            assert tpl_patch.status_code == 200
            assert tpl_patch.json()["status"] == "ARCHIVED"
            assert tpl_patch.json()["price_idr"] == 39000

            tpl_del = await client.delete(
                f"/api/admin/templates/{tpl_id}",
                headers=_auth_headers(admin_user),
            )
            assert tpl_del.status_code == 200
            assert tpl_del.json()["deleted"] is True

    try:
        asyncio.run(_run())
    finally:
        app.dependency_overrides.clear()
        sync_sess.close()
        engine.dispose()


def test_moderation_cascading_hard_delete_and_safe_maintenance_cleanup(
    tmp_path: Path, monkeypatch
) -> None:
    engine, sync_sess, async_db = _make_test_db_session()
    offender, prem_user, admin_user = _seed_three_role_users(sync_sess)

    monkeypatch.setattr(settings, "local_storage_dir", str(tmp_path))
    monkeypatch.setattr(settings, "public_storage_base_url", "http://localhost:8000/storage")

    async def _override_get_db():
        yield async_db

    app.dependency_overrides[get_db] = _override_get_db

    # Create storage directories & physical files
    for sub in ("uploads", "uploads/cutouts", "renders", "temp_scrape/job_old", "defaults"):
        (tmp_path / sub).mkdir(parents=True, exist_ok=True)

    bad_img = tmp_path / "uploads" / "bad_user_photo.png"
    bad_cutout = tmp_path / "uploads" / "cutouts" / "bad_cutout.png"
    bad_mp4 = tmp_path / "renders" / "bad_render.mp4"
    standalone_asset_file = tmp_path / "uploads" / "bad_standalone.png"
    standalone_cutout_file = tmp_path / "uploads" / "cutouts" / "bad_standalone_cut.png"

    active_hero = tmp_path / "uploads" / "active_hero.png"
    default_safe = tmp_path / "defaults" / "safe_logo.png"
    orphan_file = tmp_path / "uploads" / "orphan_unreferenced.png"
    temp_file = tmp_path / "temp_scrape" / "job_old" / "proxy.mp4"
    expired_mp4 = tmp_path / "renders" / "expired_old.mp4"

    for fpath, size in [
        (bad_img, 4096),
        (bad_cutout, 2048),
        (bad_mp4, 8192),
        (standalone_asset_file, 2048),
        (standalone_cutout_file, 1024),
        (active_hero, 4096),
        (default_safe, 2048),
        (orphan_file, 6144),
        (temp_file, 10240),
        (expired_mp4, 12288),
    ]:
        fpath.write_bytes(b"x" * size)

    golden_bp = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)

    # Seed DB records for moderation cascading delete + hygiene cleanup
    tpl = Template(
        id=uuid.uuid4(),
        slug="store-tpl-1",
        creator_id=admin_user.id,
        title="Store Template",
        description="Clean store template",
        category=TemplateCategory.SHOWCASE,
        source_type=TemplateSourceType.STORE,
        is_public_store=True,
        status=TemplateStatus.PUBLISHED,
        price_idr=29000,
        blueprint_json=golden_bp,
    )
    bad_asset = UserAsset(
        id=uuid.uuid4(),
        user_id=offender.id,
        file_type=AssetFileType.IMAGE,
        role=AssetRole.HERO_PHOTO,
        original_name="bad.png",
        storage_key="uploads/bad_user_photo.png",
        public_url="http://localhost:8000/storage/uploads/bad_user_photo.png",
        cutout_url="http://localhost:8000/storage/uploads/cutouts/bad_cutout.png",
    )
    standalone_asset = UserAsset(
        id=uuid.uuid4(),
        user_id=offender.id,
        file_type=AssetFileType.IMAGE,
        role=AssetRole.HERO_PHOTO,
        original_name="standalone.png",
        storage_key="uploads/bad_standalone.png",
        public_url="http://localhost:8000/storage/uploads/bad_standalone.png",
        cutout_url="http://localhost:8000/storage/uploads/cutouts/bad_standalone_cut.png",
    )
    active_asset = UserAsset(
        id=uuid.uuid4(),
        user_id=prem_user.id,
        file_type=AssetFileType.IMAGE,
        role=AssetRole.HERO_PHOTO,
        original_name="active_hero.png",
        storage_key="uploads/active_hero.png",
        public_url="http://localhost:8000/storage/uploads/active_hero.png",
    )
    bad_project = Project(
        id=uuid.uuid4(),
        user_id=offender.id,
        template_id=tpl.id,
        title="Violating Project",
        custom_props_json={
            "photos": {"photo_1": "http://localhost:8000/storage/uploads/bad_user_photo.png"}
        },
    )
    good_project = Project(
        id=uuid.uuid4(),
        user_id=prem_user.id,
        template_id=tpl.id,
        title="Active Clean Project",
        custom_props_json={
            "photos": {"photo_1": "http://localhost:8000/storage/uploads/active_hero.png"}
        },
    )
    bad_render = RenderJob(
        id=uuid.uuid4(),
        user_id=offender.id,
        project_id=bad_project.id,
        status=RenderJobStatus.DONE,
        progress_percent=100,
        output_mp4_url="http://localhost:8000/storage/renders/bad_render.mp4",
        expires_at=now + timedelta(hours=24),
    )
    bad_recipe = AIMotionRecipe(
        id=uuid.uuid4(),
        source_template_id=tpl.id,
        source_project_id=bad_project.id,
        creator_user_id=offender.id,
        title="Bad Project Recipe",
        recipe_type=RecipeType.FULL_BLUEPRINT,
        primary_style="MIXED_MOTION",
        tags=["bad"],
        visual_description="Derived from violating project",
        recipe_payload_json=golden_bp,
        embedding=[0.0] * 768,
        status=RecipeStatus.VERIFIED,
        quality_score=4.0,
    )
    expired_render = RenderJob(
        id=uuid.uuid4(),
        user_id=prem_user.id,
        project_id=good_project.id,
        status=RenderJobStatus.DONE,
        progress_percent=100,
        output_mp4_url="http://localhost:8000/storage/renders/expired_old.mp4",
        expires_at=now - timedelta(hours=6),
        created_at=now - timedelta(hours=72),
    )
    old_failed_ai = AIJob(
        id=uuid.uuid4(),
        user_id=prem_user.id,
        mode=AIJobMode.PROMPT,
        prompt_text="old failed job",
        status=AIJobStatus.FAILED,
        created_at=now - timedelta(days=20),
    )
    recent_failed_ai = AIJob(
        id=uuid.uuid4(),
        user_id=prem_user.id,
        mode=AIJobMode.PROMPT,
        prompt_text="recent failed job",
        status=AIJobStatus.FAILED,
        created_at=now - timedelta(days=2),
    )
    old_cancelled_render = RenderJob(
        id=uuid.uuid4(),
        user_id=prem_user.id,
        project_id=good_project.id,
        status=RenderJobStatus.CANCELLED,
        progress_percent=0,
        created_at=now - timedelta(days=18),
    )

    sync_sess.add_all(
        [
            tpl,
            bad_asset,
            standalone_asset,
            active_asset,
            bad_project,
            good_project,
            bad_render,
            bad_recipe,
            expired_render,
            old_failed_ai,
            recent_failed_ai,
            old_cancelled_render,
        ]
    )
    sync_sess.commit()

    async def _run() -> None:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Moderation media listing works
            m_res = await client.get(
                "/api/admin/moderation/media",
                headers=_auth_headers(admin_user),
            )
            assert m_res.status_code == 200
            assert len(m_res.json()["projects"]) == 2
            assert len(m_res.json()["assets"]) == 3

            # 2. Cascading Hard Delete of bad_project + instant ban
            del_proj = await client.delete(
                f"/api/admin/moderation/projects/{bad_project.id}",
                params={"also_ban_user": "true", "ban_reason": "Konten melanggar aturan"},
                headers=_auth_headers(admin_user),
            )
            assert del_proj.status_code == 200
            dp = del_proj.json()
            assert dp["deleted_renders_count"] == 1
            assert dp["deleted_assets_count"] == 1
            assert dp["deleted_recipes_count"] == 1
            assert dp["user_banned"] is True

            # Verify DB rows & physical files are GONE, while active & defaults are untouched
            assert not bad_img.exists()
            assert not bad_cutout.exists()
            assert not bad_mp4.exists()
            assert active_hero.exists()
            assert default_safe.exists()
            assert sync_sess.get(Project, bad_project.id) is None
            assert sync_sess.get(RenderJob, bad_render.id) is None
            assert sync_sess.get(UserAsset, bad_asset.id) is None
            assert sync_sess.get(AIMotionRecipe, bad_recipe.id) is None

            # Offender is now immediately blocked (403 ACCOUNT_BANNED)
            banned_check = await client.get("/api/auth/me", headers=_auth_headers(offender))
            assert banned_check.status_code == 403
            assert banned_check.json()["detail"]["code"] == "ACCOUNT_BANNED"

            # 3. Direct asset cascading hard delete removes original + cutout + DB row
            del_asset = await client.delete(
                f"/api/admin/moderation/assets/{standalone_asset.id}",
                headers=_auth_headers(admin_user),
            )
            assert del_asset.status_code == 200
            assert not standalone_asset_file.exists()
            assert not standalone_cutout_file.exists()
            assert sync_sess.get(UserAsset, standalone_asset.id) is None

            # 4. Storage Audit accurately identifies temp_scrape, expired_renders, orphans & old failed jobs
            audit_res = await client.get(
                "/api/admin/maintenance/storage-audit",
                headers=_auth_headers(admin_user),
            )
            assert audit_res.status_code == 200
            audit = audit_res.json()
            assert audit["temp_scrape"]["count"] == 1
            assert audit["expired_renders"]["count"] == 1
            assert audit["orphan_files"]["count"] == 1
            assert audit["old_failed_ai_jobs_count"] == 1
            assert audit["old_failed_render_jobs_count"] == 1

            # 5. Maintenance Cleanup removes ONLY targeted junk while protecting defaults/ & active assets
            clean_res = await client.post(
                "/api/admin/maintenance/cleanup",
                json={
                    "clean_temp_scrape": True,
                    "clean_expired_renders": True,
                    "clean_orphan_files": True,
                    "clean_old_failed_jobs": True,
                },
                headers=_auth_headers(admin_user),
            )
            assert clean_res.status_code == 200
            cleaned = clean_res.json()
            assert cleaned["deleted_files_count"] == 3
            assert cleaned["deleted_db_rows"] == 2
            assert cleaned["freed_mb"] > 0

            # Stale files & old failed jobs deleted
            assert not temp_file.exists()
            assert not expired_mp4.exists()
            assert not orphan_file.exists()
            assert sync_sess.get(AIJob, old_failed_ai.id) is None
            assert sync_sess.get(RenderJob, old_cancelled_render.id) is None

            # Protected & active data strictly preserved!
            assert active_hero.exists()
            assert default_safe.exists()
            assert sync_sess.get(AIJob, recent_failed_ai.id) is not None
            assert sync_sess.get(UserAsset, active_asset.id) is not None
            assert sync_sess.get(Project, good_project.id) is not None

            # 6. Audit logs recorded all admin mutations
            logs_res = await client.get(
                "/api/admin/audit-logs",
                headers=_auth_headers(admin_user),
            )
            assert logs_res.status_code == 200
            actions = {item["action"] for item in logs_res.json()["items"]}
            assert {
                "MODERATION_DELETE_PROJECT",
                "MODERATION_DELETE_ASSET",
                "MAINTENANCE_CLEANUP",
            }.issubset(actions)

    try:
        asyncio.run(_run())
    finally:
        app.dependency_overrides.clear()
        sync_sess.close()
        engine.dispose()
