from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from lib.auth import get_current_admin
from models.wifi import BulkCustomerDeleteRequest
from routers import customers as customer_router


class FakeCollection:
    def __init__(self, *, deleted_count=0, modified_count=0):
        self.deleted_count = deleted_count
        self.modified_count = modified_count
        self.inserted_documents = []

    async def delete_many(self, query):
        assert query == {}
        return SimpleNamespace(deleted_count=self.deleted_count)

    async def update_many(self, query, update):
        assert query == {"is_deleted": {"$ne": True}}
        assert update == {"$set": {"is_deleted": True}}
        return SimpleNamespace(modified_count=self.modified_count)

    async def insert_one(self, document):
        self.inserted_documents.append(document)


@pytest.mark.asyncio
async def test_bulk_delete_removes_customer_data_and_records_admin(monkeypatch):
    customers = FakeCollection(deleted_count=3)
    payments = FakeCollection(deleted_count=5)
    files = FakeCollection(modified_count=2)
    audit_logs = FakeCollection()
    monkeypatch.setattr(
        customer_router,
        "db",
        SimpleNamespace(
            customers=customers,
            payments=payments,
            files=files,
            audit_logs=audit_logs,
        ),
    )

    result = await customer_router.delete_all_customers(
        BulkCustomerDeleteRequest(confirmation="HAPUS SEMUA"),
        {"username": "admin", "display_name": "Administrator"},
    )

    assert result.model_dump() == {
        "deleted_customers": 3,
        "deleted_payments": 5,
        "files_marked_deleted": 2,
    }
    assert len(audit_logs.inserted_documents) == 1
    event = audit_logs.inserted_documents[0]
    assert event["action"] == "customer.bulk_deleted"
    assert event["actor_username"] == "admin"
    assert event["deleted_customer_count"] == 3
    assert event["related_payment_count"] == 5


@pytest.mark.asyncio
async def test_staff_cannot_pass_admin_guard():
    with pytest.raises(HTTPException) as error:
        await get_current_admin({"username": "staff", "role": "staff"})

    assert error.value.status_code == 403
