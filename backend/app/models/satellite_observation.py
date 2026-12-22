import uuid
from datetime import date, datetime
from typing import Optional

from sqlalchemy import String, Date, DateTime, Float, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.models.base import UUIDMixin, TimestampMixin


class SatelliteObservation(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "satellite_observations"

    parcel_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(50), nullable=False, default="sample")
    source_reference: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    acquisition_date: Mapped[date] = mapped_column(Date, nullable=False)
    processing_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    cloud_coverage: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    spatial_resolution_m: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ndvi: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ndmi: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    evi: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    raw_bands: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    quality_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
