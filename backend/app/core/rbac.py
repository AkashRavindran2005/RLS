"""Role-based access control (RBAC) dependency factories."""

from __future__ import annotations

from fastapi import Depends, HTTPException, status

from app.models.user import User
from app.models.user_role import RoleEnum

# Hierarchy: super_admin (4) > org_admin (3) > analyst (2) > viewer (1)
_ROLE_HIERARCHY: dict[str, int] = {
    RoleEnum.super_admin.value: 4,
    RoleEnum.org_admin.value: 3,
    RoleEnum.analyst.value: 2,
    RoleEnum.viewer.value: 1,
}


def get_role_level(role: str) -> int:
    return _ROLE_HIERARCHY.get(role, 0)


class RoleRequired:
    """FastAPI dependency that enforces a minimum role level.

    Usage::

        @router.get("/admin-only", dependencies=[Depends(RoleRequired("org_admin"))])
        async def admin_endpoint(): ...

    Or inject the user::

        @router.get("/admin-only")
        async def admin_endpoint(user: User = Depends(RoleRequired("org_admin"))):
            ...
    """

    def __init__(self, minimum_role: str):
        self.minimum_level = get_role_level(minimum_role)
        self.minimum_role = minimum_role

    async def __call__(self, current_user: User = Depends()) -> User:
        # Avoid circular import — the actual dependency is wired in deps.py
        from app.api.deps import get_current_active_user

        # This class is used via Depends(RoleRequired(...)), but we need
        # the actual user from the request. FastAPI can't resolve nested
        # Depends on __init__-time params, so we use a workaround: the
        # router should use require_role() helper instead.
        raise NotImplementedError(
            "Use require_role() factory from app.core.rbac instead"
        )


def require_role(minimum_role: str):
    """Return a dependency that checks the user's role meets the minimum."""

    min_level = get_role_level(minimum_role)

    # We import here to avoid circular dep
    from app.api.deps import get_current_active_user

    async def _check(current_user: User = Depends(get_current_active_user)) -> User:
        from app.core.tenant import user_role_ctx
        from fastapi import HTTPException, status
        
        # Super admin always has access
        if current_user.is_superadmin:
            return current_user
            
        role = user_role_ctx.get()
        if not role or not check_role_access(role, minimum_role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{minimum_role}' or higher required",
            )
        return current_user

    return _check


def check_role_access(user_role: str, minimum_role: str) -> bool:
    """Pure function: does user_role meet the minimum_role threshold?"""
    return get_role_level(user_role) >= get_role_level(minimum_role)


def enforce_role(user_role: str, minimum_role: str) -> None:
    """Raise 403 if the user's role is below the required minimum."""
    if not check_role_access(user_role, minimum_role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{minimum_role}' or higher required",
        )
