"""Idempotent seed: admin account, internet packages, sample customers + payment history.

Run: cd /app/backend && python seed.py
"""

import asyncio
import uuid
from datetime import datetime, timedelta, timezone

from lib.auth import hash_password
from lib.dates import current_period, today_iso
from lib.db import db, ensure_indexes

ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "admin123"

PACKAGES = [
    {
        "name": "Paket Hemat 10 Mbps",
        "speed_mbps": 10,
        "price": 100000,
        "description": "Cukup untuk 3-5 perangkat, browsing dan media sosial",
    },
    {
        "name": "Paket Keluarga 20 Mbps",
        "speed_mbps": 20,
        "price": 150000,
        "description": "Ideal untuk keluarga, streaming HD dan belajar online",
    },
    {
        "name": "Paket Sultan 50 Mbps",
        "speed_mbps": 50,
        "price": 250000,
        "description": "Untuk WFH, gaming, dan banyak perangkat sekaligus",
    },
]

# (nama, alamat, no hp, indeks paket, jatuh tempo)
CUSTOMERS = [
    ("Budi Santoso", "Jl. Melati No. 14 RT 02/05, Sukamaju", "0812-3456-7801", 1, 5),
    ("Siti Rahma", "Jl. Anggrek No. 7 RT 03/04, Sukamaju", "0813-9876-5402", 0, 5),
    ("Agus Pratama", "Jl. Kenanga No. 21 RT 01/02, Sukamaju", "0821-2222-3303", 2, 10),
    ("Dewi Lestari", "Jl. Mawar No. 3 RT 02/02, Sukamaju", "0856-1111-2204", 1, 10),
    ("Joko Susilo", "Jl. Flamboyan No. 18 RT 04/06, Sukamaju", "0878-3333-4405", 0, 5),
    ("Rina Marlina", "Jl. Dahlia No. 9 RT 03/05, Sukamaju", "0812-7777-8806", 1, 10),
    ("Hendra Gunawan", "Jl. Cempaka No. 32 RT 05/07, Sukamaju", "0819-4444-5507", 2, 15),
    ("Fitri Handayani", "Jl. Teratai No. 2 RT 01/03, Sukamaju", "0822-5555-6608", 0, 15),
    ("Bambang Wibowo", "Jl. Kamboja No. 11 RT 02/04, Sukamaju", "0838-6666-7709", 1, 15),
    ("Ayu Kusuma", "Jl. Sakura No. 25 RT 04/01, Sukamaju", "0812-8888-9910", 2, 20),
    ("Rizki Nugraha", "Jl. Bougenville No. 6 RT 03/02, Sukamaju", "0851-9999-0011", 0, 20),
    ("Maya Sari", "Jl. Tulip No. 17 RT 05/03, Sukamaju", "0827-1234-5612", 1, 20),
]

METHODS = ["Tunai", "Transfer BCA", "QRIS", "Tunai", "Transfer BRI", "Transfer Mandiri"]


def shift_period(period: str, months: int) -> str:
    year, month = int(period[:4]), int(period[5:7])
    total = year * 12 + (month - 1) + months
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


async def main() -> None:
    await ensure_indexes()

    if await db.users.count_documents({}) == 0:
        await db.users.insert_one(
            {
                "id": str(uuid.uuid4()),
                "username": ADMIN_USERNAME,
                "password_hash": hash_password(ADMIN_PASSWORD),
                "created_at": datetime.now(timezone.utc),
            }
        )
        print(f"Akun admin dibuat: {ADMIN_USERNAME} / {ADMIN_PASSWORD}")

    if await db.packages.count_documents({}) > 0 or await db.customers.count_documents({}) > 0:
        print("Data seed sudah ada — dilewati.")
        return

    package_ids: list[str] = []
    for package in PACKAGES:
        doc = {**package, "id": str(uuid.uuid4()), "created_at": datetime.now(timezone.utc)}
        await db.packages.insert_one(doc)
        package_ids.append(doc["id"])

    periode = current_period()
    today = today_iso()

    for index, (name, address, phone, package_index, due_day) in enumerate(CUSTOMERS):
        package = PACKAGES[package_index]
        customer_id = str(uuid.uuid4())
        await db.customers.insert_one(
            {
                "id": customer_id,
                "name": name,
                "address": address,
                "phone": phone,
                "package_id": package_ids[package_index],
                "package_name": package["name"],
                "speed_mbps": package["speed_mbps"],
                "monthly_fee": package["price"],
                "due_day": due_day,
                "created_at": datetime.now(timezone.utc) - timedelta(days=100),
            }
        )

        # Pola: 0-6 lunas bulan ini; 7-9 nunggak bulan ini; 10-11 nunggak dua bulan.
        periods = [shift_period(periode, -2), shift_period(periode, -1)]
        if index <= 6:
            periods.append(periode)

        for period in periods:
            paid_at = today if period == periode else f"{period}-{min(due_day, 28):02d}"
            await db.payments.insert_one(
                {
                    "id": str(uuid.uuid4()),
                    "customer_id": customer_id,
                    "customer_name": name,
                    "period": period,
                    "amount": package["price"],
                    "method": METHODS[index % len(METHODS)],
                    "paid_at": paid_at,
                    "note": "",
                    "created_at": datetime.now(timezone.utc),
                }
            )

    print(
        f"Seed selesai: {len(PACKAGES)} paket, {len(CUSTOMERS)} pelanggan, "
        "riwayat pembayaran 3 bulan terakhir."
    )


asyncio.run(main())
