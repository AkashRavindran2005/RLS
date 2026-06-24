from typing import Any
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.api import deps
from app.models.asset import Asset
from app.models.scan import Scan
from app.models.vulnerability import Vulnerability
from app.models.finding import Finding
from app.schemas.report import DashboardStats, SeverityDistribution, VulnerabilityTrend
from app.core.rbac import require_role
from app.models.user import User
from datetime import datetime, timedelta, timezone

router = APIRouter()

@router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("viewer")),
) -> Any:
    total_assets = await db.execute(select(func.count(Asset.id)))
    active_scans = await db.execute(select(func.count(Scan.id)).where(Scan.status == "running"))
    open_vulnerabilities = await db.execute(select(func.count(Vulnerability.id)).where(Vulnerability.status == "open"))
    
    # Critical findings
    critical_query = select(func.count(Finding.id)).join(Vulnerability).where(
        Finding.status == "open",
        Vulnerability.severity == "critical"
    )
    critical_findings = await db.execute(critical_query)
    
    return DashboardStats(
        total_assets=total_assets.scalar() or 0,
        active_scans=active_scans.scalar() or 0,
        open_vulnerabilities=open_vulnerabilities.scalar() or 0,
        critical_findings=critical_findings.scalar() or 0
    )

@router.get("/severity_distribution", response_model=list[SeverityDistribution])
async def get_severity_distribution(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("viewer")),
) -> Any:
    query = select(
        Vulnerability.severity,
        func.count(Vulnerability.id).label("count")
    ).group_by(Vulnerability.severity)
    
    result = await db.execute(query)
    distribution = []
    for row in result.all():
        distribution.append(SeverityDistribution(
            severity=row.severity,
            count=row.count
        ))
        
    return distribution

@router.get("/vulnerability-trend", response_model=list[VulnerabilityTrend])
async def get_vulnerability_trends(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(require_role("viewer")),
) -> Any:
    # A simple implementation returning counts grouped by date (created_at)
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    
    # Depending on DB dialect (PostgreSQL here), truncating to date:
    query = select(
        func.date_trunc('day', Vulnerability.created_at).label('date'),
        func.count(Vulnerability.id).label("count")
    ).where(
        Vulnerability.created_at >= thirty_days_ago
    ).group_by(
        func.date_trunc('day', Vulnerability.created_at)
    ).order_by(
        func.date_trunc('day', Vulnerability.created_at)
    )
    
    result = await db.execute(query)
    trends = []
    for row in result.all():
        trends.append(VulnerabilityTrend(
            date=row.date.strftime("%Y-%m-%d"),
            count=row.count
        ))
        
    return trends
