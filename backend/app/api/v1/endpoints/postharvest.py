from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.harvest_batch import HarvestBatch
from app.models.postharvest import PostHarvestLot, QualityAssessment
from app.models.user import User
from app.schemas.postharvest import (
    PostHarvestLotCreate, PostHarvestLotResponse, PostHarvestLotUpdate,
    QualityAssessmentCreate, QualityAssessmentResponse,
)
from app.services.audit import log_audit

router = APIRouter()


def _get_batch_scoped(db: Session, batch_id: UUID, current_user: User) -> HarvestBatch:
    batch = db.get(HarvestBatch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Harvest batch not found")
    if normalize_role(current_user.role) != "super_admin" and batch.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot access harvest batch from another organization")
    return batch


def _get_lot_scoped(db: Session, lot_id: UUID, current_user: User) -> PostHarvestLot:
    lot = db.get(PostHarvestLot, lot_id)
    if not lot:
        raise HTTPException(status_code=404, detail="Post-harvest lot not found")
    if normalize_role(current_user.role) != "super_admin" and lot.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot access post-harvest lot from another organization")
    return lot


@router.get("/postharvest-lots", response_model=list[PostHarvestLotResponse])
def list_postharvest_lots(db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("parcels:read"))):
    stmt = select(PostHarvestLot).order_by(PostHarvestLot.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(PostHarvestLot.organization_id == current_user.organization_id)
    return db.scalars(stmt).all()


@router.post("/postharvest-lots", response_model=PostHarvestLotResponse, status_code=status.HTTP_201_CREATED)
def create_postharvest_lot(payload: PostHarvestLotCreate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("parcels:write"))):
    batch = _get_batch_scoped(db, payload.harvest_batch_id, current_user)
    lot = PostHarvestLot(
        organization_id=batch.organization_id,
        harvest_batch_id=batch.id,
        lot_code=payload.lot_code.strip(),
        storage_location=payload.storage_location.strip() if payload.storage_location else None,
        status=payload.status.strip() or "stored",
        quantity=payload.quantity,
        unit=payload.unit.strip() or "kg",
        received_date=payload.received_date,
        notes=payload.notes,
    )
    db.add(lot)
    db.flush()
    log_audit(db, action="postharvest_lot.create", entity_type="postharvest_lot", entity_id=str(lot.id),
              organization_id=lot.organization_id, actor_user_id=current_user.id, details={"batch_id": str(batch.id), "lot_code": lot.lot_code})
    db.commit()
    db.refresh(lot)
    return lot


@router.patch("/postharvest-lots/{lot_id}", response_model=PostHarvestLotResponse)
def update_postharvest_lot(lot_id: UUID, payload: PostHarvestLotUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("parcels:write"))):
    lot = _get_lot_scoped(db, lot_id, current_user)
    for field in ["lot_code", "storage_location", "status", "unit", "notes"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(lot, field, val.strip() if isinstance(val, str) else val)
    for field in ["quantity", "received_date"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(lot, field, val)
    log_audit(db, action="postharvest_lot.update", entity_type="postharvest_lot", entity_id=str(lot.id),
              organization_id=lot.organization_id, actor_user_id=current_user.id, details={"lot_code": lot.lot_code})
    db.commit()
    db.refresh(lot)
    return lot


@router.get("/postharvest-lots/{lot_id}/quality-assessments", response_model=list[QualityAssessmentResponse])
def list_quality_assessments(lot_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("parcels:read"))):
    _get_lot_scoped(db, lot_id, current_user)
    stmt = select(QualityAssessment).where(QualityAssessment.postharvest_lot_id == lot_id).order_by(QualityAssessment.assessed_date.desc())
    return db.scalars(stmt).all()


@router.post("/postharvest-lots/{lot_id}/quality-assessments", response_model=QualityAssessmentResponse, status_code=status.HTTP_201_CREATED)
def create_quality_assessment(lot_id: UUID, payload: QualityAssessmentCreate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("parcels:write"))):
    lot = _get_lot_scoped(db, lot_id, current_user)
    qa = QualityAssessment(
        postharvest_lot_id=lot.id,
        assessed_date=payload.assessed_date,
        grade=payload.grade.strip() if payload.grade else None,
        moisture_pct=payload.moisture_pct,
        defects_pct=payload.defects_pct,
        temperature_c=payload.temperature_c,
        status=payload.status.strip() or "pending",
        notes=payload.notes,
    )
    db.add(qa)
    db.flush()
    log_audit(db, action="quality_assessment.create", entity_type="quality_assessment", entity_id=str(qa.id),
              organization_id=lot.organization_id, actor_user_id=current_user.id, details={"lot_id": str(lot.id), "status": qa.status})
    db.commit()
    db.refresh(qa)
    return qa

from app.models.storage_reading import StorageReading
from app.schemas.postharvest import StorageReadingCreate, StorageReadingResponse

@router.get("/postharvest-lots/{lot_id}/storage-readings", response_model=list[StorageReadingResponse])
def list_storage_readings(lot_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("parcels:read"))):
    _get_lot_scoped(db, lot_id, current_user)
    stmt = select(StorageReading).where(StorageReading.postharvest_lot_id == lot_id).order_by(StorageReading.recorded_at.desc())
    return db.scalars(stmt).all()

@router.post("/postharvest-lots/{lot_id}/storage-readings", response_model=StorageReadingResponse, status_code=status.HTTP_201_CREATED)
def create_storage_reading(lot_id: UUID, payload: StorageReadingCreate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("parcels:write"))):
    lot = _get_lot_scoped(db, lot_id, current_user)
    rec = StorageReading(postharvest_lot_id=lot.id, recorded_at=payload.recorded_at, temperature_c=payload.temperature_c, humidity_pct=payload.humidity_pct, location=payload.location, notes=payload.notes)
    db.add(rec)
    db.flush()
    log_audit(db, action="storage_reading.create", entity_type="storage_reading", entity_id=str(rec.id), organization_id=lot.organization_id, actor_user_id=current_user.id, details={"lot_id": str(lot.id)})
    db.commit()
    db.refresh(rec)
    return rec
