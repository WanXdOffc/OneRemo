from __future__ import annotations

import asyncio
import uuid
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, select

from app.core.database import AsyncSessionLocal
from app.core.security import create_access_token
from app.main import app
from app.models import (
    AIMotionRecipe,
    PlanType,
    Project,
    RecipeFeedback,
    RecipeStatus,
    RecipeType,
    Template,
    TemplateCategory,
    TemplateSourceType,
    User,
    UserRole,
)
from app.services.recipe_memory import (
    EMBEDDING_DIM,
    extract_recipe_metadata,
    generate_recipe_embedding,
    recall_top_recipes,
    record_implicit_render_signal,
    sanitize_recipe_payload,
    seed_initial_recipes,
)


def _sample_freeform_blueprint_with_private_urls() -> dict[str, Any]:
    return {
        "version": "1.0",
        "meta": {
            "title": "Private User Freeform Reel",
            "width": 1080,
            "height": 1920,
            "fps": 60,
            "durationInFrames": 240,
            "bpm": 124,
            "beatFrames": [0, 30, 60, 90, 120, 150, 180, 210],
        },
        "theme": {
            "lightBackground": "#F6F1E7",
            "darkBackground": "#08090F",
            "primaryTextLight": "#FFFFFF",
            "primaryTextDark": "#111216",
            "accentColor": "#E6FF2A",
            "secondaryAccent": "#FF3B5C",
            "fontHeading": "Cormorant Garamond",
            "fontBody": "JetBrains Mono",
        },
        "globalFx": {
            "filmGrain": 0.22,
            "vignette": 0.3,
            "lightLeak": "warm_amber",
        },
        "colorGrade": "warm_kodak",
        "editableSlots": {
            "photos": [
                {
                    "slotId": "photo_1",
                    "label": "My Selfie",
                    "defaultUrl": "http://localhost:8000/storage/uploads/private-selfie-123.jpg",
                    "aspectHint": "portrait",
                }
            ],
            "texts": [
                {
                    "slotId": "hero_title",
                    "label": "Title",
                    "defaultValue": "Golden Night",
                }
            ],
            "assets": [
                {
                    "slotId": "my_logo",
                    "role": "LOGO",
                    "label": "Private Brand Logo",
                    "defaultUrl": "https://cdn.private-user.com/secret-logo.png",
                }
            ],
            "audio": {
                "slotId": "bg_audio",
                "label": "Personal Voiceover",
                "defaultUrl": "http://localhost:8000/storage/uploads/audio/private-track-999.mp3",
                "startFromSec": 0,
                "volume": 1,
            },
        },
        "scenes": [
            {
                "id": "freeform_scene_1",
                "module": "FREEFORM_MOTION_CANVAS",
                "startFrame": 0,
                "durationInFrames": 240,
                "backgroundTheme": "dark",
                "camera": {
                    "zoomFrom": 1.0,
                    "zoomTo": 1.0,
                    "shakePreset": "none",
                    "easing": "linear",
                },
                "transitionOut": {"type": "warm_sunlight_flare", "durationFrames": 14},
                "props": {
                    "canvasBackground": {
                        "type": "radial_gradient",
                        "colors": ["#191D2B", "#07080D"],
                        "angleDeg": 135,
                    },
                    "perspectivePx": 1200,
                    "cameraKeyframes": [
                        {"frame": 0, "scale": 1.05, "rotateY": -4},
                        {
                            "frame": 120,
                            "scale": 1.0,
                            "rotateY": 2.5,
                            "easing": [0.16, 1, 0.3, 1],
                        },
                    ],
                    "layers": [
                        {
                            "id": "hero_img",
                            "type": "image",
                            "zIndex": 1,
                            "startFrame": 0,
                            "endFrame": 240,
                            "photoSlotId": "photo_1",
                            "content": "https://private-bucket.s3.amazonaws.com/leak.jpg",
                            "style": {
                                "widthPct": 100,
                                "heightPct": 100,
                                "useMotionTile": True,
                            },
                            "keyframes": [
                                {"frame": 0, "xPct": 50, "yPct": 50, "scale": 1.04},
                                {"frame": 120, "scale": 1.12, "easing": [0.16, 1, 0.3, 1]},
                            ],
                            "beatReaction": {
                                "enabled": True,
                                "scaleBoost": 0.14,
                                "decayFrames": 4.5,
                            },
                        },
                        {
                            "id": "hero_txt",
                            "type": "text",
                            "zIndex": 2,
                            "startFrame": 10,
                            "endFrame": 240,
                            "textSlotId": "hero_title",
                            "style": {
                                "fontFamily": "Cormorant Garamond",
                                "fontSize": 96,
                                "color": "#FFFFFF",
                            },
                            "keyframes": [
                                {"frame": 10, "opacity": 0, "clipInsetBottomPct": 100},
                                {
                                    "frame": 60,
                                    "opacity": 1,
                                    "clipInsetBottomPct": 0,
                                    "easing": [0.16, 1, 0.3, 1],
                                },
                            ],
                        },
                    ],
                },
            }
        ],
    }


