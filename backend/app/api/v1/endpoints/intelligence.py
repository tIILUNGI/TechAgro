from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.services import agro_intelligence

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.permissions import normalize_role
from app.models.climate_observation import ClimateObservation
from app.models.crop_cycle import CropCycle
from app.models.farm import Farm
from app.models.field_observation import FieldObservation
from app.models.harvest_batch import HarvestBatch
from app.models.market import Order, StockItem
from app.models.parcel import Parcel
from app.models.postharvest import PostHarvestLot, QualityAssessment
from app.models.satellite_observation import SatelliteObservation
from app.models.user import User

router = APIRouter()


def _org_id(current_user: User):
    return None if normalize_role(current_user.role) == "super_admin" else current_user.organization_id


@router.get("/intelligence/advisory")
async def intelligence_advisory(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    crop: str = Query("milho", max_length=40),
    planting_date: date | None = Query(None),
    area_ha: float | None = Query(None, gt=0, le=1_000_000),
    current_user: User = Depends(get_current_user),
):
    """Recomendações agronómicas calculadas com previsão meteorológica real (Open-Meteo)."""
    del current_user  # autenticação obrigatória; dados não são específicos de uma organização
    if crop not in agro_intelligence.CROP_PROFILES:
        raise HTTPException(status_code=400, detail="Cultura não suportada. Escolha uma das culturas disponíveis.")
    try:
        return await agro_intelligence.get_advisory(
            lat=lat,
            lon=lon,
            crop=crop,
            planting_date=planting_date,
            area_ha=area_ha,
        )
    except agro_intelligence.UpstreamDataError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/intelligence/geocode")
async def intelligence_geocode(
    q: str = Query(..., min_length=2, max_length=120),
    limit: int = Query(5, ge=1, le=8),
    current_user: User = Depends(get_current_user),
):
    """Pesquisa de localidades em Angola via OpenStreetMap/Nominatim."""
    del current_user
    try:
        results = await agro_intelligence.search_places(q, limit=limit)
    except agro_intelligence.UpstreamDataError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"results": results}


@router.get("/intelligence/reverse")
async def intelligence_reverse(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    current_user: User = Depends(get_current_user),
):
    """Identificação do local mais próximo para coordenadas GPS."""
    del current_user
    try:
        result = await agro_intelligence.reverse_geocode(lat, lon)
    except agro_intelligence.UpstreamDataError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"result": result}


@router.get("/intelligence/satellite-layers")
async def intelligence_satellite_layers(current_user: User = Depends(get_current_user)):
    """Camadas NDVI oficiais da NASA GIBS disponíveis e respectivas datas."""
    del current_user
    try:
        layers = await agro_intelligence.get_satellite_layers()
    except agro_intelligence.UpstreamDataError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"layers": layers}


