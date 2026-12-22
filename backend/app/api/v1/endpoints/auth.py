import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.models.organization import Organization
from app.models.password_reset_token import PasswordResetToken
from app.models.user import User
from app.schemas.auth import AuthResponse, ChangePasswordRequest, ForgotPasswordRequest, LoginRequest, RegisterRequest, ResetPasswordRequest, UserOut
from app.services.audit import log_audit

router = APIRouter()


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _client_ip(request: Request | None) -> str | None:
    if not request or not request.client:
        return None
    return request.client.host


@router.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db), request: Request = None):
    email = _normalize_email(payload.email)
    slug = payload.organization_slug.strip().lower()

    existing_org = db.scalar(select(Organization).where(Organization.slug == slug))
    if existing_org:
        raise HTTPException(status_code=409, detail="Organization slug already exists")

    existing_user = db.scalar(select(User).where(User.email == email))
    if existing_user:
        raise HTTPException(status_code=409, detail="Email already registered")

    org = Organization(name=payload.organization_name.strip(), slug=slug)
    db.add(org)
    db.flush()

    try:
        password_hash = hash_password(payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    user = User(
        organization_id=org.id,
        email=email,
        full_name=payload.full_name.strip(),
        role="org_admin",
        password_hash=password_hash,
        is_active=True,
    )
    db.add(user)
    db.flush()

    log_audit(
        db,
        action="auth.register",
        entity_type="user",
        entity_id=str(user.id),
        organization_id=org.id,
        actor_user_id=user.id,
        details={"email": email, "organization_slug": slug},
        ip_address=_client_ip(request),
    )

    db.commit()
    db.refresh(user)

    token = create_access_token(str(user.id), {"role": user.role, "org_id": str(user.organization_id)})
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db), request: Request = None):
    email = _normalize_email(payload.email)
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive")

    log_audit(
        db,
        action="auth.login",
        entity_type="user",
        entity_id=str(user.id),
        organization_id=user.organization_id,
        actor_user_id=user.id,
        details={"email": email},
        ip_address=_client_ip(request),
    )
    db.commit()

    token = create_access_token(str(user.id), {"role": user.role, "org_id": str(user.organization_id)})
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/auth/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.post("/auth/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db), request: Request = None):
    log_audit(
        db,
        action="auth.logout",
        entity_type="user",
        entity_id=str(current_user.id),
        organization_id=current_user.organization_id,
        actor_user_id=current_user.id,
        ip_address=_client_ip(request),
    )
    db.commit()
    return {"status": "ok"}


@router.post("/auth/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    request: Request = None,
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    try:
        current_user.password_hash = hash_password(payload.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    log_audit(
        db,
        action="auth.change_password",
        entity_type="user",
        entity_id=str(current_user.id),
        organization_id=current_user.organization_id,
        actor_user_id=current_user.id,
        ip_address=_client_ip(request),
    )
    db.commit()
    return {"status": "ok"}

def _send_reset_email(to_email: str, token: str) -> bool:
    if not settings.smtp_host:
        return False
    import smtplib
    from email.message import EmailMessage
    msg = EmailMessage()
    msg["Subject"] = "TECAGRO - Redefinição de palavra-passe"
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    msg.set_content(f"Foi solicitado reset de palavra-passe.\n\nToken: {token}\n\nSe não pediu este pedido, ignore.")
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as s:
        if settings.smtp_use_tls:
            s.starttls()
        if settings.smtp_user:
            s.login(settings.smtp_user, settings.smtp_password)
        s.send_message(msg)
    return True


@router.post("/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db), request: Request = None):
    email = _normalize_email(payload.email)
    user = db.scalar(select(User).where(User.email == email))
    # Always return ok to avoid leaking account existence
    dev_token = None
    delivery = "silent"
    if user and user.is_active:
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        rec = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
            used_at=None,
        )
        db.add(rec)
        log_audit(db, action="auth.forgot_password", entity_type="user", entity_id=str(user.id),
                  organization_id=user.organization_id, actor_user_id=user.id, ip_address=_client_ip(request))
        db.commit()
        try:
            if _send_reset_email(email, raw_token):
                delivery = "email"
        except Exception:
            delivery = "silent"
        # Dev fallback when SMTP not configured/sent
        if delivery != "email" and settings.app_env != "production":
            dev_token = raw_token
            delivery = "dev_token"
    return {"status": "ok", "dev_token": dev_token, "delivery": delivery}


@router.post("/auth/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db), request: Request = None):
    token_hash = hashlib.sha256(payload.token.encode("utf-8")).hexdigest()
    now = datetime.now(timezone.utc)
    rec = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash))
    if not rec or rec.used_at is not None or rec.expires_at < now:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    user = db.get(User, rec.user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=400, detail="Invalid reset token")
    try:
        user.password_hash = hash_password(payload.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    rec.used_at = now
    log_audit(db, action="auth.reset_password", entity_type="user", entity_id=str(user.id),
              organization_id=user.organization_id, actor_user_id=user.id, ip_address=_client_ip(request))
    db.commit()
    return {"status": "ok"}
