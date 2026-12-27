from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Project, Template, User, UserRole, UserTemplate
from app.schemas.api import (
    ProjectCreateRequest,
    ProjectDetailResponse,
    ProjectResponse,
    ProjectUpdateRequest,
)

router = APIRouter(prefix="/api/projects", tags=["Projects"])


async def _ensure_template_ownership(
    db: AsyncSession,
    user: User,
    template: Template,
) -> None:
    """Lock Studio project creation/editing strictly to verified template owners."""
    if user.role == UserRole.ADMIN or template.creator_id == user.id:
        return

    res = await db.execute(
        select(UserTemplate.id).where(
            UserTemplate.user_id == user.id,
            UserTemplate.template_id == template.id,
        )
    )
    if res.scalar_one_or_none() is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Akses Studio terkunci: Anda belum memiliki template ini. "
                "Silakan beli template di Store terlebih dahulu."
            ),
        )


@router.post(
    "",
    response_model=ProjectDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_project(
    body: ProjectCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectDetailResponse:
    tpl_res = await db.execute(
        select(Template).where(Template.id == body.template_id)
    )
    template = tpl_res.scalar_one_or_none()
    if template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template tidak ditemukan.",
        )

    await _ensure_template_ownership(db, current_user, template)

    project = Project(
        user_id=current_user.id,
        template_id=template.id,
        title=(body.title or template.title)[:160],
        custom_props_json=body.custom_props_json or {},
    )
    db.add(project)
    await db.commit()

    res = await db.execute(
        select(Project)
        .options(selectinload(Project.template))
        .where(Project.id == project.id)
    )
    loaded = res.scalar_one()
    return ProjectDetailResponse.model_validate(loaded)


@router.get("", response_model=list[ProjectResponse])
async def list_my_projects(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ProjectResponse]:
    res = await db.execute(
        select(Project)
        .where(Project.user_id == current_user.id)
        .order_by(Project.updated_at.desc())
    )
    return [ProjectResponse.model_validate(p) for p in res.scalars().all()]


@router.get("/{project_id}", response_model=ProjectDetailResponse)
async def get_project(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectDetailResponse:
    res = await db.execute(
        select(Project)
        .options(selectinload(Project.template))
        .where(Project.id == project_id, Project.user_id == current_user.id)
    )
    project = res.scalar_one_or_none()
    if project is None or project.template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project tidak ditemukan.",
        )

    await _ensure_template_ownership(db, current_user, project.template)
    return ProjectDetailResponse.model_validate(project)


@router.patch("/{project_id}", response_model=ProjectDetailResponse)
async def update_project(
    project_id: UUID,
    body: ProjectUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectDetailResponse:
    res = await db.execute(
        select(Project)
        .options(selectinload(Project.template))
        .where(Project.id == project_id, Project.user_id == current_user.id)
    )
    project = res.scalar_one_or_none()
    if project is None or project.template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project tidak ditemukan.",
        )

    await _ensure_template_ownership(db, current_user, project.template)

    if body.title is not None:
        project.title = body.title[:160]
    if body.custom_props_json is not None:
        project.custom_props_json = body.custom_props_json
    project.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(project)
    return ProjectDetailResponse.model_validate(project)
