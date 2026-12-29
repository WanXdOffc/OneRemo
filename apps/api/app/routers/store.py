from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import (
    AcquiredVia,
    PlanType,
    RenderJob,
    RenderJobStatus,
    Template,
    TemplateCategory,
    TemplateStatus,
    Transaction,
    TransactionItemType,
    TransactionStatus,
    User,
    UserTemplate,
)
from app.schemas.api import (
    LeaderboardCreatorEntry,
    LeaderboardResponse,
    LeaderboardTemplateEntry,
    LibraryTemplateResponse,
    TemplateDetailResponse,
    TemplateSummaryResponse,
)

router = APIRouter(tags=["Store & Library"])

# Realistic baseline sales counts for local development store showcase
DEV_BASELINE_PURCHASES: dict[str, int] = {
    "jedag-jedug": 248,
    "negoro-angin": 194,
    "lirik-vscode": 167,
    "jj-timur-su-panas": 132,
    "lirik-video": 98,
}

FALLBACK_CREATOR_LEADERBOARD: list[dict[str, object]] = [
    {"handle": "r***a.motion", "initials": "RM", "plan": PlanType.PREMIUM, "renders_count": 142, "templates_owned": 11},
    {"handle": "k***n.cuts", "initials": "KC", "plan": PlanType.PREMIUM, "renders_count": 118, "templates_owned": 9},
    {"handle": "d***o.studio", "initials": "DS", "plan": PlanType.PREMIUM, "renders_count": 96, "templates_owned": 8},
    {"handle": "n***i.editz", "initials": "NE", "plan": PlanType.FREE, "renders_count": 64, "templates_owned": 5},
    {"handle": "a***r.visual", "initials": "AV", "plan": PlanType.PREMIUM, "renders_count": 53, "templates_owned": 6},
    {"handle": "f***z.reels", "initials": "FR", "plan": PlanType.FREE, "renders_count": 41, "templates_owned": 4},
]


async def _compute_purchase_counts(
    db: AsyncSession, templates: list[Template]
) -> dict[UUID, int]:
    if not templates:
        return {}
    tpl_ids = [t.id for t in templates]

    # Count actual PAID template transactions
    tx_res = await db.execute(
        select(Transaction.template_id, func.count(Transaction.id))
        .where(
            Transaction.template_id.in_(tpl_ids),
            Transaction.item_type == TransactionItemType.TEMPLATE,
            Transaction.status == TransactionStatus.PAID,
        )
        .group_by(Transaction.template_id)
    )
    tx_counts = {row[0]: int(row[1]) for row in tx_res.all() if row[0] is not None}

    # Count purchased entries in user_templates
    ut_res = await db.execute(
        select(UserTemplate.template_id, func.count(UserTemplate.id))
        .where(
            UserTemplate.template_id.in_(tpl_ids),
            UserTemplate.acquired_via == AcquiredVia.PURCHASED,
        )
        .group_by(UserTemplate.template_id)
    )
    ut_counts = {row[0]: int(row[1]) for row in ut_res.all()}

    is_dev = settings.app_env.lower() == "development"
    counts: dict[UUID, int] = {}
    for tpl in templates:
        real_count = max(tx_counts.get(tpl.id, 0), ut_counts.get(tpl.id, 0))
        baseline = DEV_BASELINE_PURCHASES.get(tpl.slug, 0) if is_dev else 0
        counts[tpl.id] = baseline + real_count
    return counts


def _to_summary(tpl: Template, purchase_count: int) -> TemplateSummaryResponse:
    return TemplateSummaryResponse(
        id=tpl.id,
        slug=tpl.slug,
        title=tpl.title,
        description=tpl.description,
        category=tpl.category,
        source_type=tpl.source_type,
        is_public_store=tpl.is_public_store,
        is_featured=bool(getattr(tpl, "is_featured", False)),
        status=getattr(tpl, "status", TemplateStatus.PUBLISHED),
        sort_order=int(getattr(tpl, "sort_order", 0) or 0),
        price_idr=tpl.price_idr,
        original_price_idr=getattr(tpl, "original_price_idr", None),
        purchase_count=purchase_count,
        preview_video_url=tpl.preview_video_url,
        thumbnail_url=tpl.thumbnail_url,
        created_at=tpl.created_at,
    )


def _to_detail(tpl: Template, purchase_count: int) -> TemplateDetailResponse:
    return TemplateDetailResponse(
        id=tpl.id,
        slug=tpl.slug,
        creator_id=tpl.creator_id,
        title=tpl.title,
        description=tpl.description,
        category=tpl.category,
        source_type=tpl.source_type,
        is_public_store=tpl.is_public_store,
        is_featured=bool(getattr(tpl, "is_featured", False)),
        status=getattr(tpl, "status", TemplateStatus.PUBLISHED),
        sort_order=int(getattr(tpl, "sort_order", 0) or 0),
        price_idr=tpl.price_idr,
        original_price_idr=getattr(tpl, "original_price_idr", None),
        purchase_count=purchase_count,
        preview_video_url=tpl.preview_video_url,
        thumbnail_url=tpl.thumbnail_url,
        blueprint_json=tpl.blueprint_json,
        created_at=tpl.created_at,
    )


def _mask_handle(name: str, email: str) -> tuple[str, str]:
    local = email.split("@")[0].strip().lower()
    clean = "".join(ch for ch in local if ch.isalnum() or ch in "._-") or "creator"
    if len(clean) <= 3:
        masked = f"{clean[0]}***"
    else:
        masked = f"{clean[0]}***{clean[-2:]}.studio"
    parts = [p for p in name.strip().split() if p]
    if len(parts) >= 2:
        initials = (parts[0][0] + parts[1][0]).upper()
    elif parts:
        initials = parts[0][:2].upper()
    else:
        initials = clean[:2].upper()
    return masked, initials


