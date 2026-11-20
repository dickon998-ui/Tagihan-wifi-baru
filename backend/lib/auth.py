"""Admin auth: pbkdf2 password hashes + httpOnly cookie sessions stored in Mongo."""

import uuid
import os
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, Request
from passlib.context import CryptContext

from lib.db import db

SESSION_COOKIE = "session_token"
SESSION_TTL_DAYS = 30

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


async def ensure_admin() -> None:
    """Buat akun admin pertama dari ADMIN_USERNAME / ADMIN_PASSWORD bila belum ada user sama sekali."""
    if await db.users.count_documents({}) > 0:
        return
    await db.users.insert_one(
        {
            "id": str(uuid.uuid4()),
            "username": os.environ.get("ADMIN_USERNAME", "admin"),
            "display_name": os.environ.get("ADMIN_DISPLAY_NAME", "Administrator"),
            "role": "admin",
            "password_hash": hash_password(os.environ.get("ADMIN_PASSWORD", "admin123")),
            "created_at": datetime.now(timezone.utc),
        }
    )


async def create_session(user_id: str) -> str:
    token = uuid.uuid4().hex
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=SESSION_TTL_DAYS)
    await db.sessions.insert_one(
        {"id": token, "user_id": user_id, "expires_at": expires_at, "created_at": now}
    )
    return token


async def get_current_user(request: Request) -> dict:
    """FastAPI dependency: resolve the admin from the session cookie, or 401."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Belum login")
    session = await db.sessions.find_one({"id": token})
    if not session:
        raise HTTPException(status_code=401, detail="Sesi tidak ditemukan, silakan login")
    expires_at = session["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        await db.sessions.delete_one({"id": token})
        raise HTTPException(status_code=401, detail="Sesi kedaluwarsa, silakan login")
    user = await db.users.find_one({"id": session["user_id"]})
    if not user:
        raise HTTPException(status_code=401, detail="Akun tidak ditemukan")
    return {
        **user,
        "display_name": user.get("display_name", ""),
        "role": user.get("role", "admin"),
    }


async def get_current_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role", "admin") != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang dapat mengelola akun")
    return user
