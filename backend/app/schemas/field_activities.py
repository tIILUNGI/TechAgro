from datetime import datetime, date
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class FieldActivityCreate(BaseModel):
    parcel_id: UUID
    crop_cycle_id: Optional[UUID] = None
    activity_type: str = Field(default="general", max_length=50)
    title: str = Field(..., min_length=1, max_length=200)
    status: str = Field(default="planned", max_length=30)
    scheduled_date: Optional[date] = None
    notes: Optional[str] = None


class FieldActivityUpdate(BaseModel):
    activity_type: Optional[str] = Field(None, max_length=50)
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    status: Optional[str] = Field(None, max_length=30)
    scheduled_date: Optional[date] = None
    completed_at: Optional[datetime] = None
    notes: Optional[str] = None


class FieldActivityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    parcel_id: UUID
    crop_cycle_id: Optional[UUID] = None
    created_by_user_id: Optional[UUID] = None
    activity_type: str
    title: str
    status: str
    scheduled_date: Optional[date] = None
    completed_at: Optional[datetime] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
