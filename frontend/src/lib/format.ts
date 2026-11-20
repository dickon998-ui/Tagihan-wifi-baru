import { ApiError } from "@/lib/api";

const RUPIAH = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export const rupiah = (n: number) => RUPIAH.format(n);

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** "2026-03" → "Maret 2026" */
export function periodLabel(period: string): string {
  const [y, m] = period.split("-");
  return `${BULAN[Number(m) - 1] ?? m} ${y}`;
}

/** "2026-03-10" → "10 Maret 2026" */
export function dateLabel(iso: string): string {
  if (!iso) return "-";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${Number(d)} ${BULAN[Number(m) - 1] ?? m} ${y}`;
}

export function shiftPeriod(period: string, months: number): string {
  const y = Number(period.slice(0, 4));
  const m = Number(period.slice(5, 7));
  const total = y * 12 + (m - 1) + months;
  return `${String(Math.floor(total / 12)).padStart(4, "0")}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Periode dari (current + forward) mundur ke (current - back), terbaru dulu. */
export function periodOptions(current: string, back = 12, forward = 2): string[] {
  const out: string[] = [];
  for (let i = forward; i >= -back; i--) out.push(shiftPeriod(current, i));
  return out;
}

export function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export function waLink(phone: string, message: string): string {
  return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(message)}`;
}

export function reminderMessage(name: string, amount: number, period: string, business: string): string {
  return (
    `Halo Bapak/Ibu ${name}, kami dari ${business} ingin mengingatkan tagihan internet ` +
    `periode ${periodLabel(period)} sebesar ${rupiah(amount)}. ` +
    `Mohon segera melakukan pembayaran. Abaikan pesan ini bila sudah membayar. Terima kasih 🙏`
  );
}

const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

function eja(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${eja(n - 10)} belas`;
  if (n < 100) return `${eja(Math.floor(n / 10))} puluh${n % 10 ? ` ${eja(n % 10)}` : ""}`;
  if (n < 200) return `seratus${n - 100 ? ` ${eja(n - 100)}` : ""}`;
  if (n < 1000) return `${eja(Math.floor(n / 100))} ratus${n % 100 ? ` ${eja(n % 100)}` : ""}`;
  if (n < 2000) return `seribu${n - 1000 ? ` ${eja(n - 1000)}` : ""}`;
  if (n < 1_000_000) return `${eja(Math.floor(n / 1000))} ribu${n % 1000 ? ` ${eja(n % 1000)}` : ""}`;
  if (n < 1_000_000_000)
    return `${eja(Math.floor(n / 1_000_000))} juta${n % 1_000_000 ? ` ${eja(n % 1_000_000)}` : ""}`;
  return `${eja(Math.floor(n / 1_000_000_000))} miliar${n % 1_000_000_000 ? ` ${eja(n % 1_000_000_000)}` : ""}`;
}

/** 150000 → "Seratus lima puluh ribu rupiah" */
export function terbilang(n: number): string {
  if (n <= 0) return "Nol rupiah";
  const text = eja(Math.floor(n)).trim();
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} rupiah`;
}

/** Pesan error ramah dari ApiError (FastAPI detail string atau daftar validasi). */
export function errorMessage(err: unknown, fallback = "Terjadi kesalahan, coba lagi"): string {
  if (err instanceof ApiError) {
    const body = err.body as { detail?: unknown } | null;
    if (typeof body?.detail === "string") return body.detail;
    if (Array.isArray(body?.detail)) return "Data yang diisi belum lengkap atau tidak valid";
  }
  return fallback;
}
