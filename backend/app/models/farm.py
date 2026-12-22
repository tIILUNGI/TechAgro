import uuid
from typing import Optional
from sqlalchemy import String, ForeignKey, Text, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.db import Base
from app.models.base import UUIDMixin, TimestampMixin


class Farm(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "farms"

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    location: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    province: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    area_ha: Mapped[Optional[float]] = mapped_column(Numeric(12, 2), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    organization: Mapped["Organization"] = relationship(back_populates="farms")
    parcels: Mapped[list["Parcel"]] = relationship(back_populates="farm", cascade="all, delete-orphan")