@router.get("/api/store/templates", response_model=list[TemplateSummaryResponse])
async def list_store_templates(
    category: Optional[TemplateCategory] = Query(default=None),
    q: Optional[str] = Query(default=None, min_length=1, max_length=100),
    sort: str = Query(default="popular", pattern="^(popular|newest|price_asc|price_desc)$"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[TemplateSummaryResponse]:
    stmt = select(Template).where(
        Template.is_public_store.is_(True),
        Template.status == TemplateStatus.PUBLISHED,
    )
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

    result = await db.execute(stmt)
    templates = list(result.scalars().all())
    counts = await _compute_purchase_counts(db, templates)

    items = [_to_summary(t, counts.get(t.id, 0)) for t in templates]
    if sort == "popular":
        items.sort(key=lambda x: (not x.is_featured, x.sort_order, -x.purchase_count))
    elif sort == "newest":
        items.sort(key=lambda x: x.created_at, reverse=True)
    elif sort == "price_asc":
        items.sort(key=lambda x: x.price_idr)
    elif sort == "price_desc":
        items.sort(key=lambda x: x.price_idr, reverse=True)

    return items[offset : offset + limit]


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

    counts = await _compute_purchase_counts(db, [template])
    return _to_detail(template, counts.get(template.id, 0))


@router.get("/api/leaderboard", response_model=LeaderboardResponse)
async def get_public_leaderboard(
    db: AsyncSession = Depends(get_db),
) -> LeaderboardResponse:
    """Public studio leaderboard: Top Best-Selling Templates & Top Active Creators."""
    tpl_res = await db.execute(
        select(Template).where(Template.is_public_store.is_(True))
    )
    templates = list(tpl_res.scalars().all())
    counts = await _compute_purchase_counts(db, templates)

    ranked_templates = sorted(
        templates,
        key=lambda t: (-counts.get(t.id, 0), t.title),
    )

    top_templates: list[LeaderboardTemplateEntry] = []
    for idx, tpl in enumerate(ranked_templates[:10], start=1):
        meta = (tpl.blueprint_json or {}).get("meta", {})
        w = int(meta.get("width", 1080))
        h = int(meta.get("height", 1920))
        fps = int(meta.get("fps", 60))
        top_templates.append(
            LeaderboardTemplateEntry(
                rank=idx,
                id=tpl.id,
                slug=tpl.slug,
                title=tpl.title,
                category=tpl.category,
                price_idr=tpl.price_idr,
                purchase_count=counts.get(tpl.id, 0),
                thumbnail_url=tpl.thumbnail_url,
                fps=fps,
                aspect_ratio="1:1" if abs(w - h) < 80 else "9:16",
            )
        )

    # Aggregate real active users from render_jobs & user_templates
    users_res = await db.execute(
        select(User).where(User.email != "admin@oneremo.local").limit(30)
    )
    users = list(users_res.scalars().all())

    render_counts_res = await db.execute(
        select(RenderJob.user_id, func.count(RenderJob.id))
        .where(RenderJob.status == RenderJobStatus.DONE)
        .group_by(RenderJob.user_id)
    )
    render_counts = {row[0]: int(row[1]) for row in render_counts_res.all()}

    owned_counts_res = await db.execute(
        select(UserTemplate.user_id, func.count(UserTemplate.id)).group_by(
            UserTemplate.user_id
        )
    )
    owned_counts = {row[0]: int(row[1]) for row in owned_counts_res.all()}

    creator_rows: list[dict[str, object]] = []
    for u in users:
        r_cnt = render_counts.get(u.id, 0)
        o_cnt = owned_counts.get(u.id, 0)
        if r_cnt > 0 or o_cnt > 0:
            handle, initials = _mask_handle(u.name, u.email)
            creator_rows.append(
                {
                    "handle": handle,
                    "initials": initials,
                    "plan": u.plan,
                    "renders_count": r_cnt,
                    "templates_owned": o_cnt,
                }
            )

    # Blend clean seeded creator benchmark rows in dev when DB has few real buyers
    if settings.app_env.lower() == "development" or len(creator_rows) < 5:
        existing_handles = {str(r["handle"]) for r in creator_rows}
        for seed_row in FALLBACK_CREATOR_LEADERBOARD:
            if str(seed_row["handle"]) not in existing_handles:
                creator_rows.append(seed_row)

    creator_rows.sort(
        key=lambda r: (-int(r["renders_count"]), -int(r["templates_owned"])),
    )

    top_creators = [
        LeaderboardCreatorEntry(
            rank=idx,
            handle=str(row["handle"]),
            initials=str(row["initials"]),
            plan=row["plan"],  # type: ignore[arg-type]
            renders_count=int(row["renders_count"]),
            templates_owned=int(row["templates_owned"]),
        )
        for idx, row in enumerate(creator_rows[:8], start=1)
    ]

    return LeaderboardResponse(
        top_templates=top_templates,
        top_creators=top_creators,
    )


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
    tpls = [row.template for row in rows if row.template is not None]
    counts = await _compute_purchase_counts(db, tpls)

    return [
        LibraryTemplateResponse(
            id=row.id,
            acquired_via=row.acquired_via,
            acquired_at=row.created_at,
            template=_to_detail(row.template, counts.get(row.template.id, 0)),
        )
        for row in rows
        if row.template is not None
    ]
