from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.farm import Farm
from app.models.organization import Organization
from app.models.user import User
from app.schemas.domain import FarmCreate, FarmResponse
from app.services.audit import log_audit

router = APIRouter()


@router.get("/farms", response_model=list[FarmResponse])
def list_farms(
    organization_id: UUID | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("farms:read")),
):
    stmt = select(Farm).order_by(Farm.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Farm.organization_id == current_user.organization_id)
    elif organization_id:
        stmt = stmt.where(Farm.organization_id == organization_id)
    return db.scalars(stmt).all()


@router.post("/farms", response_model=FarmResponse, status_code=status.HTTP_201_CREATED)
def create_farm(
    payload: FarmCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("farms:write")),
):
    if normalize_role(current_user.role) != "super_admin" and payload.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot create farm for another organization")

    org = db.get(Organization, payload.organization_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    farm = Farm(
        organization_id=payload.organization_id,
        name=payload.name,
        location=payload.location,
        province=payload.province,
        area_ha=payload.area_ha,
        description=payload.description,
    )
    db.add(farm)
    db.flush()
    log_audit(
        db,
        action="farm.create",
        entity_type="farm",
        entity_id=str(farm.id),
        organization_id=farm.organization_id,
        actor_user_id=current_user.id,
        details={"name": farm.name},
    )
    db.commit()
    db.refresh(farm)
    return farm
