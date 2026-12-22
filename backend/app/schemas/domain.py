from datetime import datetime, date
from typing import Optional, Any
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class OrganizationCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    slug: str = Field(..., min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class OrganizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class FarmCreate(BaseModel):
    organization_id: UUID
    name: str = Field(..., min_length=1, max_length=255)
    location: Optional[str] = Field(None, max_length=255)
    province: Optional[str] = Field(None, max_length=100)
    area_ha: Optional[float] = Field(None, ge=0)
    description: Optional[str] = None


class FarmResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organization_id: UUID
    name: str
    location: Optional[str] = None
    province: Optional[str] = None
    area_ha: Optional[float] = None
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ParcelCreate(BaseModel):
    farm_id: UUID
    name: str = Field(..., min_length=1, max_length=255)
    area_ha: Optional[float] = Field(None, ge=0)
    soil_type: Optional[str] = Field(None, max_length=100)
    # Optional GeoJSON geometry object (e.g. {"type":"Polygon","coordinates":[...]})
    geometry: Optional[dict[str, Any]] = None


class ParcelUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    area_ha: Optional[float] = Field(None, ge=0)
    soil_type: Optional[str] = Field(None, max_length=100)
    geometry: Optional[dict[str, Any]] = None


class ParcelResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    farm_id: UUID
    name: str
    area_ha: Optional[float] = None
    soil_type: Optional[str] = None
    geometry: Optional[dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime
