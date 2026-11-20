"""Internet package CRUD. Harga paket menjadi default tagihan pelanggan."""

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import get_current_user
from lib.dates import aware_utc
from lib.db import db
from models.wifi import Package, PackageCreate, PackageUpdate

router = APIRouter(prefix="/packages", tags=["packages"])


def _package_from_doc(doc: dict) -> Package:
    return Package(**{**doc, "created_at": aware_utc(doc["created_at"])})


@router.get("", response_model=list[Package])
async def list_packages(user: dict = Depends(get_current_user)):
    docs = await db.packages.find().sort("price", 1).to_list(500)
    return [_package_from_doc(doc) for doc in docs]


@router.post("", response_model=Package, status_code=201)
async def create_package(body: PackageCreate, user: dict = Depends(get_current_user)):
    package = Package(**body.model_dump())
    await db.packages.insert_one(package.model_dump())
    return package


@router.put("/{package_id}", response_model=Package)
async def update_package(
    package_id: str, body: PackageUpdate, user: dict = Depends(get_current_user)
):
    doc = await db.packages.find_one({"id": package_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Paket tidak ditemukan")
    updates = body.model_dump(exclude_unset=True)
    if updates:
        await db.packages.update_one({"id": package_id}, {"$set": updates})
    return _package_from_doc({**doc, **updates})


@router.delete("/{package_id}", status_code=204)
async def delete_package(package_id: str, user: dict = Depends(get_current_user)):
    used = await db.customers.count_documents(
        {"package_id": package_id, "is_active": {"$ne": False}}
    )
    if used:
        raise HTTPException(
            status_code=409,
            detail=f"Paket masih dipakai {used} pelanggan. Pindahkan pelanggan ke paket lain dulu.",
        )
    result = await db.packages.delete_one({"id": package_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Paket tidak ditemukan")
    return None
