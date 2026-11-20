"""Statistik per periode (YYYY-MM) — dipakai dashboard dan laporan bulanan."""

from datetime import datetime, timezone

from lib.dates import aware_utc
from lib.db import db

BULAN = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]


def period_label(period: str) -> str:
    return f"{BULAN[int(period[5:7]) - 1]} {period[:4]}"


def date_label(iso: str) -> str:
    y, m, d = iso[:10].split("-")
    return f"{int(d)} {BULAN[int(m) - 1]} {y}"


def rupiah(n: int) -> str:
    return "Rp " + f"{n:,}".replace(",", ".")


def _period_end(period: str) -> datetime:
    year, month = int(period[:4]), int(period[5:7])
    return datetime(year + (month == 12), month % 12 + 1, 1, tzinfo=timezone.utc)


def _active_at_period_end(customer: dict, period_end: datetime) -> bool:
    history = customer.get("status_history") or []
    if not history:
        return customer.get("is_active", True)

    active = True
    for event in sorted(history, key=lambda item: aware_utc(item["changed_at"])):
        if aware_utc(event["changed_at"]) >= period_end:
            break
        active = event["status"] == "active"
    return active


async def period_stats(period: str) -> dict:
    """Hitung pelanggan yang aktif dan terdaftar pada akhir periode."""
    end = _period_end(period)
    payments = await db.payments.find({"period": period}, {"_id": 0}).to_list(20000)
    paid_ids = {p["customer_id"] for p in payments}
    customers = await db.customers.find(
        {},
        {
            "_id": 0,
            "id": 1,
            "monthly_fee": 1,
            "created_at": 1,
            "is_active": 1,
            "status_history": 1,
        },
    ).to_list(5000)
    active = [
        c
        for c in customers
        if _active_at_period_end(c, end)
        and (aware_utc(c["created_at"]) < end or c["id"] in paid_ids)
    ]
    lunas = [c for c in active if c["id"] in paid_ids]
    nunggak = [c for c in active if c["id"] not in paid_ids]

    methods: dict[str, dict] = {}
    for p in payments:
        entry = methods.setdefault(p.get("method") or "Lainnya", {"count": 0, "total": 0})
        entry["count"] += 1
        entry["total"] += p["amount"]

    total = len(active)
    return {
        "period": period,
        "total_pelanggan": total,
        "pelanggan_lunas": len(lunas),
        "pelanggan_nunggak": len(nunggak),
        "persen_lunas": round(len(lunas) / total * 100) if total else 0,
        "omzet": sum(p["amount"] for p in payments),
        "nominal_nunggak": sum(c["monthly_fee"] for c in nunggak),
        "jumlah_transaksi": len(payments),
        "per_metode": [
            {"method": k, "count": v["count"], "total": v["total"]}
            for k, v in sorted(methods.items(), key=lambda kv: -kv[1]["total"])
        ],
    }
