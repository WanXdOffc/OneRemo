"""Idempotent Store Seeder for OneRemo.

Seeds an official admin creator and all Golden Example JSON blueprints in
`shared/examples/` into the PostgreSQL `templates` table (`is_public_store=True`).

Usage:
    uv run --directory apps/api python seed.py
"""

from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.config import REPO_ROOT, settings
from app.core.database import AsyncSessionLocal
from app.models import (
    AcquiredVia,
    PlanType,
    Template,
    TemplateCategory,
    TemplateSourceType,
    User,
    UserRole,
    UserTemplate,
)
from app.schemas.blueprint import MotionTemplateBlueprint

EXAMPLES_DIR = REPO_ROOT / "shared" / "examples"


@dataclass(frozen=True)
class SeedTemplateSpec:
    slug: str
    filename: str
    title: str
    description: str
    category: TemplateCategory
    price_idr: int
    thumbnail_url: str


SEED_SPECS: list[SeedTemplateSpec] = [
    SeedTemplateSpec(
        slug="negoro-angin",
        filename="negoro-angin.golden.json",
        title="Negoro Angin — Editorial Motion Lyrics",
        description=(
            "Template motion lyrics 9:16 60fps bergaya editorial dengan kamera iPhone Pro, "
            "Dynamic Island, synced lyrics plum, vinyl turntable berputar, silky ribbon waves + "
            "pesawat kertas, dan penutup Apple Music player."
        ),
        category=TemplateCategory.LYRICS,
        price_idr=49000,
        thumbnail_url="/defaults/negoro-angin/photo-main.jpg",
    ),
    SeedTemplateSpec(
        slug="jedag-jedug",
        filename="jedag-jedug.golden.json",
        title="Jedag Jedug — Smooth CapCut JJ Ayun",
        description=(
            "Template JJ TikTok 9:16 60fps dengan build-up 2 strip caption gelap, "
            "watermark chrome, ayunan pendulum halus per beat, Echo Zoom ghost pulse, "
            "dan 3x3 Motion Tile tanpa tepi hitam."
        ),
        category=TemplateCategory.VELOCITY,
        price_idr=35000,
        thumbnail_url="/defaults/jedag-jedug/photo-1.png",
    ),
    SeedTemplateSpec(
        slug="jj-timur-su-panas",
        filename="jj-timur-su-panas.golden.json",
        title="JJ Timur Su Panas — Mirror Flip Bounce",
        description=(
            "Template JJ viral 9:16 60fps dengan stiker pill warna-warni ala TikTok, "
            "tilt pendulum bolak-balik ±6.5°, horizontal mirror flip ritmis di dalam Motion Tile, "
            "dan penutup white-out bersih."
        ),
        category=TemplateCategory.VELOCITY,
        price_idr=29000,
        thumbnail_url="/defaults/jj-timur/photo-1.png",
    ),
    SeedTemplateSpec(
        slug="lirik-vscode",
        filename="lirik-vscode.golden.json",
        title="Lirik VS Code — 3D Macro Rust Lyrics",
        description=(
            "Template lirik koding VS Code 3D makro 9:16 60fps dengan cursor-follow tracking "
            "berbasis spring, neon syntax highlighting, refleksi kaca baris aktif, garis error "
            "merah bergelombang, popup IntelliSense, dan pull-out panel TERMINAL."
        ),
        category=TemplateCategory.SHOWCASE,
        price_idr=59000,
        thumbnail_url="/defaults/assets/oneremo-logo.svg",
    ),
    SeedTemplateSpec(
        slug="lirik-video",
        filename="lirik-video.golden.json",
        title="Lirik Video — 3D Kinetic Typography (1:1)",
        description=(
            "Template kinetic typography 1:1 60fps ala AMV/Alight Motion dengan lantai grid 3D "
            "perspektif, blok 3x3 merah menyala, RGB chromatic glitch split, marquee latar, "
            "partikel debu cahaya, strobe hitam-putih, dan radar rings outro."
        ),
        category=TemplateCategory.LYRICS,
        price_idr=45000,
        thumbnail_url="/defaults/assets/oneremo-logo.svg",
    ),
]


async def seed() -> None:
    async with AsyncSessionLocal() as db:
        # 1. Ensure official OneRemo Store Admin exists
        admin_email = "admin@oneremo.local"
        res = await db.execute(select(User).where(User.email == admin_email))
        admin = res.scalar_one_or_none()
        if admin is None:
            admin = User(
                email=admin_email,
                name="OneRemo Studio Official",
                role=UserRole.ADMIN,
                plan=PlanType.PREMIUM,
                ai_quota_left=settings.premium_monthly_ai_quota,
                render_quota_left=settings.premium_monthly_render_quota,
            )
            db.add(admin)
            await db.flush()
            print(f"[SEED] Created store admin: {admin.email} ({admin.id})")
        else:
            print(f"[SEED] Using existing store admin: {admin.email} ({admin.id})")

        # 2. Validate and upsert all Golden Example Store templates
        for spec in SEED_SPECS:
            json_path = EXAMPLES_DIR / spec.filename
            if not json_path.is_file():
                raise FileNotFoundError(f"Missing Golden JSON file: {json_path}")

            raw_data = json.loads(json_path.read_text(encoding="utf-8"))
            validated = MotionTemplateBlueprint.model_validate(raw_data)
            blueprint_dict = validated.model_dump(mode="json", exclude_none=True)

            existing_res = await db.execute(
                select(Template).where(Template.slug == spec.slug)
            )
            tpl = existing_res.scalar_one_or_none()

            if tpl is None:
                tpl = Template(
                    slug=spec.slug,
                    creator_id=admin.id,
                    title=spec.title,
                    description=spec.description,
                    category=spec.category,
                    source_type=TemplateSourceType.STORE,
                    is_public_store=True,
                    price_idr=spec.price_idr,
                    thumbnail_url=spec.thumbnail_url,
                    blueprint_json=blueprint_dict,
                )
                db.add(tpl)
                await db.flush()
                action = "INSERT"
            else:
                tpl.title = spec.title
                tpl.description = spec.description
                tpl.category = spec.category
                tpl.source_type = TemplateSourceType.STORE
                tpl.is_public_store = True
                tpl.price_idr = spec.price_idr
                tpl.thumbnail_url = spec.thumbnail_url
                tpl.blueprint_json = blueprint_dict
                action = "UPDATE"

            # Grant admin ownership cleanly
            grant_stmt = (
                pg_insert(UserTemplate)
                .values(
                    user_id=admin.id,
                    template_id=tpl.id,
                    acquired_via=AcquiredVia.ADMIN_GRANT,
                )
                .on_conflict_do_nothing(constraint="uq_user_templates_user_template")
            )
            await db.execute(grant_stmt)

            print(
                f"[SEED] {action} template slug='{spec.slug}' "
                f"(Rp {spec.price_idr:,}, {len(validated.scenes)} scenes)"
            )

        await db.commit()
        print(f"[SEED] Done! {len(SEED_SPECS)} Store templates ready in PostgreSQL.")


if __name__ == "__main__":
    asyncio.run(seed())
