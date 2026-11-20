"""Profil perusahaan (satu dokumen) — tampil di sidebar, login, invoice, kuitansi, laporan PDF."""

from lib.db import db

DEFAULT_SETTINGS = {
    "name": "Sukamaju WiFi Net",
    "tagline": "Layanan Internet RT/RW Net",
    "address": "Jl. Raya Sukamaju No. 1, Kec. Sukamaju",
    "phone": "0812-0000-1234",
    "collector": "Admin Penagihan",
    "banks": [
        {"bank": "BCA", "number": "1234567890", "holder": "Sukamaju WiFi Net"},
        {"bank": "BRI", "number": "0987-01-123456-50-1", "holder": "Sukamaju WiFi Net"},
    ],
    "logo": "",
}

SETTINGS_ID = "company"


async def get_settings() -> dict:
    doc = await db.settings.find_one({"id": SETTINGS_ID}, {"_id": 0, "id": 0}) or {}
    return {**DEFAULT_SETTINGS, **doc}


async def save_settings(data: dict) -> dict:
    await db.settings.update_one({"id": SETTINGS_ID}, {"$set": data}, upsert=True)
    return await get_settings()
