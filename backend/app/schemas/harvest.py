from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class HarvestBatchCreate(BaseModel):
    parcel_id: UUID
    crop_cycle_id: Optional[UUID] = None
    batch_code: str = Field(..., min_length=1, max_length=80)
    harvest_date: date
    quantity: Optional[float] = Field(None, ge=0)
    unit: str = Field(default="kg", max_length=20)
    status: str = Field(default="planned", max_length=30)
    destination: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None


class HarvestBatchUpdate(BaseModel):
    crop_cycle_id: Optional[UUID] = None
    batch_code: Optional[str] = Field(None, min_length=1, max_length=80)
    harvest_date: Optional[date] = None
    quantity: Optional[float] = Field(None, ge=0)
    unit: Optional[str] = Field(None, max_length=20)
    status: Optional[str] = Field(None, max_length=30)
    destination: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None


class HarvestBatchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organization_id: UUID
    parcel_id: UUID
    crop_cycle_id: Optional[UUID] = None
    batch_code: str
    harvest_date: date
    quantity: Optional[float] = None
    unit: str
    status: str
    destination: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

class HarvestEventCreate(BaseModel):
    event_type: str = Field(..., min_length=1, max_length=50)
    event_time: datetime
    location: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None


class HarvestEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    harvest_batch_id: UUID
    event_type: str
    event_time: datetime
    location: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
