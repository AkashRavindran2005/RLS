from typing import Any
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api import deps
from app.models.audit_log import AuditLog
from app.core.rbac import require_role
from app.models.user import User

router = APIRouter()

@router.get("/")
async def read_audit_logs(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("org_admin")),
    skip: int = 0,
    limit: int = 100,
    action: str | None = None,
    resource_type: str | None = None,
) -> Any:
    query = select(AuditLog)
    
    if action:
        query = query.where(AuditLog.action == action)
    if resource_type:
        query = query.where(AuditLog.resource_type == resource_type)
        
    query = query.order_by(AuditLog.created_at.desc()).offset(skip).limit(limit)
    
    result = await db.execute(query)
    logs = result.scalars().all()
    
    # We return dictionaries so we don't have to define a full Pydantic schema just for the audit log if we don't want to,
    # but normally we'd return a list of AuditLogResponse.
    return [
        {
            "id": log.id,
            "organization_id": log.organization_id,
            "user_id": log.user_id,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "old_values": log.old_values,
            "new_values": log.new_values,
            "ip_address": log.ip_address,
            "created_at": log.created_at,
        }
        for log in logs
    ]
