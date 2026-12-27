from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Template, TemplateCategory, User, UserTemplate
from app.schemas.api import (
    LibraryTemplateResponse,
    TemplateDetailResponse,
    TemplateSummaryResponse,
)

router = APIRouter(tags=["Store & Library"])


@router.get("/api/store/templates", response_model=list[TemplateSummaryResponse])
async def list_store_templates(
    category: Optional[TemplateCategory] = Query(default=None),
    q: Optional[str] = Query(default=None, min_length=1, max_length=100),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[TemplateSummaryResponse]:
    stmt = select(Template).where(Template.is_public_store.is_(True))
    if category is not None:
        stmt = stmt.where(Template.category == category)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Template.title.ilike(pattern),
                Template.description.ilike(pattern),
                Template.slug.ilike(pattern),
            )
        )
    stmt = stmt.order_by(Template.created_at.desc()).limit(limit).offset(offset)

    result = await db.execute(stmt)
    templates = result.scalars().all()
    return [TemplateSummaryResponse.model_validate(t) for t in templates]


@router.get("/api/store/templates/{slug}", response_model=TemplateDetailResponse)
async def get_store_template(
    slug: str,
    db: AsyncSession = Depends(get_db),
) -> TemplateDetailResponse:
    stmt = select(Template).where(
        Template.is_public_store.is_(True),
        Template.slug == slug,
    )
    result = await db.execute(stmt)
    template = result.scalar_one_or_none()

    # Graceful fallback if caller passes UUID instead of slug
    if template is None:
        try:
            parsed_uuid = UUID(slug)
            res_id = await db.execute(
                select(Template).where(
                    Template.is_public_store.is_(True),
                    Template.id == parsed_uuid,
                )
            )
            template = res_id.scalar_one_or_none()
        except ValueError:
            pass

    if template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Template '{slug}' tidak ditemukan di Store.",
        )

    return TemplateDetailResponse.model_validate(template)


@router.get("/api/library/templates", response_model=list[LibraryTemplateResponse])
async def list_user_library_templates(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[LibraryTemplateResponse]:
    stmt = (
        select(UserTemplate)
        .options(selectinload(UserTemplate.template))
        .where(UserTemplate.user_id == current_user.id)
        .order_by(UserTemplate.created_at.desc())
    )
    result = await db.execute(stmt)
    rows = result.scalars().all()

    return [
        LibraryTemplateResponse(
            id=row.id,
            acquired_via=row.acquired_via,
            acquired_at=row.created_at,
            template=TemplateDetailResponse.model_validate(row.template),
        )
        for row in rows
        if row.template is not None
    ]
