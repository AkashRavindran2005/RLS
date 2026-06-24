"""Asset Pydantic schemas."""

import uuid
from datetime import datetime
from pydantic import BaseModel, Field


class AssetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    asset_type: str = Field(..., pattern=r"^(web_app|server|api|mobile_app)$")
    url_or_ip: str | None = None
    environment: str | None = None
    description: str | None = None


class AssetUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    asset_type: str | None = Field(None, pattern=r"^(web_app|server|api|mobile_app)$")
    url_or_ip: str | None = None
    environment: str | None = None
    description: str | None = None
    status: str | None = Field(None, pattern=r"^(active|inactive|decommissioned)$")


class AssetResponse(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    name: str
    asset_type: str
    url_or_ip: str | None = None
    environment: str | None = None
    description: str | None = None
    status: str
    created_by: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AssetListResponse(BaseModel):
    items: list[AssetResponse]
    total: int
