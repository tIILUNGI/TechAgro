from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.market import MarketListing, Order, StockItem
from app.models.postharvest import PostHarvestLot
from app.models.user import User
from app.schemas.market import (
    MarketListingCreate, MarketListingResponse,
    OrderCreate, OrderResponse, OrderUpdate,
    StockItemCreate, StockItemResponse,
)
from app.services.audit import log_audit

router = APIRouter()


def _org_filter(stmt, model, current_user: User):
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(model.organization_id == current_user.organization_id)
    return stmt


@router.get("/stock-items", response_model=list[StockItemResponse])
def list_stock_items(db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:read"))):
    stmt = _org_filter(select(StockItem).order_by(StockItem.created_at.desc()), StockItem, current_user)
    return db.scalars(stmt).all()


@router.post("/stock-items", response_model=StockItemResponse, status_code=status.HTTP_201_CREATED)
def create_stock_item(payload: StockItemCreate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:write"))):
    if payload.postharvest_lot_id:
        lot = db.get(PostHarvestLot, payload.postharvest_lot_id)
        if not lot or (normalize_role(current_user.role) != "super_admin" and lot.organization_id != current_user.organization_id):
            raise HTTPException(status_code=404, detail="Post-harvest lot not found")
    item = StockItem(
        organization_id=current_user.organization_id,
        postharvest_lot_id=payload.postharvest_lot_id,
        product_name=payload.product_name.strip(),
        quantity_available=payload.quantity_available,
        unit=payload.unit.strip() or "kg",
        status=payload.status.strip() or "available",
    )
    db.add(item); db.flush()
    log_audit(db, action="stock_item.create", entity_type="stock_item", entity_id=str(item.id), organization_id=item.organization_id, actor_user_id=current_user.id, details={"product_name": item.product_name})
    db.commit(); db.refresh(item); return item


@router.get("/market-listings", response_model=list[MarketListingResponse])
def list_market_listings(db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:read"))):
    stmt = _org_filter(select(MarketListing).order_by(MarketListing.created_at.desc()), MarketListing, current_user)
    return db.scalars(stmt).all()


@router.post("/market-listings", response_model=MarketListingResponse, status_code=status.HTTP_201_CREATED)
def create_market_listing(payload: MarketListingCreate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:write"))):
    stock = db.get(StockItem, payload.stock_item_id)
    if not stock or (normalize_role(current_user.role) != "super_admin" and stock.organization_id != current_user.organization_id):
        raise HTTPException(status_code=404, detail="Stock item not found")
    if payload.quantity_listed > float(stock.quantity_available):
        raise HTTPException(status_code=400, detail="quantity_listed exceeds available stock")
    listing = MarketListing(
        organization_id=current_user.organization_id, stock_item_id=stock.id, title=payload.title.strip(),
        price_per_unit=payload.price_per_unit, currency=payload.currency.strip() or "AOA",
        quantity_listed=payload.quantity_listed, status=payload.status.strip() or "active",
    )
    db.add(listing); db.flush()
    log_audit(db, action="market_listing.create", entity_type="market_listing", entity_id=str(listing.id), organization_id=listing.organization_id, actor_user_id=current_user.id, details={"title": listing.title})
    db.commit(); db.refresh(listing); return listing


@router.get("/orders", response_model=list[OrderResponse])
def list_orders(db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:read"))):
    stmt = _org_filter(select(Order).order_by(Order.created_at.desc()), Order, current_user)
    return db.scalars(stmt).all()


@router.post("/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:write"))):
    listing = db.get(MarketListing, payload.listing_id)
    if not listing or (normalize_role(current_user.role) != "super_admin" and listing.organization_id != current_user.organization_id):
        raise HTTPException(status_code=404, detail="Listing not found")
    if listing.status != "active":
        raise HTTPException(status_code=400, detail="Listing is not active")
    if payload.quantity > float(listing.quantity_listed):
        raise HTTPException(status_code=400, detail="quantity exceeds listing quantity")
    order = Order(organization_id=current_user.organization_id, listing_id=listing.id, buyer_name=payload.buyer_name.strip(), quantity=payload.quantity, status="pending", notes=payload.notes)
    db.add(order); db.flush()
    log_audit(db, action="order.create", entity_type="order", entity_id=str(order.id), organization_id=order.organization_id, actor_user_id=current_user.id, details={"listing_id": str(listing.id)})
    db.commit(); db.refresh(order); return order


@router.patch("/orders/{order_id}", response_model=OrderResponse)
def update_order(order_id: UUID, payload: OrderUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:write"))):
    order = db.get(Order, order_id)
    if not order or (normalize_role(current_user.role) != "super_admin" and order.organization_id != current_user.organization_id):
        raise HTTPException(status_code=404, detail="Order not found")
    if payload.status is not None:
        order.status = payload.status.strip()
    if payload.notes is not None:
        order.notes = payload.notes
    # simple stock/listing adjustment on fulfilment
    if payload.status == "fulfilled":
        listing = db.get(MarketListing, order.listing_id)
        if listing:
            listing.quantity_listed = max(0, float(listing.quantity_listed) - float(order.quantity))
            if float(listing.quantity_listed) == 0:
                listing.status = "closed"
            stock = db.get(StockItem, listing.stock_item_id)
            if stock:
                stock.quantity_available = max(0, float(stock.quantity_available) - float(order.quantity))
                if float(stock.quantity_available) == 0:
                    stock.status = "sold_out"
    db.commit(); db.refresh(order); return order
