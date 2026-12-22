from datetime import date, datetime
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.climate_observation import ClimateObservation
from app.models.farm import Farm
from app.models.parcel import Parcel
from app.models.user import User
from app.schemas.observations import ClimateObservationCreate, ClimateObservationResponse
from app.services.audit import log_audit
from app.services.nasa_power import fetch_nasa_power_daily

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


@router.get("/climate-observations", response_model=list[ClimateObservationResponse])
def list_climate_observations(
    parcel_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = (
        select(ClimateObservation)
        .join(Parcel, Parcel.id == ClimateObservation.parcel_id)
        .join(Farm, Farm.id == Parcel.farm_id)
        .order_by(ClimateObservation.observation_date.desc(), ClimateObservation.created_at.desc())
    )
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Farm.organization_id == current_user.organization_id)
    if parcel_id:
        stmt = stmt.where(ClimateObservation.parcel_id == parcel_id)
    return db.scalars(stmt).all()


@router.post("/climate-observations", response_model=ClimateObservationResponse, status_code=status.HTTP_201_CREATED)
def create_climate_observation(
    payload: ClimateObservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, payload.parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)

    obs = ClimateObservation(
        parcel_id=payload.parcel_id,
        provider=payload.provider,
        source_reference=payload.source_reference,
        observation_date=payload.observation_date,
        temp_min_c=payload.temp_min_c,
        temp_max_c=payload.temp_max_c,
        precipitation_mm=payload.precipitation_mm,
        humidity_pct=payload.humidity_pct,
        wind_speed_ms=payload.wind_speed_ms,
        raw_payload=payload.raw_payload,
    )
    db.add(obs)
    db.flush()
    log_audit(db, action="climate_observation.create", entity_type="climate_observation", entity_id=str(obs.id),
              organization_id=farm.organization_id if farm else None, actor_user_id=current_user.id,
              details={"parcel_id": str(parcel.id), "provider": obs.provider})
    db.commit()
    db.refresh(obs)
    return obs

@router.post("/climate-observations/fetch-nasa-power", response_model=list[ClimateObservationResponse])
async def fetch_nasa_power(
    parcel_id: UUID,
    start: date,
    end: date,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    parcel = _get_parcel_scoped(db, parcel_id, current_user)
    farm = db.get(Farm, parcel.farm_id)
    if not parcel.geometry:
        raise HTTPException(status_code=400, detail="Parcel has no geometry; cannot determine location for NASA POWER")

    centroid = db.execute(select(func.ST_X(func.ST_Centroid(Parcel.geometry)), func.ST_Y(func.ST_Centroid(Parcel.geometry))).where(Parcel.id == parcel.id)).first()
    if not centroid or centroid[0] is None or centroid[1] is None:
        raise HTTPException(status_code=400, detail="Could not compute parcel centroid")

    lon, lat = float(centroid[0]), float(centroid[1])
    try:
        data = await fetch_nasa_power_daily(latitude=lat, longitude=lon, start=start, end=end)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"NASA POWER request failed: {type(exc).__name__}")

    params = (data.get("properties", {}) or {}).get("parameter", {})
    tmin = params.get("T2M_MIN", {})
    tmax = params.get("T2M_MAX", {})
    rain = params.get("PRECTOTCORR", {})
    rh = params.get("RH2M", {})
    ws = params.get("WS2M", {})

    created = []
    for key in sorted(tmin.keys()):
        try:
            obs_date = datetime.strptime(key, "%Y%m%d").date()
        except Exception:
            continue
        def num(d, k):
            v = d.get(k)
            try:
                if v is None or float(v) in (-999, -999.0):
                    return None
                return float(v)
            except Exception:
                return None
        obs = ClimateObservation(
            parcel_id=parcel.id,
            provider="nasa_power",
            source_reference="NASA POWER Daily Point (AG)",
            observation_date=obs_date,
            temp_min_c=num(tmin, key),
            temp_max_c=num(tmax, key),
            precipitation_mm=num(rain, key),
            humidity_pct=num(rh, key),
            wind_speed_ms=num(ws, key),
            raw_payload={"lat": lat, "lon": lon, "date_key": key},
        )
        db.add(obs)
        created.append(obs)

    if created:
        log_audit(db, action="climate_observation.fetch_nasa_power", entity_type="parcel", entity_id=str(parcel.id),
                  organization_id=farm.organization_id if farm else None, actor_user_id=current_user.id,
                  details={"count": len(created), "lat": lat, "lon": lon, "start": str(start), "end": str(end)})
        db.commit()
        for o in created:
            db.refresh(o)
    return created