def test_sanitize_recipe_payload_strips_private_urls_preserves_motion() -> None:
    """Privacy sanitizer must strip all user URLs while preserving 100% of curves, FX, and fonts."""
    raw = _sample_freeform_blueprint_with_private_urls()
    sanitized = sanitize_recipe_payload(raw)

    # Original must not be mutated
    assert "private-selfie-123" in raw["editableSlots"]["photos"][0]["defaultUrl"]

    # All personal URLs replaced with clean /defaults/... paths
    assert sanitized["editableSlots"]["photos"][0]["defaultUrl"].startswith("/defaults/")
    assert sanitized["editableSlots"]["assets"][0]["defaultUrl"].startswith("/defaults/")
    assert sanitized["editableSlots"]["audio"]["defaultUrl"].startswith("/defaults/")
    assert sanitized["scenes"][0]["props"]["layers"][0]["content"].startswith("/defaults/")

    # Ensure zero private domains / storage paths remain anywhere in serialized JSON
    serialized = str(sanitized)
    assert "private-selfie-123" not in serialized
    assert "private-user.com" not in serialized
    assert "private-track-999" not in serialized
    assert "private-bucket.s3" not in serialized

    # Motion structure, custom bezier curves, beatReaction, globalFx, colorGrade, and fonts preserved 100%
    assert sanitized["theme"]["fontHeading"] == "Cormorant Garamond"
    assert sanitized["colorGrade"] == "warm_kodak"
    assert sanitized["globalFx"]["lightLeak"] == "warm_amber"
    assert sanitized["scenes"][0]["props"]["cameraKeyframes"][1]["easing"] == [0.16, 1, 0.3, 1]
    assert sanitized["scenes"][0]["props"]["layers"][0]["beatReaction"]["enabled"] is True


def test_extract_recipe_metadata_and_embedding_dim() -> None:
    sanitized = sanitize_recipe_payload(_sample_freeform_blueprint_with_private_urls())
    meta = extract_recipe_metadata(
        sanitized,
        title_override="Cinematic Glass Freeform",
        tags_override=["cinematic", "bezier"],
    )
    assert meta["recipe_type"] == RecipeType.FREEFORM_EFFECT
    assert meta["primary_style"] == "FREEFORM_CUSTOM"
    assert meta["uses_freeform_canvas"] is True
    assert "freeform_canvas" in meta["tags"]
    assert "cinematic" in meta["tags"]
    assert "grade:warm_kodak" in meta["tags"]

    vec = generate_recipe_embedding(
        f"{meta['title']} {meta['primary_style']} {meta['visual_description']}"
    )
    assert len(vec) == EMBEDDING_DIM
    norm = sum(v * v for v in vec) ** 0.5
    assert abs(norm - 1.0) < 1e-4


