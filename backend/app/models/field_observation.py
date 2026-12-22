import uuid
from datetime import date
from typing import Optional

from sqlalchemy import String, Date, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.models.base import UUIDMixin, TimestampMixin


class FieldObservation(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "field_observations"

    parcel_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False, index=True)
    observed_at: Mapped[date] = mapped_column(Date, nullable=False)
    observation_type: Mapped[str] = mapped_column(String(50), nullable=False, default="general")
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="info")
    notes: Mapped[str] = mapped_column(Text, nullable=False)
    observed_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
