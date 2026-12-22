from datetime import datetime
from typing import Optional, Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class VisionAnalysisResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organization_id: UUID
    parcel_id: Optional[UUID] = None
    crop_cycle_id: Optional[UUID] = None
    created_by_user_id: Optional[UUID] = None
    task: str
    model_name: str
    model_version: str
    image_path: str
    image_mime: str
    image_size_bytes: int
    result_label: str
    confidence: float
    is_inconclusive: bool
    explanation: Optional[str] = None
    limitations: Optional[str] = None
    raw_output: Optional[dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime
