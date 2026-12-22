from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.field_observation import FieldObservation
from app.models.farm import Farm
from app.models.parcel import Parcel
from app.models.user import User
from app.schemas.observations import FieldObservationCreate, FieldObservationResponse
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


@router.get("/field-observations", response_model=list[FieldObservationResponse])
def list_field_observations(
    parcel_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = (
        select(FieldObservation)
        .join(Parcel, Parcel.id == FieldObservation.parcel_id)
        .join(Farm, Farm.id == Parcel.farm_id)
        .order_by(FieldObservation.observed_at.desc(), FieldObservation.created_at.desc())
    )
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Farm.organization_id == current_user.organization_id)
    if parcel_id:
        stmt = stmt.where(FieldObservation.parcel_id == parcel_id)
    return db.scalars(stmt).all()


@router.post("/field-observations", response_model=FieldObservationResponse, status_code=status.HTTP_201_CREATED)
def create_field_observation(
    payload: FieldObservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, payload.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)
    obs = FieldObservation(
        parcel_id=payload.parcel_id,
        observed_at=payload.observed_at,
        observation_type=payload.observation_type,
        severity=payload.severity,
        notes=payload.notes.strip(),
        observed_by_user_id=current_user.id,
    )
    db.add(obs)
    db.flush()
    log_audit(db, action="field_observation.create", entity_type="field_observation", entity_id=str(obs.id),
              organization_id=farm.organization_id if farm else None, actor_user_id=current_user.id,
              details={"parcel_id": str(parcel.id), "type": obs.observation_type})
    db.commit()
    db.refresh(obs)
    return obs
