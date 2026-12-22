from datetime import date, datetime
from typing import Optional, Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class FieldObservationCreate(BaseModel):
    parcel_id: UUID
    observed_at: date
    observation_type: str = Field(default="general", max_length=50)
    severity: str = Field(default="info", max_length=20)
    notes: str = Field(..., min_length=1)


class FieldObservationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    parcel_id: UUID
    observed_at: date
    observation_type: str
    severity: str
    notes: str
    observed_by_user_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime


class SatelliteObservationCreate(BaseModel):
    parcel_id: UUID
    provider: str = Field(default="sample", max_length=50)
    source_reference: Optional[str] = Field(None, max_length=255)
    acquisition_date: date
    cloud_coverage: Optional[float] = Field(None, ge=0, le=100)
    spatial_resolution_m: Optional[float] = Field(None, ge=0)
    ndvi: Optional[float] = None
    ndmi: Optional[float] = None
    evi: Optional[float] = None
    raw_bands: Optional[dict[str, Any]] = None
    quality_metadata: Optional[dict[str, Any]] = None


class SatelliteObservationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    parcel_id: UUID
    provider: str
    source_reference: Optional[str] = None
    acquisition_date: date
    processing_date: Optional[datetime] = None
    cloud_coverage: Optional[float] = None
    spatial_resolution_m: Optional[float] = None
    ndvi: Optional[float] = None
    ndmi: Optional[float] = None
    evi: Optional[float] = None
    raw_bands: Optional[dict[str, Any]] = None
    quality_metadata: Optional[dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime


class ClimateObservationCreate(BaseModel):
    parcel_id: UUID
    provider: str = Field(default="sample", max_length=50)
    source_reference: Optional[str] = Field(None, max_length=255)
    observation_date: date
    temp_min_c: Optional[float] = None
    temp_max_c: Optional[float] = None
    precipitation_mm: Optional[float] = Field(None, ge=0)
    humidity_pct: Optional[float] = Field(None, ge=0, le=100)
    wind_speed_ms: Optional[float] = Field(None, ge=0)
    raw_payload: Optional[dict[str, Any]] = None


class ClimateObservationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    parcel_id: UUID
    provider: str
    source_reference: Optional[str] = None
    observation_date: date
    temp_min_c: Optional[float] = None
    temp_max_c: Optional[float] = None
    precipitation_mm: Optional[float] = None
    humidity_pct: Optional[float] = None
    wind_speed_ms: Optional[float] = None
    raw_payload: Optional[dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime
