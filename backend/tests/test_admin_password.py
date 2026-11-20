from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from lib.auth import SESSION_COOKIE, hash_password, verify_password
from routers import auth as auth_router


class FakeUsers:
    def __init__(self, account):
        self.account = account
        self.updated = None

    async def find_one(self, query):
        assert query == {"id": self.account["id"]}
        return self.account

    async def update_one(self, query, update):
        self.updated = (query, update)
        self.account.update(update["$set"])
        return SimpleNamespace(matched_count=1)


class FakeSessions:
    def __init__(self):
        self.deleted_query = None

    async def delete_many(self, query):
        self.deleted_query = query


@pytest.mark.asyncio
async def test_admin_can_change_password_and_revoke_other_sessions(monkeypatch):
    account = {
        "id": "admin-id",
        "password_hash": hash_password("Old-password-1"),
    }
    users = FakeUsers(account)
    sessions = FakeSessions()
    monkeypatch.setattr(auth_router, "db", SimpleNamespace(users=users, sessions=sessions))
    body = auth_router.ChangePasswordRequest(
        current_password="Old-password-1",
        new_password="New-password-2",
        new_password_confirmation="New-password-2",
    )
    request = SimpleNamespace(cookies={SESSION_COOKIE: "current-session"})

    result = await auth_router.change_password(
        body,
        request,
        {"id": "admin-id", "role": "admin"},
    )

    assert result == {"ok": True}
    assert verify_password("New-password-2", account["password_hash"])
    assert sessions.deleted_query == {
        "user_id": "admin-id",
        "id": {"$ne": "current-session"},
    }


@pytest.mark.asyncio
async def test_admin_password_change_rejects_wrong_current_password(monkeypatch):
    account = {
        "id": "admin-id",
        "password_hash": hash_password("Old-password-1"),
    }
    users = FakeUsers(account)
    sessions = FakeSessions()
    monkeypatch.setattr(auth_router, "db", SimpleNamespace(users=users, sessions=sessions))
    body = auth_router.ChangePasswordRequest(
        current_password="incorrect-password",
        new_password="New-password-2",
        new_password_confirmation="New-password-2",
    )
    request = SimpleNamespace(cookies={SESSION_COOKIE: "current-session"})

    with pytest.raises(HTTPException) as error:
        await auth_router.change_password(
            body,
            request,
            {"id": "admin-id", "role": "admin"},
        )

    assert error.value.status_code == 400
    assert users.updated is None
    assert sessions.deleted_query is None
