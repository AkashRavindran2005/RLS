from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api import deps
from app.models.vulnerability import Vulnerability
from app.schemas.vulnerability import VulnerabilityCreate, VulnerabilityUpdate, VulnerabilityResponse
from app.core.rbac import require_role
from app.models.user import User
from app.models.audit_log import AuditLog

router = APIRouter()

@router.get("/", response_model=list[VulnerabilityResponse])
async def read_vulnerabilities(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("viewer")),
    skip: int = 0,
    limit: int = 100,
) -> Any:
    result = await db.execute(select(Vulnerability).offset(skip).limit(limit))
    return result.scalars().all()

@router.post("/", response_model=VulnerabilityResponse, status_code=status.HTTP_201_CREATED)
async def create_vulnerability(
    *,
    db: AsyncSession = Depends(deps.get_db),
    vulnerability_in: VulnerabilityCreate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    vulnerability = Vulnerability(
        **vulnerability_in.model_dump(),
        organization_id=current_user.organization_id,
        created_by=current_user.id
    )
    db.add(vulnerability)
    await db.commit()
    await db.refresh(vulnerability)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="CREATE",
        resource_type="vulnerability",
        resource_id=vulnerability.id,
        new_values=vulnerability_in.model_dump(mode="json"),
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return vulnerability

@router.get("/{vulnerability_id}", response_model=VulnerabilityResponse)
async def read_vulnerability(
    *,
    db: AsyncSession = Depends(deps.get_db),
    vulnerability_id: str,
    current_user: User = Depends(require_role("viewer")),
) -> Any:
    result = await db.execute(select(Vulnerability).where(Vulnerability.id == vulnerability_id))
    vulnerability = result.scalar_one_or_none()
    if not vulnerability:
        raise HTTPException(status_code=404, detail="Vulnerability not found")
    return vulnerability

@router.put("/{vulnerability_id}", response_model=VulnerabilityResponse)
async def update_vulnerability(
    *,
    db: AsyncSession = Depends(deps.get_db),
    vulnerability_id: str,
    vulnerability_in: VulnerabilityUpdate,
    current_user: User = Depends(require_role("analyst")),
) -> Any:
    result = await db.execute(select(Vulnerability).where(Vulnerability.id == vulnerability_id))
    vulnerability = result.scalar_one_or_none()
    if not vulnerability:
        raise HTTPException(status_code=404, detail="Vulnerability not found")
    
    old_values = {k: getattr(vulnerability, k) for k in vulnerability_in.model_dump(exclude_unset=True).keys()}
    
    for field, value in vulnerability_in.model_dump(exclude_unset=True).items():
        setattr(vulnerability, field, value)
        
    db.add(vulnerability)
    await db.commit()
    await db.refresh(vulnerability)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="UPDATE",
        resource_type="vulnerability",
        resource_id=vulnerability.id,
        old_values=old_values,
        new_values=vulnerability_in.model_dump(exclude_unset=True, mode="json"),
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return vulnerability

@router.delete("/{vulnerability_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vulnerability(
    *,
    db: AsyncSession = Depends(deps.get_db),
    vulnerability_id: str,
    current_user: User = Depends(require_role("org_admin")),
) -> None:
    result = await db.execute(select(Vulnerability).where(Vulnerability.id == vulnerability_id))
    vulnerability = result.scalar_one_or_none()
    if not vulnerability:
        raise HTTPException(status_code=404, detail="Vulnerability not found")
        
    await db.delete(vulnerability)
    
    # Audit log
    audit = AuditLog(
        organization_id=current_user.organization_id,
        user_id=current_user.id,
        action="DELETE",
        resource_type="vulnerability",
        resource_id=vulnerability.id,
        old_values={"id": str(vulnerability.id), "title": vulnerability.title},
        ip_address="127.0.0.1"
    )
    db.add(audit)
    await db.commit()
    
    return None
