from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.permissions import normalize_role
from app.models.notification import Notification
from app.models.user import User
from app.api.v1.endpoints.intelligence import intelligence_summary

router = APIRouter()


@router.get("/notifications")
def list_notifications(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    stmt = select(Notification).order_by(Notification.created_at.desc()).limit(200)
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(Notification.organization_id == current_user.organization_id)
    return db.scalars(stmt).all()


@router.post("/notifications/sync")
def sync_notifications(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    summary = intelligence_summary(db=db, current_user=current_user)
    created = 0
    for ins in summary.get("insights", []):
        if ins.get("source") == "rules_engine":
            continue
        exists = db.scalar(select(Notification).where(
            Notification.organization_id == current_user.organization_id,
            Notification.title == ins["title"],
            Notification.message == ins["message"],
            Notification.is_read == False,  # noqa
        ))
        if exists:
            continue
        db.add(Notification(
            organization_id=current_user.organization_id,
            severity=ins.get("severity", "info"),
            title=ins["title"],
            message=ins["message"],
            source=ins.get("source"),
            is_read=False,
        ))
        created += 1
    db.commit()
    return {"created": created}


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    notif = db.get(Notification, notification_id)
    if not notif or (normalize_role(current_user.role) != "super_admin" and notif.organization_id != current_user.organization_id):
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = True
    db.commit()
    return {"status": "ok"}
