import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router-dom";
import PrintShell, { LetterHead } from "@/components/PrintShell";
import { apiGet } from "@/lib/api";
import { useBusiness } from "@/lib/business";
import { dateLabel, periodLabel, rupiah, terbilang } from "@/lib/format";
import type { CustomerDetail, Meta } from "@/lib/types";

export default function PrintInvoice() {
  const BUSINESS = useBusiness();
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const detail = useQuery({ queryKey: ["customer", id], queryFn: () => apiGet<CustomerDetail>(`/customers/${id}`) });
  const meta = useQuery({ queryKey: ["meta"], queryFn: () => apiGet<Meta>("/meta") });

  const c = detail.isError ? undefined : detail.data;
  const period = params.get("periode") || meta.data?.period || "";
  const payment = c?.payments.find((p) => p.period === period);
  const dueDate = period && c ? `${period}-${String(c.due_day).padStart(2, "0")}` : "";
  const number = c && period ? `INV/${period.replace("-", "")}/${c.id.slice(0, 6).toUpperCase()}` : "INV/—";

  return (
    <PrintShell backTo={c ? `/pelanggan/${c.id}` : "/pelanggan"}>
      <LetterHead title="INVOICE" number={number} />
      {!c ? (
        <p className="py-16 text-center text-sm text-[#4B5563]" data-testid="invoice-loading">
          {detail.isError ? "Data tagihan tidak dapat dimuat." : "Memuat tagihan..."}
        </p>
      ) : (
        <div data-testid="invoice-sheet">
          {payment && (
            <div className="animate-stamp-in pointer-events-none absolute left-[42%] top-40 rotate-[-14deg] rounded-md border-4 border-emerald-600 px-4 py-1 font-heading text-3xl font-black tracking-widest text-emerald-600 opacity-80" data-testid="invoice-lunas-stamp">
              LUNAS
            </div>
          )}
          <div className="mt-6 grid grid-cols-2 gap-6 text-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#4B5563]">Ditagihkan kepada</p>
              <p className="mt-1 text-base font-semibold" data-testid="invoice-customer-name">{c.name}</p>
              <p className="text-[#4B5563]">{c.address}</p>
              <p className="font-mono text-[#4B5563]">{c.phone}</p>
            </div>
            <div className="text-right">
              <p><span className="text-[#4B5563]">Periode: </span><b data-testid="invoice-period">{periodLabel(period)}</b></p>
              <p><span className="text-[#4B5563]">Tanggal terbit: </span>{meta.data ? dateLabel(meta.data.today) : "-"}</p>
              <p><span className="text-[#4B5563]">Jatuh tempo: </span><b>{dueDate ? dateLabel(dueDate) : "-"}</b></p>
              <p><span className="text-[#4B5563]">Status: </span><b className={payment ? "text-emerald-700" : "text-red-700"} data-testid="invoice-status">{payment ? "LUNAS" : "BELUM DIBAYAR"}</b></p>
            </div>
          </div>

          <table className="mt-8 w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#F1F5F9] text-left">
                <th className="border border-[#D1D5DB] px-3 py-2">Deskripsi</th>
                <th className="border border-[#D1D5DB] px-3 py-2">Periode</th>
                <th className="border border-[#D1D5DB] px-3 py-2 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-[#D1D5DB] px-3 py-3">
                  Layanan internet {c.package_name || "bulanan"}
                  {c.speed_mbps ? <span className="text-[#4B5563]"> ({c.speed_mbps} Mbps)</span> : null}
                </td>
                <td className="border border-[#D1D5DB] px-3 py-3">{periodLabel(period)}</td>
                <td className="border border-[#D1D5DB] px-3 py-3 text-right font-mono">{rupiah(c.monthly_fee)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="border border-[#D1D5DB] px-3 py-3 text-right font-semibold">Total Tagihan</td>
                <td className="border border-[#D1D5DB] bg-[#E0F2FE] px-3 py-3 text-right font-mono text-base font-bold" data-testid="invoice-total">{rupiah(c.monthly_fee)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="mt-2 text-sm italic text-[#4B5563]">Terbilang: {terbilang(c.monthly_fee)}</p>

          <div className="mt-8 grid grid-cols-2 gap-6 text-sm">
            <div className="rounded-lg border border-[#D1D5DB] p-4">
              <p className="mb-2 font-semibold">Cara Pembayaran</p>
              <p className="text-[#4B5563]">Tunai ke petugas, atau transfer ke:</p>
              <ul className="mt-1 space-y-0.5">
                {BUSINESS.banks.map((b) => (
                  <li key={b.bank}><b>{b.bank}</b> <span className="font-mono">{b.number}</span> a.n. {b.holder}</li>
                ))}
              </ul>
              {payment && (
                <p className="mt-2 text-emerald-700">Dibayar {dateLabel(payment.paid_at)} via {payment.method}.</p>
              )}
            </div>
            <div className="flex flex-col items-center justify-end text-center">
              <p className="text-[#4B5563]">Hormat kami,</p>
              <div className="h-16" />
              <p className="w-48 border-t border-[#111827] pt-1 font-semibold">{BUSINESS.collector}</p>
            </div>
          </div>
          <p className="mt-10 text-center text-xs text-[#4B5563]">Terima kasih telah menggunakan layanan {BUSINESS.name}. Harap bayar sebelum jatuh tempo agar layanan tidak terganggu.</p>
        </div>
      )}
    </PrintShell>
  );
}
