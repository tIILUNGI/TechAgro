import uuid
from datetime import date
from typing import Optional

from sqlalchemy import String, Date, ForeignKey, Numeric, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.models.base import UUIDMixin, TimestampMixin


class PostHarvestLot(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "postharvest_lots"

    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    harvest_batch_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("harvest_batches.id", ondelete="CASCADE"), nullable=False, index=True)
    lot_code: Mapped[str] = mapped_column(String(80), nullable=False)
    storage_location: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="stored")  # received, stored, processing, shipped, rejected
    quantity: Mapped[Optional[float]] = mapped_column(Numeric(12, 2), nullable=True)
    unit: Mapped[str] = mapped_column(String(20), nullable=False, default="kg")
    received_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class QualityAssessment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "quality_assessments"

    postharvest_lot_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("postharvest_lots.id", ondelete="CASCADE"), nullable=False, index=True)
    assessed_date: Mapped[date] = mapped_column(Date, nullable=False)
    grade: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)  # A,B,C / aprovado/reprovado
    moisture_pct: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    defects_pct: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    temperature_c: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="pending")  # pending, passed, failed
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
