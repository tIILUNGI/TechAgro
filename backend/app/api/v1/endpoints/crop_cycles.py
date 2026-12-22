from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.crop import Crop
from app.models.crop_cycle import CropCycle
from app.models.farm import Farm
from app.models.parcel import Parcel
from app.models.user import User
from app.schemas.crop_cycles import CropCycleCreate, CropCycleResponse, CropCycleUpdate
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


def _resolve_crop(db: Session, current_user: User, crop_id: UUID | None) -> Crop | None:
    if not crop_id:
        return None
    crop = db.get(Crop, crop_id)
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found")
    if normalize_role(current_user.role) != "super_admin" and crop.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot use crop from another organization")
    return crop


@router.get("/crop-cycles", response_model=list[CropCycleResponse])
def list_crop_cycles(
    parcel_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = (
        select(CropCycle)
        .join(Parcel, Parcel.id == CropCycle.parcel_id)
        .join(Farm, Farm.id == Parcel.farm_id)
        .order_by(CropCycle.created_at.desc())
    )
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Farm.organization_id == current_user.organization_id)
    if parcel_id:
        stmt = stmt.where(CropCycle.parcel_id == parcel_id)
    return db.scalars(stmt).all()


@router.post("/crop-cycles", response_model=CropCycleResponse, status_code=status.HTTP_201_CREATED)
def create_crop_cycle(
    payload: CropCycleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, payload.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)
    crop = _resolve_crop(db, current_user, payload.crop_id)

    cycle = CropCycle(
        parcel_id=payload.parcel_id,
        crop_id=crop.id if crop else None,
        crop_name=(crop.name if crop else payload.crop_name).strip(),
        variety=(payload.variety.strip() if payload.variety else (crop.variety if crop else None)),
        season=payload.season.strip() if payload.season else None,
        start_date=payload.start_date,
        end_date=payload.end_date,
        expected_yield_tons=payload.expected_yield_tons,
        status=payload.status.strip() or "planned",
    )
    db.add(cycle)
    db.flush()
    log_audit(
        db,
        action="crop_cycle.create",
        entity_type="crop_cycle",
        entity_id=str(cycle.id),
        organization_id=farm.organization_id if farm else None,
        actor_user_id=current_user.id,
        details={"parcel_id": str(parcel.id), "crop_name": cycle.crop_name, "crop_id": str(cycle.crop_id) if cycle.crop_id else None},
    )
    db.commit()
    db.refresh(cycle)
    return cycle


@router.patch("/crop-cycles/{cycle_id}", response_model=CropCycleResponse)
def update_crop_cycle(
    cycle_id: UUID,
    payload: CropCycleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    cycle = db.get(CropCycle, cycle_id)
    if not cycle:
        raise HTTPException(status_code=404, detail="Crop cycle not found")
    parcel = _get_parcel_scoped(db, cycle.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)

    changes: dict[str, object] = {}
    if payload.crop_id is not None or "crop_id" in payload.model_fields_set:
        crop = _resolve_crop(db, current_user, payload.crop_id)
        cycle.crop_id = crop.id if crop else None
        if crop and payload.crop_name is None:
            cycle.crop_name = crop.name
        if crop and payload.variety is None and crop.variety:
            cycle.variety = crop.variety
        changes["crop_id"] = str(cycle.crop_id) if cycle.crop_id else None

    for field in ["crop_name", "variety", "season", "status"]:
        value = getattr(payload, field)
        if value is not None:
            setattr(cycle, field, value.strip() if isinstance(value, str) else value)
            changes[field] = getattr(cycle, field)
    for field in ["start_date", "end_date", "expected_yield_tons"]:
        value = getattr(payload, field)
        if value is not None:
            setattr(cycle, field, value)
            changes[field] = str(value)

    log_audit(
        db,
        action="crop_cycle.update",
        entity_type="crop_cycle",
        entity_id=str(cycle.id),
        organization_id=farm.organization_id if farm else None,
        actor_user_id=current_user.id,
        details=changes,
    )
    db.commit()
    db.refresh(cycle)
    return cycle
