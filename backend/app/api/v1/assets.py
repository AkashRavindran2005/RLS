from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api import deps
from app.models.asset import Asset
from app.schemas.asset import AssetCreate, AssetUpdate, AssetResponse
from app.core.rbac import require_role
from app.models.user import User
from app.models.audit_log import AuditLog

router = APIRouter()

@router.get("/", response_model=list[AssetResponse])
async def read_assets(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("viewer")),
    skip: int = 0,
    limit: int = 100,
) -> Any:
    result = await db.execute(select(Asset).offset(skip).limit(limit))
    return result.scalars().all()

@router.post("/", response_model=AssetResponse, status_code=status.HTTP_201_CREATED)
async def create_asset(
    *,
    db: AsyncSession = Depends(deps.get_db),
    asset_in: AssetCreate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    asset = Asset(
        **asset_in.model_dump(),
        organization_id=current_user.organization_id,
        created_by=current_user.id
    )
    db.add(asset)
    await db.commit()
    await db.refresh(asset)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="CREATE",
        resource_type="asset",
        resource_id=asset.id,
        new_values=asset_in.model_dump(mode="json"),
        ip_address="127.0.0.1" # In a real app, get from request
    )
    db.add(audit)
    await db.commit()
    
    return asset

@router.get("/{asset_id}", response_model=AssetResponse)
async def read_asset(
    *,
    db: AsyncSession = Depends(deps.get_db),
    asset_id: str,
    current_user: User = Depends(require_role("viewer")),
) -> Any:
    result = await db.execute(select(Asset).where(Asset.id == asset_id))
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset

@router.put("/{asset_id}", response_model=AssetResponse)
async def update_asset(
    *,
    db: AsyncSession = Depends(deps.get_db),
    asset_id: str,
    asset_in: AssetUpdate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    result = await db.execute(select(Asset).where(Asset.id == asset_id))
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    old_values = {k: getattr(asset, k) for k in asset_in.model_dump(exclude_unset=True).keys()}
    
    for field, value in asset_in.model_dump(exclude_unset=True).items():
        setattr(asset, field, value)
        
    db.add(asset)
    await db.commit()
    await db.refresh(asset)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="UPDATE",
        resource_type="asset",
        resource_id=asset.id,
        old_values=old_values,
        new_values=asset_in.model_dump(exclude_unset=True, mode="json"),
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return asset

@router.delete("/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_asset(
    *,
    db: AsyncSession = Depends(deps.get_db),
    asset_id: str,
    current_user: User = Depends(require_role("org_admin")),
) -> None:
    result = await db.execute(select(Asset).where(Asset.id == asset_id))
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
        
    await db.delete(asset)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="DELETE",
        resource_type="asset",
        resource_id=asset.id,
        old_values={"id": str(asset.id), "name": asset.name},
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return None
