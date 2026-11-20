"""Dashboard statistics + server date meta (today / periode berjalan, WIB)."""

from fastapi import APIRouter, Depends

from lib.auth import get_current_user
from lib.dates import current_period, today_iso
from lib.db import db
from models.wifi import DashboardStats, Meta, OmzetBulan

router = APIRouter(tags=["dashboard"])


def _last_periods(current: str, count: int) -> list[str]:
    year, month = int(current[:4]), int(current[5:7])
    periods = []
    for offset in range(count - 1, -1, -1):
        total = year * 12 + (month - 1) - offset
        periods.append(f"{total // 12:04d}-{total % 12 + 1:02d}")
    return periods


@router.get("/dashboard", response_model=DashboardStats)
async def dashboard(user: dict = Depends(get_current_user)):
    periode = current_period()
    customers = await db.customers.find({"is_active": {"$ne": False}}).to_list(2000)
    payments = await db.payments.find().to_list(20000)

    paid_ids = {p["customer_id"] for p in payments if p.get("period") == periode}
    lunas = sum(1 for c in customers if c["id"] in paid_ids)
    nunggak = [c for c in customers if c["id"] not in paid_ids]

    per_period: dict[str, int] = {}
    for p in payments:
        per_period[p["period"]] = per_period.get(p["period"], 0) + p["amount"]

    return DashboardStats(
        periode=periode,
        today=today_iso(),
        total_pelanggan=len(customers),
        pelanggan_lunas=lunas,
        pelanggan_nunggak=len(nunggak),
        nominal_nunggak=sum(c["monthly_fee"] for c in nunggak),
        omzet_bulan_ini=per_period.get(periode, 0),
        omzet_total=sum(p["amount"] for p in payments),
        omzet_6_bulan=[
            OmzetBulan(period=p, total=per_period.get(p, 0)) for p in _last_periods(periode, 6)
        ],
    )


@router.get("/meta", response_model=Meta)
async def meta(user: dict = Depends(get_current_user)):
    return Meta(today=today_iso(), period=current_period())
