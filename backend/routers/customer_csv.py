"""Ekspor / impor data pelanggan via CSV (UTF-8, pemisah koma atau titik koma)."""

import csv
import io
import re

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response

from lib.auth import get_current_user
from lib.dates import current_period, today_iso
from lib.db import db
from models.wifi import Customer, ImportResult, ImportRowError

router = APIRouter(prefix="/customers", tags=["customers-csv"])

COLUMNS = ["nama", "alamat", "no_hp", "paket", "tagihan", "jatuh_tempo"]
ALIASES = {
    "nama": "nama", "nama_pelanggan": "nama", "name": "nama",
    "alamat": "alamat", "address": "alamat",
    "no_hp": "no_hp", "nohp": "no_hp", "no_hp_kontak": "no_hp", "kontak": "no_hp", "telepon": "no_hp", "phone": "no_hp",
    "paket": "paket", "paket_internet": "paket", "package": "paket",
    "tagihan": "tagihan", "jumlah_tagihan": "tagihan", "harga": "tagihan",
    "jatuh_tempo": "jatuh_tempo", "tanggal_jatuh_tempo": "jatuh_tempo", "due_day": "jatuh_tempo",
}
MAX_BYTES = 2 * 1024 * 1024


def _key(name: str, phone: str) -> str:
    digits = re.sub(r"\D", "", phone)
    return f"{name.strip().lower()}|{digits}"


def _header(raw: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", raw.strip().lower()).strip("_")


def _csv_response(text: str, filename: str) -> Response:
    # BOM agar Excel membaca UTF-8 dengan benar
    return Response(
        content="\ufeff" + text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export.csv")
async def export_customers(user: dict = Depends(get_current_user)):
    docs = await db.customers.find(
        {"is_active": {"$ne": False}}, {"_id": 0}
    ).sort("name", 1).to_list(5000)
    paid = set(await db.payments.distinct("customer_id", {"period": current_period()}))
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(COLUMNS + ["status_bulan_ini"])
    for c in docs:
        writer.writerow([
            c["name"], c["address"], c["phone"], c.get("package_name", ""),
            c["monthly_fee"], c.get("due_day", 5), "lunas" if c["id"] in paid else "nunggak",
        ])
    return _csv_response(out.getvalue(), f"pelanggan-{today_iso()}.csv")


@router.get("/import-template.csv")
async def import_template(user: dict = Depends(get_current_user)):
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(COLUMNS)
    writer.writerow(["Budi Santoso", "Jl. Melati No. 14 RT 02/05", "0812-3456-7801", "Paket Keluarga 20 Mbps", "150000", "5"])
    writer.writerow(["Siti Rahma", "Jl. Anggrek No. 7 RT 03/04", "0813-9876-5402", "", "120000", "10"])
    return _csv_response(out.getvalue(), "template-impor-pelanggan.csv")


@router.post("/import", response_model=ImportResult)
async def import_customers(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    raw = await file.read()
    if len(raw) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File terlalu besar (maks. 2 MB)")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("latin-1")
    if not text.strip():
        raise HTTPException(status_code=422, detail="File CSV kosong")

    first_line = text.splitlines()[0]
    delimiter = ";" if first_line.count(";") > first_line.count(",") else ","
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    rows = list(reader)
    headers = [ALIASES.get(_header(h), _header(h)) for h in rows[0]]
    missing = [c for c in ("nama", "alamat", "no_hp") if c not in headers]
    if missing:
        raise HTTPException(
            status_code=422,
            detail=f"Kolom wajib tidak ditemukan: {', '.join(missing)}. Gunakan template impor.",
        )

    packages = await db.packages.find({}, {"_id": 0}).to_list(500)
    by_name = {p["name"].strip().lower(): p for p in packages}
    existing = {_key(c["name"], c["phone"]): c for c in await db.customers.find({}, {"_id": 0}).to_list(5000)}

    created = updated = 0
    errors: list[ImportRowError] = []
    for line_no, values in enumerate(rows[1:], start=2):
        if not any(v.strip() for v in values):
            continue
        row = {h: (values[i].strip() if i < len(values) else "") for i, h in enumerate(headers)}
        name, address, phone = row.get("nama", ""), row.get("alamat", ""), row.get("no_hp", "")
        if not name or not address or not phone:
            errors.append(ImportRowError(row=line_no, message="Nama, alamat, dan no HP wajib diisi"))
            continue

        package = None
        if row.get("paket"):
            package = by_name.get(row["paket"].lower())
            if not package:
                errors.append(ImportRowError(row=line_no, message=f"Paket '{row['paket']}' tidak ditemukan"))
                continue

        fee_digits = re.sub(r"[^0-9]", "", row.get("tagihan", "").split(",")[0])
        if fee_digits:
            fee = int(fee_digits)
        elif package:
            fee = package["price"]
        else:
            errors.append(ImportRowError(row=line_no, message="Isi tagihan atau paket internet"))
            continue

        due_digits = re.sub(r"[^0-9]", "", row.get("jatuh_tempo", ""))
        due_day = min(max(int(due_digits), 1), 28) if due_digits else 5

        fields = {
            "name": name,
            "address": address,
            "phone": phone,
            "package_id": package["id"] if package else None,
            "package_name": package["name"] if package else "",
            "speed_mbps": package["speed_mbps"] if package else None,
            "monthly_fee": fee,
            "due_day": due_day,
        }
        key = _key(name, phone)
        if key in existing:
            await db.customers.update_one({"id": existing[key]["id"]}, {"$set": fields})
            existing[key] = {**existing[key], **fields}
            updated += 1
        else:
            customer = Customer(**fields)
            doc = customer.model_dump(exclude={"status_bulan_ini"})
            await db.customers.insert_one(doc)
            existing[key] = doc
            created += 1

    return ImportResult(created=created, updated=updated, errors=errors)
