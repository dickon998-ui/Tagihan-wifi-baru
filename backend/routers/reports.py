"""Laporan bulanan: ringkasan JSON + unduhan PDF (reportlab)."""

import base64
import io
import re

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from lib.auth import get_current_user
from lib.dates import current_period, today_iso
from lib.settings import get_settings
from lib.stats import date_label, period_label, period_stats, rupiah
from models.wifi import MonthlyReport

router = APIRouter(prefix="/reports", tags=["reports"])

PERIOD_PATTERN = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
ACCENT = colors.HexColor("#0284C7")
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#4B5563")
BORDER = colors.HexColor("#D1D5DB")
SOFT = colors.HexColor("#F1F5F9")


def _check_period(period: str | None) -> str:
    period = period or current_period()
    if not PERIOD_PATTERN.match(period):
        raise HTTPException(status_code=422, detail="Periode harus berformat YYYY-MM")
    return period


async def _report(period: str) -> MonthlyReport:
    return MonthlyReport(**await period_stats(period), generated_on=today_iso())


@router.get("/monthly", response_model=MonthlyReport)
async def monthly_report(period: str | None = Query(default=None), user: dict = Depends(get_current_user)):
    return await _report(_check_period(period))


def _logo_reader(logo: str) -> ImageReader | None:
    if not logo.startswith("data:image/"):
        return None
    try:
        return ImageReader(io.BytesIO(base64.b64decode(logo.split(",", 1)[1])))
    except Exception:
        return None


