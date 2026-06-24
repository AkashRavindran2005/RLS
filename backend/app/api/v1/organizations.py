"""Organization CRUD endpoints."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import create_audit_log, get_current_active_user, get_db, get_user_role
from app.core.rbac import enforce_role
from app.models.organization import Organization
from app.models.user import User
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationListResponse,
    OrganizationResponse,
    OrganizationUpdate,
)

router = APIRouter()


@router.get("", response_model=OrganizationListResponse)
async def list_organizations(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)

    if role == "super_admin":
        count_q = select(func.count()).select_from(Organization)
        items_q = select(Organization).offset(skip).limit(limit)
    else:
        count_q = select(func.count()).select_from(Organization).where(
            Organization.id == current_user.organization_id
        )
        items_q = select(Organization).where(
            Organization.id == current_user.organization_id
        ).offset(skip).limit(limit)

    total = (await db.execute(count_q)).scalar() or 0
    items = (await db.execute(items_q)).scalars().all()

    return OrganizationListResponse(
        items=[OrganizationResponse.model_validate(o) for o in items],
        total=total,
    )


@router.get("/{org_id}", response_model=OrganizationResponse)
async def get_organization(
    org_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status_code=404, detail="Organization not found")

    if role != "super_admin" and org.id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Access denied")

    return OrganizationResponse.model_validate(org)


@router.post("", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED)
async def create_organization(
    body: OrganizationCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)
    enforce_role(role, "super_admin")

    existing = await db.execute(
        select(Organization).where(Organization.slug == body.slug)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Slug already taken")

    org = Organization(**body.model_dump())
    db.add(org)
    await db.flush()

    await create_audit_log(
        db,
        organization_id=org.id,
        user_id=current_user.id,
        action="create",
        resource_type="organization",
        resource_id=str(org.id),
        new_values=body.model_dump(),
        ip_address=request.client.host if request.client else None,
    )

    return OrganizationResponse.model_validate(org)


@router.put("/{org_id}", response_model=OrganizationResponse)
async def update_organization(
    org_id: uuid.UUID,
    body: OrganizationUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)

    # org_admin can update own org, super_admin can update any
    if role == "super_admin":
        pass
    elif role == "org_admin" and org_id == current_user.organization_id:
        pass
    else:
        raise HTTPException(status_code=403, detail="Access denied")

    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status_code=404, detail="Organization not found")

    old_values = {"name": org.name, "description": org.description, "is_active": org.is_active}
    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(org, key, value)

    await db.flush()

    await create_audit_log(
        db,
        organization_id=org.id,
        user_id=current_user.id,
        action="update",
        resource_type="organization",
        resource_id=str(org.id),
        old_values=old_values,
        new_values=update_data,
        ip_address=request.client.host if request.client else None,
    )

    return OrganizationResponse.model_validate(org)


@router.delete("/{org_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_organization(
    org_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    role = get_user_role(current_user)
    enforce_role(role, "super_admin")

    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status_code=404, detail="Organization not found")

    await create_audit_log(
        db,
        organization_id=org.id,
        user_id=current_user.id,
        action="delete",
        resource_type="organization",
        resource_id=str(org.id),
        old_values={"name": org.name, "slug": org.slug},
        ip_address=request.client.host if request.client else None,
    )

    await db.delete(org)
    await db.flush()
