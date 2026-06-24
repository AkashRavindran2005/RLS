"""Scan Pydantic schemas."""

import uuid
from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class ScanCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    scan_type: str = Field(..., min_length=1, max_length=100)


class ScanUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    status: str | None = Field(None, pattern=r"^(pending|running|completed|failed)$")
    results_summary: dict[str, Any] | None = None


class ScanResponse(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    name: str
    scan_type: str
    status: str
    created_by: uuid.UUID | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    results_summary: dict[str, Any] | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ScanListResponse(BaseModel):
    items: list[ScanResponse]
    total: int
