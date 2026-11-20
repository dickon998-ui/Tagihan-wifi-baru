"""Profil perusahaan: GET publik (dipakai halaman login), PUT khusus admin."""

import re

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import get_current_user
from lib.settings import get_settings, save_settings
from models.wifi import CompanySettings, CompanySettingsUpdate

router = APIRouter(prefix="/settings", tags=["settings"])

LOGO_PATTERN = re.compile(r"^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$")
MAX_LOGO_CHARS = 700_000  # ≈ 500 KB gambar


@router.get("", response_model=CompanySettings)
async def read_settings():
    return CompanySettings(**await get_settings())


@router.put("", response_model=CompanySettings)
async def update_settings(body: CompanySettingsUpdate, user: dict = Depends(get_current_user)):
    if body.logo:
        if len(body.logo) > MAX_LOGO_CHARS:
            raise HTTPException(status_code=413, detail="Ukuran logo terlalu besar (maks. 500 KB)")
        if not LOGO_PATTERN.match(body.logo):
            raise HTTPException(status_code=422, detail="Logo harus berupa gambar PNG, JPG, atau WEBP")
    data = body.model_dump()
    data["name"] = data["name"].strip()
    return CompanySettings(**await save_settings(data))
