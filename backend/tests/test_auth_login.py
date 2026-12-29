from types import SimpleNamespace

import pytest
from fastapi import Response

from lib.auth import SESSION_COOKIE, hash_password
from routers import auth as auth_router


class FakeUsers:
    def __init__(self, account):
        self.account = account
        self.query = None

    async def find_one(self, query):
        self.query = query
        return self.account if query["username"] == self.account["username"] else None


class FakeSessions:
    def __init__(self):
        self.deleted = None

    async def delete_one(self, query):
        self.deleted = query


@pytest.mark.asyncio
async def test_staff_login_trims_username_and_sets_session_cookie(monkeypatch):
    account = {
        "id": "staff-id",
        "username": "petugas",
        "display_name": "Petugas",
        "role": "staff",
        "password_hash": hash_password("password-123"),
    }
    users = FakeUsers(account)
    monkeypatch.setattr(auth_router, "db", SimpleNamespace(users=users))
    monkeypatch.setattr(auth_router, "create_session", lambda user_id: _session_token(user_id))
    response = Response()

    result = await auth_router.login(
        auth_router.LoginRequest(username=" petugas ", password="password-123"),
        response,
    )

    assert result.role == "staff"
    assert users.query == {"username": "petugas"}
    assert response.headers["set-cookie"].startswith(f"{SESSION_COOKIE}=staff-session;")
    assert "httponly" in response.headers["set-cookie"].lower()


async def _session_token(user_id):
    assert user_id == "staff-id"
    return "staff-session"


@pytest.mark.asyncio
async def test_logout_deletes_server_session_and_cookie(monkeypatch):
    sessions = FakeSessions()
    monkeypatch.setattr(auth_router, "db", SimpleNamespace(sessions=sessions))
    request = SimpleNamespace(cookies={SESSION_COOKIE: "staff-session"})
    response = Response()

    result = await auth_router.logout(request, response)

    assert result == {"ok": True}
    assert sessions.deleted == {"id": "staff-session"}
    assert f"{SESSION_COOKIE}=" in response.headers["set-cookie"]
    assert "max-age=0" in response.headers["set-cookie"].lower()
