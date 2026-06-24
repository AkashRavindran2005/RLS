"""Report / dashboard Pydantic schemas."""

from datetime import datetime
from pydantic import BaseModel


class DashboardStats(BaseModel):
    total_assets: int
    active_scans: int
    open_vulnerabilities: int
    critical_findings: int


class SeverityDistribution(BaseModel):
    severity: str
    count: int


class VulnerabilityTrend(BaseModel):
    date: str
    count: int
