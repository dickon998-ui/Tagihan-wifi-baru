"""Auth routes: login (sets the httpOnly session cookie), logout, who-am-i."""

import os

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from lib.auth import (
    SESSION_COOKIE,
    SESSION_TTL_DAYS,
    create_session,
    get_current_admin,
    get_current_user,
    hash_password,
    verify_password,
)
from lib.db import db
from models.wifi import AdminUser

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    username: str
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)
    new_password_confirmation: str = Field(min_length=8, max_length=128)


@router.post("/login", response_model=AdminUser)
async def login(body: LoginRequest, response: Response):
    user = await db.users.find_one({"username": body.username.strip()})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Username atau password salah")
    token = await create_session(user["id"])
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        httponly=True,
        samesite="lax",
        secure=os.environ.get("COOKIE_SECURE", "false").lower() == "true",  # true di server HTTPS
        max_age=SESSION_TTL_DAYS * 24 * 60 * 60,
        path="/",
    )
    return AdminUser(
        **{
            **user,
            "display_name": user.get("display_name", ""),
            "role": user.get("role", "admin"),
        }
    )


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    request: Request,
    user: dict = Depends(get_current_admin),
):
    if body.new_password != body.new_password_confirmation:
        raise HTTPException(status_code=422, detail="Konfirmasi password baru tidak cocok")
    if body.new_password == body.current_password:
        raise HTTPException(status_code=422, detail="Password baru harus berbeda dari password lama")

    account = await db.users.find_one({"id": user["id"]})
    if not account:
        raise HTTPException(status_code=401, detail="Akun tidak ditemukan")
    if not verify_password(body.current_password, account["password_hash"]):
        raise HTTPException(status_code=400, detail="Password saat ini salah")

    result = await db.users.update_one(
        {"id": user["id"], "password_hash": account["password_hash"]},
        {"$set": {"password_hash": hash_password(body.new_password)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=409, detail="Password akun sudah berubah, silakan coba lagi")

    session_token = request.cookies.get(SESSION_COOKIE)
    if session_token:
        await db.sessions.delete_many(
            {"user_id": user["id"], "id": {"$ne": session_token}}
        )
    return {"ok": True}


@router.post("/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        await db.sessions.delete_one({"id": token})
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@router.get("/me", response_model=AdminUser)
async def me(user: dict = Depends(get_current_user)):
    return AdminUser(**user)
