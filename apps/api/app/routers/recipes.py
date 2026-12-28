from __future__ import annotations

from datetime import datetime
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import (
    AIJob,
    AIMotionRecipe,
    Project,
    RecipeFeedback,
    RecipeFeedbackRating,
    RecipeStatus,
    User,
)
from app.services.recipe_memory import (
    blueprint_uses_freeform,
    get_or_create_recipe_for_project,
    recall_top_recipes,
)

router = APIRouter(tags=["AI Recipe Memory"])


class RecipeFeedbackRequest(BaseModel):
    rating: RecipeFeedbackRating
    custom_title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    tags: Optional[list[str]] = Field(default=None, max_length=15)
    note: Optional[str] = Field(default=None, max_length=500)


class RecipeMemoryItem(BaseModel):
    id: UUID
    title: str
    recipe_type: str
    primary_style: str
    tags: list[str]
    visual_description: str
    status: str
    quality_score: float
    usage_count: int
    upvotes: int
    downvotes: int
    uses_freeform_canvas: bool
    similarity_score: Optional[float] = None
    created_at: datetime
    updated_at: datetime


class RecipeFeedbackResponse(BaseModel):
    feedback_id: UUID
    project_id: UUID
    rating: str
    recipe: RecipeMemoryItem


def _serialize_recipe(
    recipe: AIMotionRecipe,
    *,
    similarity_score: Optional[float] = None,
) -> RecipeMemoryItem:
    return RecipeMemoryItem(
        id=recipe.id,
        title=recipe.title,
        recipe_type=recipe.recipe_type.value,
        primary_style=recipe.primary_style,
        tags=list(recipe.tags or []),
        visual_description=recipe.visual_description,
        status=recipe.status.value,
        quality_score=round(float(recipe.quality_score), 2),
        usage_count=int(recipe.usage_count or 0),
        upvotes=int(recipe.upvotes or 0),
        downvotes=int(recipe.downvotes or 0),
        uses_freeform_canvas=blueprint_uses_freeform(recipe.recipe_payload_json or {}),
        similarity_score=similarity_score,
        created_at=recipe.created_at,
        updated_at=recipe.updated_at,
    )


