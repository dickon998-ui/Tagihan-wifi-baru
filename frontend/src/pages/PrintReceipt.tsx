import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import PrintShell, { LetterHead } from "@/components/PrintShell";
import { apiGet } from "@/lib/api";
import { useBusiness } from "@/lib/business";
import { dateLabel, periodLabel, rupiah, terbilang } from "@/lib/format";
import type { CustomerDetail, Payment } from "@/lib/types";

function Row({ label, children, testid }: { label: string; children: React.ReactNode; testid?: string }) {
  return (
    <div className="grid grid-cols-[180px_1fr] gap-2 border-b border-dashed border-[#D1D5DB] py-2.5">
      <span className="text-[#4B5563]">{label}</span>
      <span className="font-medium" data-testid={testid}>{children}</span>
    </div>
  );
}

export default function PrintReceipt() {
  const BUSINESS = useBusiness();
  const { id = "" } = useParams();
  const payment = useQuery({ queryKey: ["payment", id], queryFn: () => apiGet<Payment>(`/payments/${id}`) });
  const p = payment.isError ? undefined : payment.data;
  const customer = useQuery({
    queryKey: ["customer", p?.customer_id],
    queryFn: () => apiGet<CustomerDetail>(`/customers/${p?.customer_id}`),
    enabled: !!p,
  });
  const c = customer.data;
  const number = p ? `KW/${p.period.replace("-", "")}/${p.id.slice(0, 6).toUpperCase()}` : "KW/—";

  return (
    <PrintShell backTo={p ? `/pelanggan/${p.customer_id}` : "/pelanggan"}>
      <LetterHead title="KUITANSI" number={number} />
      {!p ? (
        <p className="py-16 text-center text-sm text-[#4B5563]" data-testid="receipt-loading">
          {payment.isError ? "Data pembayaran tidak dapat dimuat." : "Memuat kuitansi..."}
        </p>
      ) : (
        <div data-testid="receipt-sheet">
          <p className="mt-6 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#4B5563]">Bukti Pembayaran Internet</p>
          <div className="mt-4 text-sm">
            <Row label="Telah terima dari" testid="receipt-customer-name">{c?.name ?? p.customer_name}</Row>
            {c && <Row label="Alamat">{c.address}</Row>}
            {c && <Row label="No HP"><span className="font-mono">{c.phone}</span></Row>}
            <Row label="Untuk pembayaran">
              Tagihan internet {c?.package_name ? `${c.package_name} ` : ""}periode <b data-testid="receipt-period">{periodLabel(p.period)}</b>
            </Row>
            <Row label="Tanggal bayar" testid="receipt-paid-at">{dateLabel(p.paid_at)}</Row>
            {(p.recorded_by_name || p.recorded_by_username) && (
              <Row label="Dicatat oleh">{p.recorded_by_name || p.recorded_by_username}</Row>
            )}
            <Row label="Metode">{p.method}</Row>
            {p.note && <Row label="Catatan">{p.note}</Row>}
            <Row label="Terbilang"><i>{terbilang(p.amount)}</i></Row>
          </div>

          <div className="mt-8 flex items-end justify-between gap-6">
            <div className="relative">
              <div className="rounded-lg border-2 border-[#0284C7] bg-[#E0F2FE] px-6 py-3">
                <p className="text-xs text-[#0369A1]">Jumlah</p>
                <p className="font-heading text-3xl font-bold" data-testid="receipt-amount">{rupiah(p.amount)}</p>
              </div>
              <div className="animate-stamp-in pointer-events-none absolute -right-28 -top-6 rotate-[-14deg] rounded-md border-4 border-emerald-600 px-4 py-1 font-heading text-3xl font-black tracking-widest text-emerald-600 opacity-80" data-testid="receipt-lunas-stamp">
                LUNAS
              </div>
            </div>
            <div className="text-center text-sm">
              <p className="text-[#4B5563]">{dateLabel(p.paid_at)}</p>
              <p className="text-[#4B5563]">Penerima,</p>
              <div className="h-16" />
              <p className="w-48 border-t border-[#111827] pt-1 font-semibold">{BUSINESS.collector}</p>
            </div>
          </div>
          <p className="mt-10 text-center text-xs text-[#4B5563]">Kuitansi ini sah sebagai bukti pembayaran. Terima kasih — {BUSINESS.name}.</p>
        </div>
      )}
    </PrintShell>
  );
}
