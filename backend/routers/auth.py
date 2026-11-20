"""Auth routes: login (sets the httpOnly session cookie), logout, who-am-i."""

import os

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel

from lib.auth import (
    SESSION_COOKIE,
    SESSION_TTL_DAYS,
    create_session,
    get_current_user,
    verify_password,
)
from lib.db import db
from models.wifi import AdminUser

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login", response_model=AdminUser)
async def login(body: LoginRequest, response: Response):
    user = await db.users.find_one({"username": body.username})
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
