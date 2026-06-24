from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api import deps
from app.models.finding import Finding
from app.schemas.finding import FindingCreate, FindingUpdate, FindingResponse
from app.core.rbac import require_role
from app.models.user import User
from app.models.audit_log import AuditLog

router = APIRouter()

@router.get("/", response_model=list[FindingResponse])
async def read_findings(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("viewer")),
    skip: int = 0,
    limit: int = 100,
) -> Any:
    result = await db.execute(select(Finding).offset(skip).limit(limit))
    return result.scalars().all()

@router.post("/", response_model=FindingResponse, status_code=status.HTTP_201_CREATED)
async def create_finding(
    *,
    db: AsyncSession = Depends(deps.get_db),
    finding_in: FindingCreate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    finding = Finding(
        **finding_in.model_dump(),
        organization_id=current_user.organization_id
    )
    db.add(finding)
    await db.commit()
    await db.refresh(finding)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="CREATE",
        resource_type="finding",
        resource_id=finding.id,
        new_values=finding_in.model_dump(mode="json"),
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return finding

@router.get("/{finding_id}", response_model=FindingResponse)
async def read_finding(
    *,
    db: AsyncSession = Depends(deps.get_db),
    finding_id: str,
    current_user: User = Depends(require_role("viewer")),
) -> Any:
    result = await db.execute(select(Finding).where(Finding.id == finding_id))
    finding = result.scalar_one_or_none()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    return finding

@router.put("/{finding_id}", response_model=FindingResponse)
async def update_finding(
    *,
    db: AsyncSession = Depends(deps.get_db),
    finding_id: str,
    finding_in: FindingUpdate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    result = await db.execute(select(Finding).where(Finding.id == finding_id))
    finding = result.scalar_one_or_none()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    
    old_values = {k: getattr(finding, k) for k in finding_in.model_dump(exclude_unset=True).keys()}
    
    for field, value in finding_in.model_dump(exclude_unset=True).items():
        setattr(finding, field, value)
        
    db.add(finding)
    await db.commit()
    await db.refresh(finding)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="UPDATE",
        resource_type="finding",
        resource_id=finding.id,
        old_values=old_values,
        new_values=finding_in.model_dump(exclude_unset=True, mode="json"),
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return finding

@router.delete("/{finding_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_finding(
    *,
    db: AsyncSession = Depends(deps.get_db),
    finding_id: str,
    current_user: User = Depends(require_role("org_admin")),
) -> None:
    result = await db.execute(select(Finding).where(Finding.id == finding_id))
    finding = result.scalar_one_or_none()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
        
    await db.delete(finding)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="DELETE",
        resource_type="finding",
        resource_id=finding.id,
        old_values={"id": str(finding.id)},
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return None
