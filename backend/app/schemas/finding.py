"""Finding Pydantic schemas."""

import uuid
from datetime import datetime
from pydantic import BaseModel, Field


class FindingCreate(BaseModel):
    scan_id: uuid.UUID
    asset_id: uuid.UUID
    vulnerability_id: uuid.UUID
    status: str = Field(default="open", pattern=r"^(open|in_progress|resolved|false_positive)$")
    evidence: str | None = None
    remediation: str | None = None
    assigned_to: uuid.UUID | None = None


class FindingUpdate(BaseModel):
    status: str | None = Field(None, pattern=r"^(open|in_progress|resolved|false_positive)$")
    evidence: str | None = None
    remediation: str | None = None
    assigned_to: uuid.UUID | None = None


class FindingResponse(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    scan_id: uuid.UUID
    asset_id: uuid.UUID
    vulnerability_id: uuid.UUID
    status: str
    evidence: str | None = None
    remediation: str | None = None
    assigned_to: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class FindingListResponse(BaseModel):
    items: list[FindingResponse]
    total: int
