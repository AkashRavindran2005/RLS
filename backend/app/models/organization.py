"""Organization model."""

from __future__ import annotations

import uuid

from sqlalchemy import Boolean, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Organization(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true", nullable=False)

    # Relationships
    users: Mapped[list["User"]] = relationship("User", back_populates="organization", lazy="selectin")
    assets: Mapped[list["Asset"]] = relationship("Asset", back_populates="organization", lazy="selectin")
    scans: Mapped[list["Scan"]] = relationship("Scan", back_populates="organization", lazy="selectin")
    vulnerabilities: Mapped[list["Vulnerability"]] = relationship("Vulnerability", back_populates="organization", lazy="selectin")
    findings: Mapped[list["Finding"]] = relationship("Finding", back_populates="organization", lazy="selectin")
    audit_logs: Mapped[list["AuditLog"]] = relationship("AuditLog", back_populates="organization", lazy="selectin")

    def __repr__(self) -> str:
        return f"<Organization {self.slug}>"