@router.get("/intelligence/summary")
def intelligence_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    org_id = _org_id(current_user)

    def scoped(stmt, model_org_col):
        return stmt if org_id is None else stmt.where(model_org_col == org_id)

    farms = db.scalar(scoped(select(func.count()).select_from(Farm), Farm.organization_id)) or 0
    parcels_stmt = select(func.count()).select_from(Parcel).join(Farm, Farm.id == Parcel.farm_id)
    if org_id is not None:
        parcels_stmt = parcels_stmt.where(Farm.organization_id == org_id)
    parcels = db.scalar(parcels_stmt) or 0

    cycles_stmt = select(func.count()).select_from(CropCycle).join(Parcel, Parcel.id == CropCycle.parcel_id).join(Farm, Farm.id == Parcel.farm_id)
    if org_id is not None:
        cycles_stmt = cycles_stmt.where(Farm.organization_id == org_id)
    cycles = db.scalar(cycles_stmt) or 0

    harvest_stmt = select(func.count()).select_from(HarvestBatch)
    harvest_stmt = scoped(harvest_stmt, HarvestBatch.organization_id)
    harvest_batches = db.scalar(harvest_stmt) or 0

    lots = db.scalar(scoped(select(func.count()).select_from(PostHarvestLot), PostHarvestLot.organization_id)) or 0
    stock = db.scalar(scoped(select(func.count()).select_from(StockItem), StockItem.organization_id)) or 0
    orders = db.scalar(scoped(select(func.count()).select_from(Order), Order.organization_id)) or 0

    # recent observations
    sat_stmt = select(SatelliteObservation).join(Parcel, Parcel.id == SatelliteObservation.parcel_id).join(Farm, Farm.id == Parcel.farm_id).order_by(SatelliteObservation.acquisition_date.desc()).limit(20)
    if org_id is not None:
        sat_stmt = sat_stmt.where(Farm.organization_id == org_id)
    sat = db.scalars(sat_stmt).all()

    clim_stmt = select(ClimateObservation).join(Parcel, Parcel.id == ClimateObservation.parcel_id).join(Farm, Farm.id == Parcel.farm_id).order_by(ClimateObservation.observation_date.desc()).limit(20)
    if org_id is not None:
        clim_stmt = clim_stmt.where(Farm.organization_id == org_id)
    clim = db.scalars(clim_stmt).all()

    qa_stmt = select(QualityAssessment).join(PostHarvestLot, PostHarvestLot.id == QualityAssessment.postharvest_lot_id).order_by(QualityAssessment.assessed_date.desc()).limit(20)
    if org_id is not None:
        qa_stmt = qa_stmt.where(PostHarvestLot.organization_id == org_id)
    qas = db.scalars(qa_stmt).all()

    field_stmt = select(FieldObservation).join(Parcel, Parcel.id == FieldObservation.parcel_id).join(Farm, Farm.id == Parcel.farm_id).order_by(FieldObservation.observed_at.desc()).limit(20)
    if org_id is not None:
        field_stmt = field_stmt.where(Farm.organization_id == org_id)
    field_obs = db.scalars(field_stmt).all()

    insights = []
    # Rule 1: low NDVI
    low_ndvi = [s for s in sat if s.ndvi is not None and float(s.ndvi) < 0.3]
    if low_ndvi:
        insights.append({
            "severity": "warning",
            "title": "NDVI baixo detectado",
            "message": f"{len(low_ndvi)} observação(ões) recentes com NDVI < 0.30. Verificar stress hídrico, pragas ou fase fenológica.",
            "source": "satellite_observations",
        })
    # Rule 2: high cloud coverage
    cloudy = [s for s in sat if s.cloud_coverage is not None and float(s.cloud_coverage) > 40]
    if cloudy:
        insights.append({
            "severity": "info",
            "title": "Cobertura de nuvens elevada",
            "message": f"{len(cloudy)} observação(ões) com nuvens > 40%. Considerar nova aquisição para análise fiável.",
            "source": "satellite_observations",
        })
    # Rule 3: low rainfall + high temp
    dry_hot = [c for c in clim if (c.precipitation_mm is not None and float(c.precipitation_mm) < 2) and (c.temp_max_c is not None and float(c.temp_max_c) >= 32)]
    if dry_hot:
        insights.append({
            "severity": "warning",
            "title": "Calor e pouca chuva",
            "message": f"{len(dry_hot)} registo(s) recentes com precipitação < 2mm e Tmax >= 32°C. Risco de stress hídrico.",
            "source": "climate_observations",
        })
    # Rule 4: quality failures
    failed = [q for q in qas if q.status == "failed"]
    if failed:
        insights.append({
            "severity": "critical",
            "title": "Falhas de qualidade",
            "message": f"{len(failed)} avaliação(ões) de qualidade com estado 'failed'. Rever armazenamento/transporte.",
            "source": "quality_assessments",
        })
    # Rule 5: critical field observations
    critical = [o for o in field_obs if o.severity == "critical"]
    if critical:
        insights.append({
            "severity": "critical",
            "title": "Observações críticas no campo",
            "message": f"{len(critical)} observação(ões) de campo marcadas como críticas. Priorizar inspecção.",
            "source": "field_observations",
        })

    if not insights:
        insights.append({
            "severity": "info",
            "title": "Sem alertas críticos",
            "message": "Não foram detectados alertas pelas regras actuais. Continue a registar dados para melhorar as análises.",
            "source": "rules_engine",
        })

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scope": "global" if org_id is None else "organization",
        "metrics": {
            "farms": farms,
            "parcels": parcels,
            "crop_cycles": cycles,
            "harvest_batches": harvest_batches,
            "postharvest_lots": lots,
            "stock_items": stock,
            "orders": orders,
            "recent_satellite_observations": len(sat),
            "recent_climate_observations": len(clim),
        },
        "insights": insights,
        "rules": [
            "NDVI < 0.30 => alerta de vigor baixo",
            "Nuvens > 40% => alerta de qualidade de imagem",
            "Precipitação < 2mm e Tmax >= 32°C => risco de stress hídrico",
            "Quality assessment failed => alerta crítico",
            "Field observation critical => alerta crítico",
        ],
    }
