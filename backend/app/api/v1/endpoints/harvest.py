from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.crop_cycle import CropCycle
from app.models.farm import Farm
from app.models.harvest_batch import HarvestBatch
from app.models.parcel import Parcel
from app.models.user import User
from app.schemas.harvest import HarvestBatchCreate, HarvestBatchResponse, HarvestBatchUpdate
from app.services.audit import log_audit

router = APIRouter()


def _get_parcel_scoped(db: Session, parcel_id: UUID, current_user: User) -> Parcel:
    parcel = db.get(Parcel, parcel_id)
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found")
    farm = db.get(Farm, parcel.farm_id)
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    if normalize_role(current_user.role) != "super_admin" and farm.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot access parcel from another organization")
    return parcel


@router.get("/harvest-batches", response_model=list[HarvestBatchResponse])
def list_harvest_batches(
    parcel_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = select(HarvestBatch).order_by(HarvestBatch.harvest_date.desc(), HarvestBatch.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(HarvestBatch.organization_id == current_user.organization_id)
    if parcel_id:
        stmt = stmt.where(HarvestBatch.parcel_id == parcel_id)
    return db.scalars(stmt).all()


@router.post("/harvest-batches", response_model=HarvestBatchResponse, status_code=status.HTTP_201_CREATED)
def create_harvest_batch(
    payload: HarvestBatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, payload.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)
    if payload.crop_cycle_id:
        cycle = db.get(CropCycle, payload.crop_cycle_id)
        if not cycle or cycle.parcel_id != parcel.id:
            raise HTTPException(status_code=400, detail="Invalid crop_cycle_id for parcel")

    batch = HarvestBatch(
        organization_id=farm.organization_id,
        parcel_id=parcel.id,
        crop_cycle_id=payload.crop_cycle_id,
        batch_code=payload.batch_code.strip(),
        harvest_date=payload.harvest_date,
        quantity=payload.quantity,
        unit=payload.unit.strip() or "kg",
        status=payload.status.strip() or "planned",
        destination=payload.destination.strip() if payload.destination else None,
        notes=payload.notes,
    )
    db.add(batch)
    db.flush()
    log_audit(db, action="harvest_batch.create", entity_type="harvest_batch", entity_id=str(batch.id),
              organization_id=farm.organization_id, actor_user_id=current_user.id,
              details={"parcel_id": str(parcel.id), "batch_code": batch.batch_code})
    db.commit()
    db.refresh(batch)
    return batch


@router.patch("/harvest-batches/{batch_id}", response_model=HarvestBatchResponse)
def update_harvest_batch(
    batch_id: UUID,
    payload: HarvestBatchUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    batch = db.get(HarvestBatch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Harvest batch not found")
    if normalize_role(current_user.role) != "super_admin" and batch.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot access harvest batch from another organization")

    if payload.crop_cycle_id is not None:
        cycle = db.get(CropCycle, payload.crop_cycle_id)
        if not cycle or cycle.parcel_id != batch.parcel_id:
            raise HTTPException(status_code=400, detail="Invalid crop_cycle_id for parcel")
        batch.crop_cycle_id = payload.crop_cycle_id

    changes = {}
    for field in ["batch_code", "unit", "status", "destination", "notes"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(batch, field, val.strip() if isinstance(val, str) else val)
            changes[field] = getattr(batch, field)
    for field in ["harvest_date", "quantity"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(batch, field, val)
            changes[field] = str(val)

    log_audit(db, action="harvest_batch.update", entity_type="harvest_batch", entity_id=str(batch.id),
              organization_id=batch.organization_id, actor_user_id=current_user.id, details=changes)
    db.commit()
    db.refresh(batch)
    return batch

from app.models.harvest_event import HarvestEvent
from app.schemas.harvest import HarvestEventCreate, HarvestEventResponse


@router.get("/harvest-batches/{batch_id}/events", response_model=list[HarvestEventResponse])
def list_harvest_events(
    batch_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    batch = db.get(HarvestBatch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Harvest batch not found")
    if normalize_role(current_user.role) != "super_admin" and batch.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot access harvest batch from another organization")
    stmt = select(HarvestEvent).where(HarvestEvent.harvest_batch_id == batch_id).order_by(HarvestEvent.event_time.desc())
    return db.scalars(stmt).all()


@router.post("/harvest-batches/{batch_id}/events", response_model=HarvestEventResponse, status_code=status.HTTP_201_CREATED)
def create_harvest_event(
    batch_id: UUID,
    payload: HarvestEventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    batch = db.get(HarvestBatch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Harvest batch not found")
    if normalize_role(current_user.role) != "super_admin" and batch.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot access harvest batch from another organization")
    event = HarvestEvent(
        harvest_batch_id=batch.id,
        event_type=payload.event_type.strip(),
        event_time=payload.event_time,
        location=payload.location.strip() if payload.location else None,
        notes=payload.notes,
    )
    db.add(event)
    db.flush()
    log_audit(db, action="harvest_event.create", entity_type="harvest_event", entity_id=str(event.id),
              organization_id=batch.organization_id, actor_user_id=current_user.id,
              details={"batch_id": str(batch.id), "event_type": event.event_type})
    db.commit()
    db.refresh(event)
    return event
