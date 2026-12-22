import csv
import io
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.permissions import normalize_role
from app.models.harvest_batch import HarvestBatch
from app.models.postharvest import PostHarvestLot
from app.models.user import User

router = APIRouter()


def _csv_response(filename: str, headers: list[str], rows: list[list[object]]):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(headers)
    for r in rows:
        w.writerow(r)
    buf.seek(0)
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@router.get("/reports/harvest-batches.csv")
def export_harvest_batches(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    stmt = select(HarvestBatch).order_by(HarvestBatch.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(HarvestBatch.organization_id == current_user.organization_id)
    items = db.scalars(stmt).all()
    return _csv_response("harvest_batches.csv", ["id","parcel_id","crop_cycle_id","batch_code","harvest_date","quantity","unit","status","destination"], [
        [i.id, i.parcel_id, i.crop_cycle_id, i.batch_code, i.harvest_date, i.quantity, i.unit, i.status, i.destination] for i in items
    ])


@router.get("/reports/postharvest-lots.csv")
def export_postharvest_lots(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    stmt = select(PostHarvestLot).order_by(PostHarvestLot.created_at.desc())
    if normalize_role(current_user.role) != "super_admin":
        stmt = stmt.where(PostHarvestLot.organization_id == current_user.organization_id)
    items = db.scalars(stmt).all()
    return _csv_response("postharvest_lots.csv", ["id","harvest_batch_id","lot_code","storage_location","status","quantity","unit","received_date"], [
        [i.id, i.harvest_batch_id, i.lot_code, i.storage_location, i.status, i.quantity, i.unit, i.received_date] for i in items
    ])
