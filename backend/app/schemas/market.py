from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class StockItemCreate(BaseModel):
    postharvest_lot_id: Optional[UUID] = None
    product_name: str = Field(..., min_length=1, max_length=120)
    quantity_available: float = Field(..., ge=0)
    unit: str = Field(default="kg", max_length=20)
    status: str = Field(default="available", max_length=30)

class StockItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID; organization_id: UUID; postharvest_lot_id: Optional[UUID] = None
    product_name: str; quantity_available: float; unit: str; status: str
    created_at: datetime; updated_at: datetime

class MarketListingCreate(BaseModel):
    stock_item_id: UUID
    title: str = Field(..., min_length=1, max_length=200)
    price_per_unit: float = Field(..., ge=0)
    currency: str = Field(default="AOA", max_length=10)
    quantity_listed: float = Field(..., ge=0)
    status: str = Field(default="active", max_length=30)

class MarketListingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID; organization_id: UUID; stock_item_id: UUID
    title: str; price_per_unit: float; currency: str; quantity_listed: float; status: str
    created_at: datetime; updated_at: datetime

class OrderCreate(BaseModel):
    listing_id: UUID
    buyer_name: str = Field(..., min_length=1, max_length=200)
    quantity: float = Field(..., gt=0)
    notes: Optional[str] = None

class OrderUpdate(BaseModel):
    status: Optional[str] = Field(None, max_length=30)
    notes: Optional[str] = None

class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID; organization_id: UUID; listing_id: UUID
    buyer_name: str; quantity: float; status: str; notes: Optional[str] = None
    created_at: datetime; updated_at: datetime
