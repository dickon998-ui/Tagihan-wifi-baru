"""Customer CRUD. Status "bulan ini" (lunas/nunggak) dihitung on-read dari pembayaran."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query

from lib.auth import get_current_admin, get_current_user
from lib.dates import aware_utc, current_period
from lib.db import db
from models.wifi import (
    BulkCustomerDeleteRequest,
    BulkCustomerDeleteResult,
    Customer,
    CustomerCreate,
    CustomerDetail,
    CustomerStatusUpdate,
    CustomerUpdate,
    Payment,
)

router = APIRouter(prefix="/customers", tags=["customers"])


def _customer_from_doc(doc: dict) -> Customer:
    return Customer(
        **{
            **doc,
            "created_at": aware_utc(doc["created_at"]),
            "status_history": [
                {**event, "changed_at": aware_utc(event["changed_at"])}
                for event in (doc.get("status_history") or [])
            ],
        }
    )


def _payment_from_doc(doc: dict) -> Payment:
    return Payment(**{**doc, "created_at": aware_utc(doc["created_at"])})


async def _package_snapshot(package_id: str | None) -> tuple[str, int | None]:
    if not package_id:
        return "", None
    package = await db.packages.find_one({"id": package_id})
    if not package:
        raise HTTPException(status_code=404, detail="Paket internet tidak ditemukan")
    return package["name"], package["speed_mbps"]


@router.get("", response_model=list[Customer])
async def list_customers(
    subscription_status: str = Query(default="active", pattern="^(active|inactive|all)$"),
    user: dict = Depends(get_current_user),
):
    query = (
        {"is_active": False}
        if subscription_status == "inactive"
        else {"is_active": {"$ne": False}}
        if subscription_status == "active"
        else {}
    )
    docs = await db.customers.find(query).sort("name", 1).to_list(2000)
    paid_ids = set(await db.payments.distinct("customer_id", {"period": current_period()}))
    result = []
    for doc in docs:
        customer = _customer_from_doc(doc)
        customer.status_bulan_ini = "lunas" if customer.id in paid_ids else "nunggak"
        result.append(customer)
    return result


@router.post("", response_model=Customer, status_code=201)
async def create_customer(body: CustomerCreate, user: dict = Depends(get_current_user)):
    package_name, speed = await _package_snapshot(body.package_id)
    monthly_fee = body.monthly_fee
    if monthly_fee is None:
        if not body.package_id:
            raise HTTPException(
                status_code=422, detail="Jumlah tagihan wajib diisi bila pelanggan tanpa paket"
            )
        package = await db.packages.find_one({"id": body.package_id})
        monthly_fee = package["price"]  # tagihan default = harga paket
    customer = Customer(
        name=body.name,
        address=body.address,
        phone=body.phone,
        package_id=body.package_id,
        package_name=package_name,
        speed_mbps=speed,
        monthly_fee=monthly_fee,
        due_day=body.due_day,
    )
    await db.customers.insert_one(customer.model_dump(exclude={"status_bulan_ini"}))
    return customer


@router.get("/{customer_id}", response_model=CustomerDetail)
async def get_customer(customer_id: str, user: dict = Depends(get_current_user)):
    doc = await db.customers.find_one({"id": customer_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    customer = _customer_from_doc(doc)
    payment_docs = await db.payments.find({"customer_id": customer_id}).sort("period", -1).to_list(500)
    payments = [_payment_from_doc(p) for p in payment_docs]
    customer.status_bulan_ini = (
        "lunas" if any(p.period == current_period() for p in payments) else "nunggak"
    )
    return CustomerDetail(**customer.model_dump(), payments=payments)


@router.patch("/{customer_id}/status", response_model=Customer)
async def update_customer_status(
    customer_id: str,
    body: CustomerStatusUpdate,
    user: dict = Depends(get_current_user),
):
    doc = await db.customers.find_one({"id": customer_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")

    previous_status = doc.get("is_active", True)
    if previous_status != body.is_active:
        changed_at = datetime.now(timezone.utc)
        actor_name = user.get("display_name") or user["username"]
        event = {
            "status": "active" if body.is_active else "inactive",
            "changed_at": changed_at,
            "changed_by_username": user["username"],
            "changed_by_name": actor_name,
            "reason": body.reason.strip(),
        }
        filter_query = {"id": customer_id}
        filter_query["is_active"] = (
            previous_status if "is_active" in doc else {"$exists": False}
        )
        result = await db.customers.update_one(
            filter_query,
            {
                "$set": {"is_active": body.is_active},
                "$push": {"status_history": event},
            },
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=409, detail="Status pelanggan sudah berubah")
        await db.audit_logs.insert_one(
            {
                "id": str(uuid.uuid4()),
                "entity_id": customer_id,
                "action": "customer.reactivated" if body.is_active else "customer.deactivated",
                "actor_username": user["username"],
                "actor_name": actor_name,
                "customer_name": doc["name"],
                "reason": event["reason"],
                "created_at": changed_at,
            }
        )

    updated_doc = await db.customers.find_one({"id": customer_id})
    if not updated_doc:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    customer = _customer_from_doc(updated_doc)
    paid = await db.payments.find_one(
        {"customer_id": customer_id, "period": current_period()}
    )
    customer.status_bulan_ini = "lunas" if paid else "nunggak"
    return customer


@router.put("/{customer_id}", response_model=Customer)
async def update_customer(
    customer_id: str, body: CustomerUpdate, user: dict = Depends(get_current_user)
):
    doc = await db.customers.find_one({"id": customer_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    updates = body.model_dump(exclude_unset=True)
    if "package_id" in updates and updates["package_id"] != doc.get("package_id"):
        package_name, speed = await _package_snapshot(updates["package_id"])
        updates["package_name"] = package_name
        updates["speed_mbps"] = speed
        if updates.get("monthly_fee") is None and updates["package_id"]:
            package = await db.packages.find_one({"id": updates["package_id"]})
            updates["monthly_fee"] = package["price"]
    if updates:
        await db.customers.update_one({"id": customer_id}, {"$set": updates})
    updated = {**doc, **updates}
    customer = _customer_from_doc(updated)
    paid = await db.payments.find_one({"customer_id": customer_id, "period": current_period()})
    customer.status_bulan_ini = "lunas" if paid else "nunggak"
    return customer


@router.post("/bulk-delete", response_model=BulkCustomerDeleteResult)
async def delete_all_customers(
    body: BulkCustomerDeleteRequest,
    user: dict = Depends(get_current_admin),
):
    marked_files = await db.files.update_many(
        {"is_deleted": {"$ne": True}},
        {"$set": {"is_deleted": True}},
    )
    deleted_payments = await db.payments.delete_many({})
    deleted_customers = await db.customers.delete_many({})

    if deleted_customers.deleted_count or deleted_payments.deleted_count or marked_files.modified_count:
        await db.audit_logs.insert_one(
            {
                "id": str(uuid.uuid4()),
                "entity_id": "all",
                "action": "customer.bulk_deleted",
                "actor_username": user["username"],
                "actor_name": user.get("display_name") or user["username"],
                "customer_name": "Semua pelanggan",
                "deleted_customer_count": deleted_customers.deleted_count,
                "related_payment_count": deleted_payments.deleted_count,
                "created_at": datetime.now(timezone.utc),
            }
        )

    return BulkCustomerDeleteResult(
        deleted_customers=deleted_customers.deleted_count,
        deleted_payments=deleted_payments.deleted_count,
        files_marked_deleted=marked_files.modified_count,
    )


@router.delete("/{customer_id}", status_code=204)
async def delete_customer(customer_id: str, user: dict = Depends(get_current_user)):
    customer = await db.customers.find_one({"id": customer_id})
    if not customer:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    payment_count = await db.payments.count_documents({"customer_id": customer_id})
    payment_periods = await db.payments.distinct("period", {"customer_id": customer_id})
    result = await db.customers.delete_one({"id": customer_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    await db.audit_logs.insert_one(
        {
            "id": str(uuid.uuid4()),
            "entity_id": customer_id,
            "action": "customer.deleted",
            "actor_username": user["username"],
            "actor_name": user.get("display_name") or user["username"],
            "customer_name": customer["name"],
            "related_payment_count": payment_count,
            "related_payment_periods": payment_periods,
            "created_at": datetime.now(timezone.utc),
        }
    )
    await db.payments.delete_many({"customer_id": customer_id})
    await db.files.update_many({"customer_id": customer_id}, {"$set": {"is_deleted": True}})
    return None
