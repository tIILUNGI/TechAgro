from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user, require_permission_dep
from app.core.permissions import KNOWN_ROLES, normalize_role
from app.core.security import hash_password
from app.models.user import User
from app.schemas.auth import UserOut
from app.schemas.users import UserCreate, UserUpdate
from app.services.audit import log_audit

router = APIRouter()


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _validate_role(role: str) -> str:
    normalized = normalize_role(role)
    if normalized not in KNOWN_ROLES:
        raise HTTPException(status_code=400, detail=f"Invalid role. Allowed: {', '.join(sorted(KNOWN_ROLES))}")
    return normalized


@router.get("/users", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("users:read")),
):
    stmt = select(User).order_by(User.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(User.organization_id == current_user.organization_id)
    return db.scalars(stmt).all()


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("users:manage")),
):
    email = _normalize_email(payload.email)
    role = _validate_role(payload.role)

    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    try:
        password_hash = hash_password(payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    user = User(
        organization_id=current_user.organization_id,
        email=email,
        full_name=payload.full_name.strip(),
        role=role,
        password_hash=password_hash,
        is_active=True,
    )
    db.add(user)
    db.flush()
    log_audit(
        db,
        action="user.create",
        entity_type="user",
        entity_id=str(user.id),
        organization_id=current_user.organization_id,
        actor_user_id=current_user.id,
        details={"email": email, "role": role},
    )
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: UUID,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("users:manage")),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if normalize_role(current_user.role) != "super_admin" and user.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cannot manage users from another organization")

    if user.id == current_user.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account")

    changes: dict[str, object] = {}
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
        changes["full_name"] = user.full_name
    if payload.role is not None:
        user.role = _validate_role(payload.role)
        changes["role"] = user.role
    if payload.is_active is not None:
        user.is_active = payload.is_active
        changes["is_active"] = user.is_active

    log_audit(
        db,
        action="user.update",
        entity_type="user",
        entity_id=str(user.id),
        organization_id=user.organization_id,
        actor_user_id=current_user.id,
        details=changes,
    )
    db.commit()
    db.refresh(user)
    return user
