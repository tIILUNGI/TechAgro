from uuid import UUID
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.crop_cycle import CropCycle
from app.models.farm import Farm
from app.models.field_activity import FieldActivity
from app.models.parcel import Parcel
from app.models.user import User
from app.schemas.field_activities import FieldActivityCreate, FieldActivityResponse, FieldActivityUpdate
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


@router.get("/field-activities", response_model=list[FieldActivityResponse])
def list_field_activities(
    parcel_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = (
        select(FieldActivity)
        .join(Parcel, Parcel.id == FieldActivity.parcel_id)
        .join(Farm, Farm.id == Parcel.farm_id)
        .order_by(FieldActivity.scheduled_date.desc().nullslast(), FieldActivity.created_at.desc())
    )
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Farm.organization_id == current_user.organization_id)
    if parcel_id:
        stmt = stmt.where(FieldActivity.parcel_id == parcel_id)
    return db.scalars(stmt).all()


@router.post("/field-activities", response_model=FieldActivityResponse, status_code=status.HTTP_201_CREATED)
def create_field_activity(
    payload: FieldActivityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, payload.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)
    if payload.crop_cycle_id:
        cycle = db.get(CropCycle, payload.crop_cycle_id)
        if not cycle or cycle.parcel_id != parcel.id:
            raise HTTPException(status_code=400, detail="Invalid crop_cycle_id for parcel")
    activity = FieldActivity(
        parcel_id=payload.parcel_id,
        crop_cycle_id=payload.crop_cycle_id,
        created_by_user_id=current_user.id,
        activity_type=payload.activity_type.strip(),
        title=payload.title.strip(),
        status=payload.status.strip(),
        scheduled_date=payload.scheduled_date,
        notes=payload.notes,
    )
    db.add(activity)
    db.flush()
    log_audit(db, action="field_activity.create", entity_type="field_activity", entity_id=str(activity.id),
              organization_id=farm.organization_id if farm else None, actor_user_id=current_user.id,
              details={"parcel_id": str(parcel.id), "type": activity.activity_type})
    db.commit()
    db.refresh(activity)
    return activity


@router.patch("/field-activities/{activity_id}", response_model=FieldActivityResponse)
def update_field_activity(
    activity_id: UUID,
    payload: FieldActivityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    activity = db.get(FieldActivity, activity_id)
    if not activity:
        raise HTTPException(status_code=404, detail="Field activity not found")
    parcel = _get_parcel_scoped(db, activity.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)

    changes = {}
    for field in ["activity_type", "title", "status", "scheduled_date", "notes"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(activity, field, val.strip() if isinstance(val, str) else val)
            changes[field] = getattr(activity, field)
    if payload.completed_at is not None:
        activity.completed_at = payload.completed_at
        changes["completed_at"] = str(activity.completed_at)
    if payload.status == "done" and activity.completed_at is None:
        activity.completed_at = datetime.now(timezone.utc)
        changes["completed_at"] = str(activity.completed_at)

    log_audit(db, action="field_activity.update", entity_type="field_activity", entity_id=str(activity.id),
              organization_id=farm.organization_id if farm else None, actor_user_id=current_user.id, details=changes)
    db.commit()
    db.refresh(activity)
    return activity
