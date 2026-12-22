from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.crop import Crop
from app.models.user import User
from app.schemas.crops import CropCreate, CropResponse
from app.services.audit import log_audit

router = APIRouter()


@router.get("/crops", response_model=list[CropResponse])
def list_crops(db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:read"))):
    stmt = select(Crop).order_by(Crop.name.asc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Crop.organization_id == current_user.organization_id)
    return db.scalars(stmt).all()


@router.post("/crops", response_model=CropResponse, status_code=status.HTTP_201_CREATED)
def create_crop(payload: CropCreate, db: Session = Depends(get_db), current_user: User = Depends(require_permission_dep("farms:write"))):
    name = payload.name.strip()
    existing = db.scalar(select(Crop).where(Crop.organization_id == current_user.organization_id, Crop.name == name))
    if existing:
        raise HTTPException(status_code=409, detail="Crop already exists")
    crop = Crop(organization_id=current_user.organization_id, name=name, variety=payload.variety.strip() if payload.variety else None, notes=payload.notes)
    db.add(crop)
    db.flush()
    log_audit(db, action="crop.create", entity_type="crop", entity_id=str(crop.id), organization_id=current_user.organization_id, actor_user_id=current_user.id, details={"name": crop.name})
    db.commit()
    db.refresh(crop)
    return crop
