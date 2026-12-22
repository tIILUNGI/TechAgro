from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CropCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    variety: Optional[str] = Field(None, max_length=120)
    notes: Optional[str] = None


class CropResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    organization_id: UUID
    name: str
    variety: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
