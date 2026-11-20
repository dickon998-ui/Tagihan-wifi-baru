"""Read-only activity history for payment deletion and customer status changes."""

from fastapi import APIRouter, Depends

from lib.auth import get_current_user
from lib.dates import aware_utc
from lib.db import db
from models.wifi import AuditEvent

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("", response_model=list[AuditEvent])
async def list_audit_events(user: dict = Depends(get_current_user)):
    docs = await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return [
        AuditEvent(**{**doc, "created_at": aware_utc(doc["created_at"])})
        for doc in docs
    ]
