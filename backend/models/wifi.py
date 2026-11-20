"""Pydantic v2 models for the WiFi billing app.

Each model has a hand-written TS mirror in frontend/src/lib/types.ts — keep both
sides in sync in the same edit (nothing infers across the HTTP boundary).
"""

import uuid
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _id() -> str:
    return str(uuid.uuid4())


class AdminUser(BaseModel):
    id: str = Field(default_factory=_id)
    username: str
    display_name: str = ""
    role: Literal["admin", "staff"] = "admin"


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    display_name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=8, max_length=128)


class OmzetBulan(BaseModel):
    period: str
    total: int


class DashboardStats(BaseModel):
    periode: str
    today: str
    total_pelanggan: int
    pelanggan_lunas: int
    pelanggan_nunggak: int
    nominal_nunggak: int
    omzet_bulan_ini: int
    omzet_total: int
    omzet_6_bulan: list[OmzetBulan]


class Meta(BaseModel):
    today: str
    period: str


class Package(BaseModel):
    id: str = Field(default_factory=_id)
    name: str
    speed_mbps: int
    price: int
    description: str = ""
    created_at: datetime = Field(default_factory=_now)


class PackageCreate(BaseModel):
    name: str = Field(min_length=1)
    speed_mbps: int = Field(ge=1)
    price: int = Field(ge=0)
    description: str = ""


class PackageUpdate(BaseModel):
    name: str | None = None
    speed_mbps: int | None = None
    price: int | None = None
    description: str | None = None


class Payment(BaseModel):
    id: str = Field(default_factory=_id)
    customer_id: str
    customer_name: str = ""
    period: str  # "YYYY-MM"
    amount: int
    method: str = "Tunai"
    paid_at: str = ""  # "YYYY-MM-DD"
    note: str = ""
    recorded_by_username: str | None = None
    recorded_by_name: str | None = None
    created_at: datetime = Field(default_factory=_now)


class AuditEvent(BaseModel):
    id: str = Field(default_factory=_id)
    entity_id: str
    action: Literal[
        "payment.deleted",
        "customer.deleted",
        "customer.bulk_deleted",
        "customer.deactivated",
        "customer.reactivated",
    ]
    actor_username: str
    actor_name: str = ""
    customer_name: str
    reason: str = ""
    period: str = ""
    amount: int | None = None
    related_payment_count: int = 0
    related_payment_periods: list[str] = Field(default_factory=list)
    deleted_customer_count: int = 0
    created_at: datetime = Field(default_factory=_now)


class PaymentCreate(BaseModel):
    customer_id: str = Field(min_length=1)
    period: str = Field(min_length=1)
    amount: int | None = Field(default=None, ge=0)
    method: str = "Tunai"
    note: str = ""


class CustomerStatusChange(BaseModel):
    status: Literal["active", "inactive"]
    changed_at: datetime
    changed_by_username: str
    changed_by_name: str
    reason: str = ""


class Customer(BaseModel):
    id: str = Field(default_factory=_id)
    name: str
    address: str
    phone: str
    package_id: str | None = None
    package_name: str = ""
    speed_mbps: int | None = None
    monthly_fee: int
    due_day: int = 5
    is_active: bool = True
    status_history: list[CustomerStatusChange] = Field(default_factory=list)
    # computed on read from this period's payments — never stored
    status_bulan_ini: Literal["lunas", "nunggak"] = "nunggak"
    created_at: datetime = Field(default_factory=_now)


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1)
    address: str = Field(min_length=1)
    phone: str = Field(min_length=1)
    package_id: str | None = None
    monthly_fee: int | None = Field(default=None, ge=0)  # defaults to the package price
    due_day: int = Field(default=5, ge=1, le=28)


class CustomerUpdate(BaseModel):
    name: str | None = None
    address: str | None = None
    phone: str | None = None
    package_id: str | None = None
    monthly_fee: int | None = Field(default=None, ge=0)
    due_day: int | None = Field(default=None, ge=1, le=28)


class CustomerStatusUpdate(BaseModel):
    is_active: bool
    reason: str = Field(default="", max_length=200)


class BulkCustomerDeleteRequest(BaseModel):
    confirmation: Literal["HAPUS SEMUA"]


class BulkCustomerDeleteResult(BaseModel):
    deleted_customers: int
    deleted_payments: int
    files_marked_deleted: int


class CustomerDetail(Customer):
    payments: list[Payment] = []


class BankAccount(BaseModel):
    bank: str
    number: str
    holder: str


class CompanySettings(BaseModel):
    name: str
    tagline: str = ""
    address: str = ""
    phone: str = ""
    collector: str = ""
    banks: list[BankAccount] = []
    logo: str = ""  # data URL (image/png|jpeg|webp) or "" for the default icon


class CompanySettingsUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    tagline: str = Field(default="", max_length=120)
    address: str = Field(default="", max_length=200)
    phone: str = Field(default="", max_length=40)
    collector: str = Field(default="", max_length=80)
    banks: list[BankAccount] = Field(default_factory=list, max_length=5)
    logo: str = ""


class MethodTotal(BaseModel):
    method: str
    count: int
    total: int


class MonthlyReport(BaseModel):
    period: str
    generated_on: str
    total_pelanggan: int
    pelanggan_lunas: int
    pelanggan_nunggak: int
    persen_lunas: int
    omzet: int
    nominal_nunggak: int
    jumlah_transaksi: int
    per_metode: list[MethodTotal]


class ImportRowError(BaseModel):
    row: int
    message: str


class ImportResult(BaseModel):
    created: int
    updated: int
    errors: list[ImportRowError]


class FileRecord(BaseModel):
    id: str = Field(default_factory=_id)
    owner_type: Literal["payment", "customer"]
    owner_id: str
    customer_id: str
    category: str = "lainnya"  # bukti_transfer | ktp | foto_rumah | foto_perangkat | lainnya
    original_filename: str
    content_type: str
    size: int
    created_at: datetime = Field(default_factory=_now)