def _render_pdf(report: MonthlyReport, company: dict) -> bytes:
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    left, right = 20 * mm, width - 20 * mm
    pdf.setTitle(f"Laporan Bulanan {period_label(report.period)} - {company['name']}")

    # Kop surat
    top = height - 20 * mm
    text_x = left
    logo = _logo_reader(company.get("logo", ""))
    if logo:
        pdf.drawImage(logo, left, top - 16 * mm, width=16 * mm, height=16 * mm, preserveAspectRatio=True, mask="auto")
        text_x = left + 20 * mm
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(text_x, top - 5 * mm, company["name"])
    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(MUTED)
    pdf.drawString(text_x, top - 10 * mm, company.get("tagline", ""))
    pdf.drawString(text_x, top - 14.5 * mm, " · ".join(x for x in [company.get("address"), company.get("phone")] if x))

    pdf.setFillColor(ACCENT)
    pdf.setFont("Helvetica-Bold", 15)
    pdf.drawRightString(right, top - 5 * mm, "LAPORAN BULANAN")
    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(MUTED)
    pdf.drawRightString(right, top - 10 * mm, f"Periode {period_label(report.period)}")
    pdf.drawRightString(right, top - 14.5 * mm, f"Dibuat {date_label(report.generated_on)}")

    pdf.setStrokeColor(ACCENT)
    pdf.setLineWidth(1.5)
    pdf.line(left, top - 20 * mm, right, top - 20 * mm)

    # Judul ringkasan
    y = top - 32 * mm
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(left, y, f"Ringkasan Tagihan Internet — {period_label(report.period)}")

    # Kotak angka 2 kolom x 4 baris
    cards = [
        ("Jumlah Pelanggan", str(report.total_pelanggan), "pelanggan terdaftar"),
        ("Omzet Periode Ini", rupiah(report.omzet), f"{report.jumlah_transaksi} transaksi pembayaran"),
        ("Pelanggan Lunas", str(report.pelanggan_lunas), f"{report.persen_lunas}% dari total pelanggan"),
        ("Pelanggan Nunggak", str(report.pelanggan_nunggak), f"{100 - report.persen_lunas if report.total_pelanggan else 0}% dari total pelanggan"),
        ("Belum Tertagih", rupiah(report.nominal_nunggak), "total tagihan pelanggan nunggak"),
        ("Potensi Omzet", rupiah(report.omzet + report.nominal_nunggak), "jika semua pelanggan lunas"),
    ]
    gap = 6 * mm
    card_w = (right - left - gap) / 2
    card_h = 24 * mm
    y -= 6 * mm
    for i, (label, value, hint) in enumerate(cards):
        col, row = i % 2, i // 2
        x = left + col * (card_w + gap)
        cy = y - (row + 1) * card_h - row * gap
        pdf.setFillColor(colors.white)
        pdf.setStrokeColor(BORDER)
        pdf.setLineWidth(0.8)
        pdf.roundRect(x, cy, card_w, card_h, 3 * mm, stroke=1, fill=1)
        pdf.setFillColor(ACCENT)
        pdf.rect(x, cy + 3 * mm, 1.2 * mm, card_h - 6 * mm, stroke=0, fill=1)
        pdf.setFillColor(MUTED)
        pdf.setFont("Helvetica", 9)
        pdf.drawString(x + 6 * mm, cy + card_h - 7 * mm, label)
        pdf.setFillColor(INK)
        pdf.setFont("Helvetica-Bold", 17)
        pdf.drawString(x + 6 * mm, cy + card_h - 15 * mm, value)
        pdf.setFillColor(MUTED)
        pdf.setFont("Helvetica", 8)
        pdf.drawString(x + 6 * mm, cy + 4 * mm, hint)
    y = y - 3 * card_h - 2 * gap - 8 * mm

    # Progres pelunasan
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(left, y, f"Tingkat pelunasan: {report.persen_lunas}%")
    bar_y = y - 6 * mm
    pdf.setFillColor(SOFT)
    pdf.roundRect(left, bar_y, right - left, 4 * mm, 2 * mm, stroke=0, fill=1)
    if report.persen_lunas:
        pdf.setFillColor(colors.HexColor("#10B981"))
        pdf.roundRect(left, bar_y, (right - left) * report.persen_lunas / 100, 4 * mm, 2 * mm, stroke=0, fill=1)
    y = bar_y - 12 * mm

    # Tabel per metode pembayaran
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(left, y, "Penerimaan per Metode Pembayaran")
    y -= 4 * mm
    row_h = 8 * mm
    cols = [left, left + 85 * mm, left + 120 * mm]
    pdf.setFillColor(SOFT)
    pdf.rect(left, y - row_h, right - left, row_h, stroke=0, fill=1)
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(cols[0] + 3 * mm, y - 5.5 * mm, "Metode")
    pdf.drawString(cols[1] + 3 * mm, y - 5.5 * mm, "Transaksi")
    pdf.drawRightString(right - 3 * mm, y - 5.5 * mm, "Jumlah")
    rows = [(m.method, str(m.count), rupiah(m.total)) for m in report.per_metode] or [("Belum ada pembayaran", "0", rupiah(0))]
    rows.append(("Total", str(report.jumlah_transaksi), rupiah(report.omzet)))
    pdf.setStrokeColor(BORDER)
    for i, (method, count, total) in enumerate(rows):
        ry = y - (i + 2) * row_h
        is_total = i == len(rows) - 1
        pdf.setFont("Helvetica-Bold" if is_total else "Helvetica", 9)
        pdf.line(left, ry + row_h, right, ry + row_h)
        pdf.drawString(cols[0] + 3 * mm, ry + 2.5 * mm, method)
        pdf.drawString(cols[1] + 3 * mm, ry + 2.5 * mm, count)
        pdf.drawRightString(right - 3 * mm, ry + 2.5 * mm, total)
    pdf.line(left, y - (len(rows) + 1) * row_h, right, y - (len(rows) + 1) * row_h)
    y = y - (len(rows) + 1) * row_h - 15 * mm

    # Tanda tangan
    sign_x = right - 55 * mm
    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(MUTED)
    pdf.drawCentredString(sign_x + 27.5 * mm, y, date_label(report.generated_on))
    pdf.drawCentredString(sign_x + 27.5 * mm, y - 5 * mm, "Dibuat oleh,")
    pdf.setStrokeColor(INK)
    pdf.line(sign_x, y - 25 * mm, right, y - 25 * mm)
    pdf.setFillColor(INK)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawCentredString(sign_x + 27.5 * mm, y - 30 * mm, company.get("collector") or "Admin")

    pdf.setFont("Helvetica", 7.5)
    pdf.setFillColor(MUTED)
    pdf.drawCentredString(width / 2, 12 * mm, f"Laporan otomatis dari aplikasi tagihan {company['name']}")
    pdf.showPage()
    pdf.save()
    return buf.getvalue()


@router.get("/monthly.pdf")
async def monthly_report_pdf(period: str | None = Query(default=None), user: dict = Depends(get_current_user)):
    period = _check_period(period)
    content = _render_pdf(await _report(period), await get_settings())
    filename = f"laporan-{period}.pdf"
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
