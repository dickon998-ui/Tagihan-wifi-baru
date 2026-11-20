"""Lampiran file: bukti transfer per pembayaran + dokumen pelanggan (KTP, foto rumah/perangkat, PDF).

File disimpan privat di object storage; metadata di Mongo `files` (soft-delete via is_deleted).
"""

import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response

from lib.auth import get_current_user
from lib.dates import aware_utc
from lib.db import db
from lib.storage import APP_NAME, StorageError, get_object, put_object
from models.wifi import FileRecord

router = APIRouter(prefix="/files", tags=["files"])

MAX_BYTES = 5 * 1024 * 1024
ALLOWED_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
}
CATEGORIES = {"bukti_transfer", "ktp", "foto_rumah", "foto_perangkat", "lainnya"}


def _record(doc: dict) -> FileRecord:
    return FileRecord(**{**doc, "created_at": aware_utc(doc["created_at"])})


def _sniff(data: bytes) -> str | None:
    """Tentukan tipe dari isi file (bukan dari nama/header yang bisa dipalsukan)."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    return None


@router.post("", response_model=FileRecord, status_code=201)
async def upload_file(
    file: UploadFile = File(...),
    owner_type: str = Form(...),
    owner_id: str = Form(...),
    category: str = Form("lainnya"),
    user: dict = Depends(get_current_user),
):
    if owner_type not in ("payment", "customer"):
        raise HTTPException(status_code=422, detail="owner_type harus payment atau customer")
    if category not in CATEGORIES:
        raise HTTPException(status_code=422, detail="Kategori file tidak dikenal")

    if owner_type == "payment":
        owner = await db.payments.find_one({"id": owner_id})
        if not owner:
            raise HTTPException(status_code=404, detail="Pembayaran tidak ditemukan")
        customer_id = owner["customer_id"]
    else:
        owner = await db.customers.find_one({"id": owner_id})
        if not owner:
            raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
        customer_id = owner_id

    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran file maksimal 5 MB")
    if not data:
        raise HTTPException(status_code=422, detail="File kosong")
    content_type = _sniff(data)
    if not content_type:
        raise HTTPException(status_code=422, detail="Hanya gambar JPG, PNG, WEBP, atau PDF yang diizinkan")

    path = f"{APP_NAME}/uploads/{customer_id}/{uuid.uuid4()}.{ALLOWED_TYPES[content_type]}"
    try:
        result = await put_object(path, data, content_type)
    except StorageError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    record = FileRecord(
        owner_type=owner_type,
        owner_id=owner_id,
        customer_id=customer_id,
        category=category,
        original_filename=(file.filename or f"file.{ALLOWED_TYPES[content_type]}")[:150],
        content_type=content_type,
        size=result.get("size", len(data)),
    )
    await db.files.insert_one({**record.model_dump(), "storage_path": result["path"], "is_deleted": False})
    return record


@router.get("", response_model=list[FileRecord])
async def list_files(
    customer_id: str | None = Query(default=None),
    owner_id: str | None = Query(default=None),
    user: dict = Depends(get_current_user),
):
    if not customer_id and not owner_id:
        raise HTTPException(status_code=422, detail="Isi customer_id atau owner_id")
    query: dict = {"is_deleted": False}
    if customer_id:
        query["customer_id"] = customer_id
    if owner_id:
        query["owner_id"] = owner_id
    docs = await db.files.find(query, {"_id": 0, "storage_path": 0}).sort("created_at", -1).to_list(500)
    return [_record(d) for d in docs]


@router.get("/{file_id}/content")
async def file_content(
    file_id: str,
    download: bool = Query(default=False),
    user: dict = Depends(get_current_user),
):
    doc = await db.files.find_one({"id": file_id, "is_deleted": False})
    if not doc:
        raise HTTPException(status_code=404, detail="File tidak ditemukan")
    try:
        data, _ = await get_object(doc["storage_path"])
    except StorageError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    safe_name = "".join(ch for ch in doc["original_filename"] if ch.isalnum() or ch in "._- ") or "file"
    disposition = "attachment" if download else "inline"
    return Response(
        content=data,
        media_type=doc["content_type"],
        headers={
            "Content-Disposition": f'{disposition}; filename="{safe_name}"',
            "Cache-Control": "private, max-age=3600",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{file_id}", status_code=204)
async def delete_file(file_id: str, user: dict = Depends(get_current_user)):
    result = await db.files.update_one({"id": file_id, "is_deleted": False}, {"$set": {"is_deleted": True}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="File tidak ditemukan")
    return None
