import json
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from geoalchemy2.functions import ST_AsGeoJSON, ST_GeomFromGeoJSON, ST_SetSRID
from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.parcel import Parcel
from app.models.farm import Farm
from app.models.user import User
from app.schemas.domain import ParcelCreate, ParcelResponse, ParcelUpdate
from app.services.audit import log_audit

router = APIRouter()


def _parcel_to_response(row: Parcel, geometry_geojson: str | None) -> ParcelResponse:
    return ParcelResponse(
        id=row.id,
        farm_id=row.farm_id,
        name=row.name,
        area_ha=float(row.area_ha) if row.area_ha is not None else None,
        soil_type=row.soil_type,
        geometry=json.loads(geometry_geojson) if geometry_geojson else None,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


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


@router.get("/parcels", response_model=list[ParcelResponse])
def list_parcels(
    farm_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = (
        select(Parcel, ST_AsGeoJSON(Parcel.geometry).label("geometry_geojson"))
        .join(Farm, Farm.id == Parcel.farm_id)
        .order_by(Parcel.created_at.desc())
    )
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Farm.organization_id == current_user.organization_id)
    if farm_id:
        stmt = stmt.where(Parcel.farm_id == farm_id)
    rows = db.execute(stmt).all()
    return [_parcel_to_response(parcel, geom) for parcel, geom in rows]


@router.get("/parcels/{parcel_id}", response_model=ParcelResponse)
def get_parcel(
    parcel_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    parcel = _get_parcel_scoped(db, parcel_id, current_user)
    geom = db.scalar(select(ST_AsGeoJSON(Parcel.geometry)).where(Parcel.id == parcel.id))
    return _parcel_to_response(parcel, geom)


@router.post("/parcels", response_model=ParcelResponse, status_code=status.HTTP_201_CREATED)
def create_parcel(
    payload: ParcelCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    farm = db.get(Farm, payload.farm_id)
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found")
    if normalize_role(current_user.role) != "super_admin" and farm.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot create parcel for another organization")

    geometry_value = None
    if payload.geometry is not None:
        try:
            geometry_value = ST_SetSRID(ST_GeomFromGeoJSON(json.dumps(payload.geometry)), 4326)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid GeoJSON geometry")

    parcel = Parcel(
        farm_id=payload.farm_id,
        name=payload.name,
        area_ha=payload.area_ha,
        soil_type=payload.soil_type,
        geometry=geometry_value,
    )
    db.add(parcel)
    db.flush()
    log_audit(
        db,
        action="parcel.create",
        entity_type="parcel",
        entity_id=str(parcel.id),
        organization_id=farm.organization_id,
        actor_user_id=current_user.id,
        details={"name": parcel.name, "farm_id": str(farm.id)},
    )
    db.commit()
    db.refresh(parcel)

    geom = db.scalar(select(ST_AsGeoJSON(Parcel.geometry)).where(Parcel.id == parcel.id))
    return _parcel_to_response(parcel, geom)


@router.patch("/parcels/{parcel_id}", response_model=ParcelResponse)
def update_parcel(
    parcel_id: UUID,
    payload: ParcelUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)

    changes: dict[str, object] = {}
    if payload.name is not None:
        parcel.name = payload.name.strip()
        changes["name"] = parcel.name
    if payload.area_ha is not None:
        parcel.area_ha = payload.area_ha
        changes["area_ha"] = payload.area_ha
    if payload.soil_type is not None:
        parcel.soil_type = payload.soil_type.strip() if payload.soil_type else None
        changes["soil_type"] = parcel.soil_type
    if "geometry" in payload.model_fields_set:
        if payload.geometry is None:
            parcel.geometry = None
            changes["geometry"] = "cleared"
        else:
            try:
                parcel.geometry = ST_SetSRID(ST_GeomFromGeoJSON(json.dumps(payload.geometry)), 4326)
                changes["geometry"] = "updated"
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid GeoJSON geometry")

    log_audit(
        db,
        action="parcel.update",
        entity_type="parcel",
        entity_id=str(parcel.id),
        organization_id=farm.organization_id if farm else None,
        actor_user_id=current_user.id,
        details=changes,
    )
    db.commit()
    db.refresh(parcel)
    geom = db.scalar(select(ST_AsGeoJSON(Parcel.geometry)).where(Parcel.id == parcel.id))
    return _parcel_to_response(parcel, geom)
