from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.core.db import get_db
from app.core.deps import require_permission_dep
from app.core.permissions import normalize_role
from app.models.organization import Organization
from app.models.user import User
from app.schemas.domain import OrganizationCreate, OrganizationResponse

router = APIRouter()


@router.get("/organizations", response_model=list[OrganizationResponse])
def list_organizations(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("orgs:read")),
):
    stmt = select(Organization).order_by(Organization.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Organization.id == current_user.organization_id)
    return db.scalars(stmt).all()


@router.post("/organizations", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("orgs:write")),
):
    existing = db.scalar(select(Organization).where(Organization.slug == payload.slug))
    if existing:
        raise HTTPException(status_code=409, detail="Organization slug already exists")
    org = Organization(name=payload.name, slug=payload.slug)
    db.add(org)
    db.commit()
    db.refresh(org)
    return org
