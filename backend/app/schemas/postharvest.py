from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PostHarvestLotCreate(BaseModel):
    harvest_batch_id: UUID
    lot_code: str = Field(..., min_length=1, max_length=80)
    storage_location: Optional[str] = Field(None, max_length=255)
    status: str = Field(default="stored", max_length=30)
    quantity: Optional[float] = Field(None, ge=0)
    unit: str = Field(default="kg", max_length=20)
    received_date: Optional[date] = None
    notes: Optional[str] = None


class PostHarvestLotUpdate(BaseModel):
    lot_code: Optional[str] = Field(None, min_length=1, max_length=80)
    storage_location: Optional[str] = Field(None, max_length=255)
    status: Optional[str] = Field(None, max_length=30)
    quantity: Optional[float] = Field(None, ge=0)
    unit: Optional[str] = Field(None, max_length=20)
    received_date: Optional[date] = None
    notes: Optional[str] = None


class PostHarvestLotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    organization_id: UUID
    harvest_batch_id: UUID
    lot_code: str
    storage_location: Optional[str] = None
    status: str
    quantity: Optional[float] = None
    unit: str
    received_date: Optional[date] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class QualityAssessmentCreate(BaseModel):
    assessed_date: date
    grade: Optional[str] = Field(None, max_length=30)
    moisture_pct: Optional[float] = None
    defects_pct: Optional[float] = None
    temperature_c: Optional[float] = None
    status: str = Field(default="pending", max_length=30)
    notes: Optional[str] = None


class QualityAssessmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    postharvest_lot_id: UUID
    assessed_date: date
    grade: Optional[str] = None
    moisture_pct: Optional[float] = None
    defects_pct: Optional[float] = None
    temperature_c: Optional[float] = None
    status: str
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

class StorageReadingCreate(BaseModel):
    recorded_at: datetime
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    location: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = Field(None, max_length=500)

class StorageReadingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    postharvest_lot_id: UUID
    recorded_at: datetime
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    location: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