@router.post(
    "/api/projects/{project_id}/recipe-feedback",
    response_model=RecipeFeedbackResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_project_recipe_feedback(
    project_id: UUID,
    body: RecipeFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RecipeFeedbackResponse:
    """
    Quality Gate Feedback endpoint:
    - `UP`: extract/update recipe, +3.0 quality_score, upvotes += 1, status = VERIFIED
    - `SAVE_STYLE`: extract/update with custom_title & tags, +5.0 quality_score, upvotes += 1, status = VERIFIED
    - `DOWN`: -5.0 quality_score, downvotes += 1; if score < 0 -> status = REJECTED (never recalled again)
    Enforces unique (user_id, project_id) to prevent spam.
    """
    proj_res = await db.execute(
        select(Project)
        .options(selectinload(Project.template))
        .where(Project.id == project_id, Project.user_id == current_user.id)
    )
    project = proj_res.scalar_one_or_none()
    if project is None or project.template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Proyek tidak ditemukan.",
        )

    # Check anti-spam uniqueness before creating/modifying recipes
    dup_res = await db.execute(
        select(RecipeFeedback.id).where(
            RecipeFeedback.user_id == current_user.id,
            RecipeFeedback.project_id == project.id,
        )
    )
    if dup_res.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Anda sudah memberikan feedback resep untuk proyek ini.",
        )

    recipe = await get_or_create_recipe_for_project(
        db,
        project,
        creator_user_id=current_user.id,
        custom_title=body.custom_title if body.rating == RecipeFeedbackRating.SAVE_STYLE else None,
        custom_tags=body.tags,
        note=body.note,
        initial_status=RecipeStatus.CANDIDATE,
    )

    if body.rating == RecipeFeedbackRating.UP:
        recipe.quality_score = float(recipe.quality_score or 0.0) + 3.0
        recipe.upvotes = int(recipe.upvotes or 0) + 1
        recipe.status = RecipeStatus.VERIFIED
    elif body.rating == RecipeFeedbackRating.SAVE_STYLE:
        recipe.quality_score = float(recipe.quality_score or 0.0) + 5.0
        recipe.upvotes = int(recipe.upvotes or 0) + 1
        recipe.status = RecipeStatus.VERIFIED
    elif body.rating == RecipeFeedbackRating.DOWN:
        recipe.quality_score = float(recipe.quality_score or 0.0) - 5.0
        recipe.downvotes = int(recipe.downvotes or 0) + 1
        if recipe.quality_score < 0.0:
            recipe.status = RecipeStatus.REJECTED

        # Also gently propagate negative feedback to recipes recalled by the AIJob that created this template
        job_res = await db.execute(
            select(AIJob)
            .where(AIJob.result_template_id == project.template_id)
            .order_by(AIJob.created_at.desc())
            .limit(1)
        )
        source_job = job_res.scalar_one_or_none()
        if source_job and source_job.recalled_recipe_ids:
            recalled_uuids: list[UUID] = []
            for raw_rid in source_job.recalled_recipe_ids:
                try:
                    rid = UUID(str(raw_rid))
                    if rid != recipe.id:
                        recalled_uuids.append(rid)
                except ValueError:
                    continue
            if recalled_uuids:
                rec_res = await db.execute(
                    select(AIMotionRecipe).where(AIMotionRecipe.id.in_(recalled_uuids))
                )
                for rec in rec_res.scalars().all():
                    rec.quality_score = float(rec.quality_score or 0.0) - 1.5
                    rec.downvotes = int(rec.downvotes or 0) + 1
                    if rec.quality_score < 0.0:
                        rec.status = RecipeStatus.REJECTED

    feedback = RecipeFeedback(
        user_id=current_user.id,
        project_id=project.id,
        recipe_id=recipe.id,
        rating=body.rating,
        note=body.note.strip() if body.note else None,
    )
    db.add(feedback)

    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Anda sudah memberikan feedback resep untuk proyek ini.",
        ) from exc

    await db.refresh(recipe)
    await db.refresh(feedback)

    return RecipeFeedbackResponse(
        feedback_id=feedback.id,
        project_id=project.id,
        rating=feedback.rating.value,
        recipe=_serialize_recipe(recipe),
    )


@router.get("/api/recipes/memory", response_model=list[RecipeMemoryItem])
async def list_recipe_memory(
    q: Optional[str] = Query(default=None, description="Semantic search query (pgvector)"),
    primary_style: Optional[str] = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> list[RecipeMemoryItem]:
    """List verified recipes in the AI Motion Knowledge Base (or semantic vector search when `q` is given)."""
    if q and q.strip():
        recalled = await recall_top_recipes(
            db,
            query_text=q.strip(),
            primary_style=primary_style,
            limit=min(limit, 10),
            increment_usage=False,
        )
        if not recalled:
            return []
        ids = [UUID(r.id) for r in recalled]
        sim_map = {UUID(r.id): r.cosine_similarity for r in recalled}
        res = await db.execute(
            select(AIMotionRecipe).where(AIMotionRecipe.id.in_(ids))
        )
        by_id = {row.id: row for row in res.scalars().all()}
        return [
            _serialize_recipe(by_id[uid], similarity_score=sim_map.get(uid))
            for uid in ids
            if uid in by_id
        ]

    stmt = select(AIMotionRecipe).where(AIMotionRecipe.status == RecipeStatus.VERIFIED)
    if primary_style and primary_style.strip():
        stmt = stmt.where(AIMotionRecipe.primary_style == primary_style.strip().upper())

    stmt = stmt.order_by(
        AIMotionRecipe.quality_score.desc(),
        AIMotionRecipe.usage_count.desc(),
        AIMotionRecipe.created_at.desc(),
    ).limit(limit)

    rows = (await db.execute(stmt)).scalars().all()
    return [_serialize_recipe(r) for r in rows]
