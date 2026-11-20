"""Admin-only management of staff accounts."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pymongo.errors import DuplicateKeyError

from lib.auth import get_current_admin, hash_password
from lib.db import db
from models.wifi import AdminUser, UserCreate

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[AdminUser])
async def list_users(user: dict = Depends(get_current_admin)):
    docs = (
        await db.users.find({}, {"_id": 0, "password_hash": 0})
        .sort("username", 1)
        .to_list(500)
    )
    return [
        AdminUser(
            **{
                **doc,
                "display_name": doc.get("display_name", ""),
                "role": doc.get("role", "admin"),
            }
        )
        for doc in docs
    ]


@router.post("", response_model=AdminUser, status_code=201)
async def create_user(body: UserCreate, user: dict = Depends(get_current_admin)):
    username = body.username.strip()
    display_name = body.display_name.strip()
    if len(username) < 3 or not display_name:
        raise HTTPException(
            status_code=422, detail="Username minimal 3 karakter dan nama wajib diisi"
        )
    if await db.users.find_one({"username": username}, {"_id": 1}):
        raise HTTPException(status_code=409, detail="Username sudah digunakan")
    doc = {
        "id": str(uuid.uuid4()),
        "username": username,
        "display_name": display_name,
        "role": "staff",
        "password_hash": hash_password(body.password),
        "created_at": datetime.now(timezone.utc),
    }
    try:
        await db.users.insert_one(doc)
    except DuplicateKeyError as exc:
        raise HTTPException(status_code=409, detail="Username sudah digunakan") from exc
    return AdminUser(**doc)


@router.delete("/{user_id}", status_code=204)
async def delete_user(user_id: str, user: dict = Depends(get_current_admin)):
    target = await db.users.find_one({"id": user_id})
    if not target:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan")
    if target["id"] == user["id"]:
        raise HTTPException(
            status_code=400, detail="Akun yang sedang digunakan tidak dapat dihapus"
        )
    if target.get("role", "admin") != "staff":
        raise HTTPException(status_code=400, detail="Akun admin tidak dapat dihapus")
    await db.sessions.delete_many({"user_id": user_id})
    await db.users.delete_one({"id": user_id})
    return None
