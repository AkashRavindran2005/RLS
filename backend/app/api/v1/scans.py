from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api import deps
from app.models.scan import Scan
from app.schemas.scan import ScanCreate, ScanUpdate, ScanResponse
from app.core.rbac import require_role
from app.models.user import User
from app.models.audit_log import AuditLog
from datetime import datetime, timezone

router = APIRouter()

@router.get("/", response_model=list[ScanResponse])
async def read_scans(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("viewer")),
    skip: int = 0,
    limit: int = 100,
) -> Any:
    result = await db.execute(select(Scan).offset(skip).limit(limit))
    return result.scalars().all()

@router.post("/", response_model=ScanResponse, status_code=status.HTTP_201_CREATED)
async def create_scan(
    *,
    db: AsyncSession = Depends(deps.get_db),
    scan_in: ScanCreate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    scan = Scan(
        **scan_in.model_dump(),
        organization_id=current_user.organization_id,
        created_by=current_user.id,
        status="pending",
        started_at=datetime.now(timezone.utc) if scan_in.status in ["running", "completed"] else None
    )
    db.add(scan)
    await db.commit()
    await db.refresh(scan)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="CREATE",
        resource_type="scan",
        resource_id=scan.id,
        new_values=scan_in.model_dump(mode="json"),
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return scan

@router.get("/{scan_id}", response_model=ScanResponse)
async def read_scan(
    *,
    db: AsyncSession = Depends(deps.get_db),
    scan_id: str,
    current_user: User = Depends(require_role("viewer")),
) -> Any:
    result = await db.execute(select(Scan).where(Scan.id == scan_id))
    scan = result.scalar_one_or_none()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return scan

@router.put("/{scan_id}", response_model=ScanResponse)
async def update_scan(
    *,
    db: AsyncSession = Depends(deps.get_db),
    scan_id: str,
    scan_in: ScanUpdate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    result = await db.execute(select(Scan).where(Scan.id == scan_id))
    scan = result.scalar_one_or_none()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    old_values = {k: getattr(scan, k) for k in scan_in.model_dump(exclude_unset=True).keys()}
    
    for field, value in scan_in.model_dump(exclude_unset=True).items():
        setattr(scan, field, value)
        
    if scan_in.status == "completed" and scan.completed_at is None:
        scan.completed_at = datetime.now(timezone.utc)
    elif scan_in.status == "running" and scan.started_at is None:
        scan.started_at = datetime.now(timezone.utc)
        
    db.add(scan)
    await db.commit()
    await db.refresh(scan)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="UPDATE",
        resource_type="scan",
        resource_id=scan.id,
        old_values=old_values,
        new_values=scan_in.model_dump(exclude_unset=True, mode="json"),
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return scan

@router.delete("/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_scan(
    *,
    db: AsyncSession = Depends(deps.get_db),
    scan_id: str,
    current_user: User = Depends(require_role("org_admin")),
) -> None:
    result = await db.execute(select(Scan).where(Scan.id == scan_id))
    scan = result.scalar_one_or_none()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
        
    await db.delete(scan)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="DELETE",
        resource_type="scan",
        resource_id=scan.id,
        old_values={"id": str(scan.id), "name": scan.name},
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return None
