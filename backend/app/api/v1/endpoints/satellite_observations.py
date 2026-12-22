from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.farm import Farm
from app.models.parcel import Parcel
from app.models.satellite_observation import SatelliteObservation
from app.models.user import User
from app.schemas.observations import SatelliteObservationCreate, SatelliteObservationResponse
from app.services.audit import log_audit
from app.services.indices import compute_indices_from_bands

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


@router.get("/satellite-observations", response_model=list[SatelliteObservationResponse])
def list_satellite_observations(
    parcel_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = (
        select(SatelliteObservation)
        .join(Parcel, Parcel.id == SatelliteObservation.parcel_id)
        .join(Farm, Farm.id == Parcel.farm_id)
        .order_by(SatelliteObservation.acquisition_date.desc(), SatelliteObservation.created_at.desc())
    )
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Farm.organization_id == current_user.organization_id)
    if parcel_id:
        stmt = stmt.where(SatelliteObservation.parcel_id == parcel_id)
    return db.scalars(stmt).all()


@router.post("/satellite-observations", response_model=SatelliteObservationResponse, status_code=status.HTTP_201_CREATED)
def create_satellite_observation(
    payload: SatelliteObservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, payload.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)

    ndvi, ndmi, evi = payload.ndvi, payload.ndmi, payload.evi
    if payload.raw_bands:
        computed = compute_indices_from_bands(payload.raw_bands)
        ndvi = ndvi if ndvi is not None else computed.get("ndvi")
        ndmi = ndmi if ndmi is not None else computed.get("ndmi")
        evi = evi if evi is not None else computed.get("evi")

    quality = dict(payload.quality_metadata or {})
    if payload.cloud_coverage is not None:
        quality.setdefault("cloud_coverage_pct", payload.cloud_coverage)
        quality.setdefault("cloud_flag", "high" if payload.cloud_coverage > 30 else "ok")

    obs = SatelliteObservation(
        parcel_id=payload.parcel_id,
        provider=payload.provider,
        source_reference=payload.source_reference,
        acquisition_date=payload.acquisition_date,
        processing_date=datetime.now(timezone.utc),
        cloud_coverage=payload.cloud_coverage,
        spatial_resolution_m=payload.spatial_resolution_m,
        ndvi=ndvi,
        ndmi=ndmi,
        evi=evi,
        raw_bands=payload.raw_bands,
        quality_metadata=quality or None,
    )
    db.add(obs)
    db.flush()
    log_audit(db, action="satellite_observation.create", entity_type="satellite_observation", entity_id=str(obs.id),
              organization_id=farm.organization_id if farm else None, actor_user_id=current_user.id,
              details={"parcel_id": str(parcel.id), "provider": obs.provider, "ndvi": ndvi})
    db.commit()
    db.refresh(obs)
    return obs