def test_pgvector_recall_feedback_and_implicit_render_signal_end_to_end() -> None:
    """Integration test against PostgreSQL + pgvector: seed, vector recall, feedback gate, anti-spam 409, and implicit render boost."""

    async def _run() -> None:
        # 1. Verify idempotent Golden Examples seeding
        try:
            seed_res = await seed_initial_recipes()
        except Exception as exc:
            pytest.skip(f"PostgreSQL/pgvector not reachable in this environment: {exc}")
            return

        assert seed_res["total_files"] >= 1

        # 2. Verify semantic pgvector recall returns VERIFIED recipes (quality >= 1.0)
        async with AsyncSessionLocal() as db:
            recalled = await recall_top_recipes(
                db,
                query_text="scrapbook polaroid warm paper aesthetic sunlit typography",
                primary_style="SCRAPBOOK_COLLAGE",
                limit=3,
                increment_usage=False,
            )
            assert len(recalled) >= 1
            assert all(r.quality_score >= 1.0 for r in recalled)

        # 3. Create isolated test user, AI template, and 3 projects to test SAVE_STYLE, anti-spam 409, DOWN->REJECTED, and implicit render DONE
        test_uid = uuid.uuid4()
        test_email = f"recipe-test-{test_uid.hex[:8]}@oneremo.local"
        tpl_id_1 = uuid.uuid4()
        tpl_id_2 = uuid.uuid4()
        tpl_id_3 = uuid.uuid4()
        proj_id_1 = uuid.uuid4()
        proj_id_2 = uuid.uuid4()
        proj_id_3 = uuid.uuid4()
        created_recipe_ids: list[uuid.UUID] = []

        bp = _sample_freeform_blueprint_with_private_urls()

        try:
            async with AsyncSessionLocal() as db:
                user = User(
                    id=test_uid,
                    email=test_email,
                    name="Recipe Tester",
                    role=UserRole.USER,
                    plan=PlanType.PREMIUM,
                    ai_quota_left=10,
                    render_quota_left=10,
                )
                db.add(user)
                await db.flush()

                for tid, pid, title in (
                    (tpl_id_1, proj_id_1, f"Test Save Style {test_uid.hex[:6]}"),
                    (tpl_id_2, proj_id_2, f"Test Downvote {test_uid.hex[:6]}"),
                    (tpl_id_3, proj_id_3, f"Test Render Boost {test_uid.hex[:6]}"),
                ):
                    tpl = Template(
                        id=tid,
                        slug=f"recipe-test-{tid.hex[:10]}",
                        creator_id=test_uid,
                        title=title,
                        description="Test AI freeform blueprint",
                        category=TemplateCategory.SHOWCASE,
                        source_type=TemplateSourceType.AI_PROMPT,
                        is_public_store=False,
                        price_idr=0,
                        blueprint_json=bp,
                    )
                    db.add(tpl)
                    await db.flush()
                    db.add(
                        Project(
                            id=pid,
                            user_id=test_uid,
                            template_id=tid,
                            title=title,
                            custom_props_json={},
                        )
                    )
                await db.commit()

            token = create_access_token(
                user_id=test_uid,
                email=test_email,
                role="USER",
                plan="PREMIUM",
            )
            headers = {"Authorization": f"Bearer {token}"}

            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://testserver"
            ) as client:
                # 3a. SAVE_STYLE -> +5.0 score, VERIFIED, custom_title & tags saved
                resp_save = await client.post(
                    f"/api/projects/{proj_id_1}/recipe-feedback",
                    headers=headers,
                    json={
                        "rating": "SAVE_STYLE",
                        "custom_title": f"Saved Bezier Style {test_uid.hex[:6]}",
                        "tags": ["custom_bezier", "golden_test"],
                        "note": "Super smooth mask reveal!",
                    },
                )
                assert resp_save.status_code == 201, resp_save.text
                save_data = resp_save.json()
                rec_1_id = uuid.UUID(save_data["recipe"]["id"])
                created_recipe_ids.append(rec_1_id)
                assert save_data["recipe"]["status"] == "VERIFIED"
                assert save_data["recipe"]["quality_score"] == 5.0
                assert save_data["recipe"]["upvotes"] == 1
                assert save_data["recipe"]["uses_freeform_canvas"] is True

                # 3b. Duplicate feedback on same project -> 409 Conflict (anti-spam!)
                resp_dup = await client.post(
                    f"/api/projects/{proj_id_1}/recipe-feedback",
                    headers=headers,
                    json={"rating": "UP"},
                )
                assert resp_dup.status_code == 409

                # 3c. DOWN on proj_2 -> -5.0 score (<0) -> status REJECTED
                resp_down = await client.post(
                    f"/api/projects/{proj_id_2}/recipe-feedback",
                    headers=headers,
                    json={"rating": "DOWN", "note": "Timing off"},
                )
                assert resp_down.status_code == 201, resp_down.text
                down_data = resp_down.json()
                rec_2_id = uuid.UUID(down_data["recipe"]["id"])
                created_recipe_ids.append(rec_2_id)
                assert down_data["recipe"]["status"] == "REJECTED"
                assert down_data["recipe"]["quality_score"] == -5.0
                assert down_data["recipe"]["downvotes"] == 1

                # 3d. Verify REJECTED recipe is NEVER returned by GET /api/recipes/memory
                resp_mem = await client.get(
                    "/api/recipes/memory",
                    params={"q": f"Test Downvote {test_uid.hex[:6]}", "limit": 10},
                )
                assert resp_mem.status_code == 200
                mem_ids = {item["id"] for item in resp_mem.json()}
                assert str(rec_2_id) not in mem_ids

            # 3e. Implicit Render DONE Signal on proj_3 -> +2.0 score & VERIFIED
            async with AsyncSessionLocal() as db:
                proj_3 = (
                    await db.execute(select(Project).where(Project.id == proj_id_3))
                ).scalar_one()
                boosted = await record_implicit_render_signal(db, proj_3)
                await db.commit()
                assert boosted is not None
                created_recipe_ids.append(boosted.id)
                assert boosted.status == RecipeStatus.VERIFIED
                assert boosted.quality_score == 2.0
        finally:
            # Clean up all temporary test rows cleanly (including any previous interrupted test user)
            async with AsyncSessionLocal() as db:
                test_users = (
                    await db.execute(
                        select(User.id).where(User.email.like("recipe-test-%@oneremo.local"))
                    )
                ).scalars().all()
                if test_users:
                    await db.execute(
                        delete(RecipeFeedback).where(RecipeFeedback.user_id.in_(test_users))
                    )
                    await db.execute(
                        delete(AIMotionRecipe).where(
                            AIMotionRecipe.creator_user_id.in_(test_users)
                        )
                    )
                    if created_recipe_ids:
                        await db.execute(
                            delete(AIMotionRecipe).where(
                                AIMotionRecipe.id.in_(created_recipe_ids)
                            )
                        )
                    await db.execute(
                        delete(Project).where(Project.user_id.in_(test_users))
                    )
                    await db.execute(
                        delete(Template).where(Template.creator_id.in_(test_users))
                    )
                    await db.execute(delete(User).where(User.id.in_(test_users)))
                    await db.commit()

    asyncio.run(_run())
