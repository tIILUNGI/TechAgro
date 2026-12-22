from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CropCycleCreate(BaseModel):
    parcel_id: UUID
    crop_id: Optional[UUID] = None
    crop_name: str = Field(..., min_length=1, max_length=120)
    variety: Optional[str] = Field(None, max_length=120)
    season: Optional[str] = Field(None, max_length=50)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    expected_yield_tons: Optional[float] = Field(None, ge=0)
    status: str = Field(default="planned", max_length=30)


class CropCycleUpdate(BaseModel):
    crop_id: Optional[UUID] = None
    crop_name: Optional[str] = Field(None, min_length=1, max_length=120)
    variety: Optional[str] = Field(None, max_length=120)
    season: Optional[str] = Field(None, max_length=50)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    expected_yield_tons: Optional[float] = Field(None, ge=0)
    status: Optional[str] = Field(None, max_length=30)


class CropCycleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    parcel_id: UUID
    crop_id: Optional[UUID] = None
    crop_name: str
    variety: Optional[str] = None
    season: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    expected_yield_tons: Optional[float] = None
    status: str
    created_at: datetime
    updated_at: datetime
