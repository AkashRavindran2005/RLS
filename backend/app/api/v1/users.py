"""User management endpoints (org_admin+)."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import create_audit_log, get_current_active_user, get_db, get_user_role
from app.core.rbac import enforce_role
from app.core.security import hash_password
from app.models.user import User
from app.models.user_role import RoleEnum, UserRole
from app.schemas.user import UserCreate, UserListResponse, UserResponse, UserUpdate

router = APIRouter()


def _user_to_response(user: User) -> UserResponse:
    role = None
    if user.is_superadmin:
        role = "super_admin"
    elif user.roles:
        from app.core.rbac import get_role_level
        best = max(user.roles, key=lambda r: get_role_level(r.role.value))
        role = best.role.value
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        organization_id=user.organization_id,
        is_active=user.is_active,
        is_superadmin=user.is_superadmin,
        role=role,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


@router.get("", response_model=UserListResponse)
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)
    enforce_role(role, "org_admin")

    if role == "super_admin":
        count_q = select(func.count()).select_from(User)
        items_q = select(User).offset(skip).limit(limit)
    else:
        count_q = select(func.count()).select_from(User).where(
            User.organization_id == current_user.organization_id
        )
        items_q = select(User).where(
            User.organization_id == current_user.organization_id
        ).offset(skip).limit(limit)

    total = (await db.execute(count_q)).scalar() or 0
    items = (await db.execute(items_q)).scalars().all()

    return UserListResponse(
        items=[_user_to_response(u) for u in items],
        total=total,
    )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)
    enforce_role(role, "org_admin")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    if role != "super_admin" and user.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    return _user_to_response(user)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    body: UserCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)
    enforce_role(role, "org_admin")

    # Check email uniqueness
    existing = await db.execute(select(User).where(User.email == body.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        organization_id=current_user.organization_id,
        email=body.email,
        hashed_password=hash_password(body.password),
        full_name=body.full_name,
    )
    db.add(user)
    await db.flush()

    # Assign role
    user_role = UserRole(
        user_id=user.id,
        organization_id=current_user.organization_id,
        role=RoleEnum(body.role),
    )
    db.add(user_role)
    await db.flush()

    # Refresh to get relationships
    await db.refresh(user, ["roles"])

    await create_audit_log(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="create",
        resource_type="user",
        resource_id=str(user.id),
        new_values={"email": body.email, "full_name": body.full_name, "role": body.role},
        ip_address=request.client.host if request.client else None,
    )

    return _user_to_response(user)


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: uuid.UUID,
    body: UserUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)
    enforce_role(role, "org_admin")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    if role != "super_admin" and user.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    old_values = {"full_name": user.full_name, "is_active": user.is_active}
    update_data = body.model_dump(exclude_unset=True)

    # Handle role update separately
    new_role = update_data.pop("role", None)

    for key, value in update_data.items():
        setattr(user, key, value)

    if new_role:
        role_result = await db.execute(
            select(UserRole).where(
                UserRole.user_id == user.id,
                UserRole.organization_id == user.organization_id,
            )
        )
        existing_role = role_result.scalar_one_or_none()
        if existing_role:
            existing_role.role = RoleEnum(new_role)
        else:
            new_user_role = UserRole(
                user_id=user.id,
                organization_id=user.organization_id,
                role=RoleEnum(new_role),
            )
            db.add(new_user_role)

    await db.flush()
    await db.refresh(user, ["roles"])

    await create_audit_log(
        db,
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="update",
        resource_type="user",
        resource_id=str(user.id),
        old_values=old_values,
        new_values={**update_data, **({"role": new_role} if new_role else {})},
        ip_address=request.client.host if request.client else None,
    )

    return _user_to_response(user)
