import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user, require_permission_dep
from app.core.permissions import normalize_role
from app.models.crop_cycle import CropCycle
from app.models.farm import Farm
from app.models.parcel import Parcel
from app.models.user import User
from app.models.vision_analysis import VisionAnalysis
from app.schemas.vision import VisionAnalysisResponse
from app.services.audit import log_audit
from app.services.vision import analyze_image

router = APIRouter()

ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp"}
MAX_BYTES = 5 * 1024 * 1024
UPLOAD_ROOT = Path(__file__).resolve().parents[4] / "uploads" / "vision"


def _validate_org_scope_for_parcel(db: Session, parcel_id: uuid.UUID, current_user: User) -> Parcel:
    parcel = db.get(Parcel, parcel_id)
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found")
    farm = db.get(Farm, parcel.farm_id)
    if not farm or (normalize_role(current_user.role) != "super_admin" and farm.organization_id != current_user.organization_id):
        raise HTTPException(status_code=403, detail="Cannot access parcel from another organization")
    return parcel


@router.get("/vision/models")
def list_vision_models(current_user: User = Depends(get_current_user)):
    return [
        {
            "name": "tecagro-color-baseline",
            "version": "0.1.0-experimental",
            "tasks": ["crop_health", "maturity", "quality"],
            "status": "experimental",
            "validated": False,
            "notes": "Baseline heurístico de cor/HSV. Não validado agronomicamente. Usar apenas para demonstração do pipeline.",
        }
    ]


@router.get("/vision-analyses", response_model=list[VisionAnalysisResponse])
def list_vision_analyses(
    parcel_id: Optional[uuid.UUID] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:read")),
):
    stmt = select(VisionAnalysis).order_by(VisionAnalysis.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(VisionAnalysis.organization_id == current_user.organization_id)
    if parcel_id:
        stmt = stmt.where(VisionAnalysis.parcel_id == parcel_id)
    return db.scalars(stmt.limit(200)).all()


@router.post("/vision-analyses", response_model=VisionAnalysisResponse, status_code=status.HTTP_201_CREATED)
async def create_vision_analysis(
    task: str = Form(...),
    parcel_id: Optional[str] = Form(None),
    crop_cycle_id: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission_dep("parcels:write")),
):
    task = task.strip().lower()
    if task not in {"maturity", "quality", "crop_health"}:
        raise HTTPException(status_code=400, detail="Invalid task. Use maturity, quality, or crop_health")
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(status_code=400, detail="Unsupported file type. Use JPEG, PNG or WEBP")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="File too large (max 5MB)")

    parcel_uuid = uuid.UUID(parcel_id) if parcel_id else None
    crop_cycle_uuid = uuid.UUID(crop_cycle_id) if crop_cycle_id else None

    if parcel_uuid:
        _validate_org_scope_for_parcel(db, parcel_uuid, current_user)
    if crop_cycle_uuid:
        cycle = db.get(CropCycle, crop_cycle_uuid)
        if not cycle:
            raise HTTPException(status_code=404, detail="Crop cycle not found")

    org_dir = UPLOAD_ROOT / str(current_user.organization_id)
    org_dir.mkdir(parents=True, exist_ok=True)
    suffix = Path(file.filename or "upload.jpg").suffix.lower() or ".jpg"
    safe_name = f"{uuid.uuid4().hex}{suffix}"
    dest = org_dir / safe_name
    dest.write_bytes(content)

    result = analyze_image(str(dest), task)

    analysis = VisionAnalysis(
        organization_id=current_user.organization_id,
        parcel_id=parcel_uuid,
        crop_cycle_id=crop_cycle_uuid,
        created_by_user_id=current_user.id,
        task=task,
        model_name=result.model_name,
        model_version=result.model_version,
        image_path=str(dest.relative_to(UPLOAD_ROOT.parent.parent)),
        image_mime=file.content_type,
        image_size_bytes=len(content),
        result_label=result.label,
        confidence=result.confidence,
        is_inconclusive=result.is_inconclusive,
        explanation=result.explanation,
        limitations=result.limitations,
        raw_output=result.raw_output,
    )
    db.add(analysis)
    db.flush()
    log_audit(db, action="vision_analysis.create", entity_type="vision_analysis", entity_id=str(analysis.id),
              organization_id=current_user.organization_id, actor_user_id=current_user.id,
              details={"task": task, "label": result.label, "confidence": result.confidence, "experimental": True})
    db.commit()
    db.refresh(analysis)
    return analysis
