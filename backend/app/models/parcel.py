import uuid
from typing import Optional
from sqlalchemy import String, ForeignKey, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from geoalchemy2 import Geometry
from app.core.db import Base
from app.models.base import UUIDMixin, TimestampMixin


class Parcel(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "parcels"

    farm_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("farms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    area_ha: Mapped[Optional[float]] = mapped_column(Numeric(12, 2), nullable=True)
    soil_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    # Prepared for PostGIS geometry (WGS84). Accepts Polygon/MultiPolygon.
    geometry: Mapped[Optional[str]] = mapped_column(Geometry(geometry_type="GEOMETRY", srid=4326), nullable=True)

    farm: Mapped["Farm"] = relationship(back_populates="parcels")
    crop_cycles: Mapped[list["CropCycle"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")
