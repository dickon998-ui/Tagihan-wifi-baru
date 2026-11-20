"""Payments (riwayat pembayaran). Satu pembayaran per pelanggan per periode."""

import re
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import get_current_user
from lib.dates import aware_utc, today_iso
from lib.db import db
from models.wifi import Payment, PaymentCreate

router = APIRouter(prefix="/payments", tags=["payments"])

PERIOD_PATTERN = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def _payment_from_doc(doc: dict) -> Payment:
    return Payment(**{**doc, "created_at": aware_utc(doc["created_at"])})


@router.post("", response_model=Payment, status_code=201)
async def create_payment(body: PaymentCreate, user: dict = Depends(get_current_user)):
    if not PERIOD_PATTERN.match(body.period):
        raise HTTPException(status_code=422, detail="Periode harus berformat YYYY-MM")
    customer = await db.customers.find_one({"id": body.customer_id})
    if not customer:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    if customer.get("is_active", True) is False:
        raise HTTPException(status_code=409, detail="Pelanggan nonaktif tidak dapat menerima pembayaran baru")
    duplicate = await db.payments.find_one({"customer_id": body.customer_id, "period": body.period})
    if duplicate:
        raise HTTPException(
            status_code=409, detail="Pelanggan ini sudah membayar untuk periode tersebut"
        )
    payment = Payment(
        customer_id=body.customer_id,
        customer_name=customer["name"],
        period=body.period,
        amount=body.amount if body.amount is not None else customer["monthly_fee"],
        method=body.method,
        paid_at=today_iso(),  # tanggal bayar = hari ini (server, WIB)
        note=body.note,
        recorded_by_username=user["username"],
        recorded_by_name=user.get("display_name") or user["username"],
    )
    await db.payments.insert_one(payment.model_dump())
    return payment


@router.get("/{payment_id}", response_model=Payment)
async def get_payment(payment_id: str, user: dict = Depends(get_current_user)):
    doc = await db.payments.find_one({"id": payment_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Pembayaran tidak ditemukan")
    return _payment_from_doc(doc)


@router.delete("/{payment_id}", status_code=204)
async def delete_payment(payment_id: str, user: dict = Depends(get_current_user)):
    payment = await db.payments.find_one({"id": payment_id})
    if not payment:
        raise HTTPException(status_code=404, detail="Pembayaran tidak ditemukan")
    result = await db.payments.delete_one({"id": payment_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Pembayaran tidak ditemukan")
    await db.audit_logs.insert_one(
        {
            "id": str(uuid.uuid4()),
            "entity_id": payment_id,
            "action": "payment.deleted",
            "actor_username": user["username"],
            "actor_name": user.get("display_name") or user["username"],
            "customer_name": payment.get("customer_name", ""),
            "period": payment["period"],
            "amount": payment["amount"],
            "created_at": datetime.now(timezone.utc),
        }
    )
    await db.files.update_many({"owner_id": payment_id}, {"$set": {"is_deleted": True}})
    return None
