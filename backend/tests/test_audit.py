import os
import uuid
from pathlib import Path

import httpx
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def test_staff_payment_and_deletion_audit(client):
    admin_login = client.post(
        "/auth/login",
        json={
            "username": os.environ.get("ADMIN_USERNAME", "admin"),
            "password": os.environ.get("ADMIN_PASSWORD", "admin123"),
        },
    )
    assert admin_login.status_code == 200

    identifier = uuid.uuid4().hex[:12]
    username = f"audit-{identifier}"
    staff_user = None
    customer_id = None
    payment_id = None
    older_payment_id = None
    status_payment_id = None

    try:
        response = client.post(
            "/users",
            json={
                "username": username,
                "display_name": "Petugas Audit",
                "password": f"Audit-{identifier}",
            },
        )
        assert response.status_code == 201
        staff_user = response.json()

        duplicate = client.post(
            "/users",
            json={
                "username": username,
                "display_name": "Nama Lain",
                "password": f"Audit-{identifier}",
            },
        )
        assert duplicate.status_code == 409

        with httpx.Client(base_url=str(client.base_url), timeout=30.0) as staff:
            login = staff.post(
                "/auth/login",
                json={"username": username, "password": f"Audit-{identifier}"},
            )
            assert login.status_code == 200
            assert login.json()["display_name"] == "Petugas Audit"
            assert staff.get("/users").status_code == 403

            customer = staff.post(
                "/customers",
                json={
                    "name": f"Pelanggan Audit {identifier}",
                    "address": "Alamat pengujian",
                    "phone": "0800000000",
                    "monthly_fee": 100000,
                    "due_day": 5,
                },
            )
            assert customer.status_code == 201
            customer_id = customer.json()["id"]

            period = staff.get("/meta").json()["period"]
            payment = staff.post(
                "/payments",
                json={
                    "customer_id": customer_id,
                    "period": period,
                    "amount": 100000,
                    "method": "Tunai",
                },
            )
            assert payment.status_code == 201
            payment_id = payment.json()["id"]
            assert payment.json()["recorded_by_username"] == username
            assert payment.json()["recorded_by_name"] == "Petugas Audit"

            year, month = map(int, period.split("-"))
            older_period = (
                f"{year - 1:04d}-12" if month == 1 else f"{year:04d}-{month - 1:02d}"
            )
            older_payment = staff.post(
                "/payments",
                json={
                    "customer_id": customer_id,
                    "period": older_period,
                    "amount": 100000,
                    "method": "Tunai",
                },
            )
            assert older_payment.status_code == 201
            older_payment_id = older_payment.json()["id"]
            historical_report_before = staff.get(
                f"/reports/monthly?period={older_period}"
            ).json()

            deleted = staff.delete(f"/payments/{payment_id}")
            assert deleted.status_code == 204
            events = staff.get("/audit")
            assert events.status_code == 200
            payment_event = next(
                event for event in events.json() if event["entity_id"] == payment_id
            )
            assert payment_event["action"] == "payment.deleted"
            assert payment_event["actor_username"] == username
            assert payment_event["actor_name"] == "Petugas Audit"

            deactivated = staff.patch(
                f"/customers/{customer_id}/status",
                json={"is_active": False, "reason": "Berhenti berlangganan"},
            )
            assert deactivated.status_code == 200
            assert deactivated.json()["is_active"] is False
            assert deactivated.json()["status_history"][-1]["changed_by_username"] == username
            assert all(
                customer["id"] != customer_id for customer in staff.get("/customers").json()
            )
            inactive = staff.get("/customers?subscription_status=inactive")
            assert inactive.status_code == 200
            assert any(customer["id"] == customer_id for customer in inactive.json())
            historical_report_after = staff.get(
                f"/reports/monthly?period={older_period}"
            ).json()
            assert historical_report_after["total_pelanggan"] == historical_report_before[
                "total_pelanggan"
            ]
            assert historical_report_after["pelanggan_lunas"] == historical_report_before[
                "pelanggan_lunas"
            ]

            old_history = staff.get(f"/customers/{customer_id}")
            assert old_history.status_code == 200
            assert [payment["id"] for payment in old_history.json()["payments"]] == [
                older_payment_id
            ]
            blocked_payment = staff.post(
                "/payments",
                json={
                    "customer_id": customer_id,
                    "period": period,
                    "amount": 100000,
                    "method": "Tunai",
                },
            )
            assert blocked_payment.status_code == 409

            reactivated = staff.patch(
                f"/customers/{customer_id}/status",
                json={"is_active": True},
            )
            assert reactivated.status_code == 200
            assert reactivated.json()["is_active"] is True
            status_payment = staff.post(
                "/payments",
                json={
                    "customer_id": customer_id,
                    "period": period,
                    "amount": 100000,
                    "method": "Tunai",
                },
            )
            assert status_payment.status_code == 201
            status_payment_id = status_payment.json()["id"]
            assert staff.delete(f"/payments/{status_payment_id}").status_code == 204
            status_payment_id = None

            status_events = [
                event
                for event in staff.get("/audit").json()
                if event["entity_id"] == customer_id
                and event["action"] in {"customer.deactivated", "customer.reactivated"}
            ]
            assert {event["action"] for event in status_events} == {
                "customer.deactivated",
                "customer.reactivated",
            }
            deactivation_event = next(
                event for event in status_events if event["action"] == "customer.deactivated"
            )
            assert deactivation_event["actor_username"] == username
            assert deactivation_event["reason"] == "Berhenti berlangganan"

            deleted_customer = staff.delete(f"/customers/{customer_id}")
            assert deleted_customer.status_code == 204
            customer_events = staff.get("/audit").json()
            customer_event = next(
                event for event in customer_events if event["entity_id"] == customer_id
            )
            assert customer_event["action"] == "customer.deleted"
            assert customer_event["customer_name"] == customer.json()["name"]
            assert customer_event["actor_username"] == username
            assert customer_event["related_payment_count"] == 1
            assert customer_event["related_payment_periods"] == [older_period]
    finally:
        if payment_id:
            client.delete(f"/payments/{payment_id}")
        if older_payment_id:
            client.delete(f"/payments/{older_payment_id}")
        if status_payment_id:
            client.delete(f"/payments/{status_payment_id}")
        if customer_id:
            client.delete(f"/customers/{customer_id}")
        if staff_user:
            client.delete(f"/users/{staff_user['id']}")
        mongo = MongoClient(os.environ["MONGO_URL"])
        try:
            mongo[os.environ["DB_NAME"]].audit_logs.delete_many(
                {"actor_username": username}
            )
        finally:
            mongo.close()
