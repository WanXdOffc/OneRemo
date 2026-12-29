"""Convenience re-export module for RBAC dependencies & Admin audit helpers."""

from app.core.deps import (
    bearer_scheme,
    get_current_user,
    log_admin_action,
    require_admin,
    require_premium_or_admin,
    require_premium_user,
    upsert_oauth_user,
)

__all__ = [
    "bearer_scheme",
    "get_current_user",
    "log_admin_action",
    "require_admin",
    "require_premium_or_admin",
    "require_premium_user",
    "upsert_oauth_user",
]
