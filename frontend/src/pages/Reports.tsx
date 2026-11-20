import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Download, Receipt, Users, Wallet } from "lucide-react";
import AppLayout, { PageHeader } from "@/components/AppLayout";
import { buttonVariants } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet } from "@/lib/api";
import { periodLabel, periodOptions, rupiah } from "@/lib/format";
import type { Meta, MonthlyReport } from "@/lib/types";

export default function Reports() {
  const meta = useQuery({ queryKey: ["meta"], queryFn: () => apiGet<Meta>("/meta") });
  const [chosen, setChosen] = useState("");
  const period = chosen || meta.data?.period || "";
  const report = useQuery({
    queryKey: ["report", period],
    queryFn: () => apiGet<MonthlyReport>(`/reports/monthly?period=${period}`),
    enabled: !!period,
  });
  const r = report.isError ? undefined : report.data;

  const cards = [
    { label: "Jumlah Pelanggan", value: r?.total_pelanggan, icon: Users, tone: "bg-sky-100 text-sky-700", testid: "report-total-pelanggan" },
    { label: "Omzet", value: r ? rupiah(r.omzet) : undefined, icon: Wallet, tone: "bg-amber-100 text-amber-700", testid: "report-omzet" },
    { label: "Pelanggan Lunas", value: r ? `${r.pelanggan_lunas} (${r.persen_lunas}%)` : undefined, icon: CheckCircle2, tone: "bg-emerald-100 text-emerald-700", testid: "report-lunas" },
    { label: "Pelanggan Nunggak", value: r?.pelanggan_nunggak, icon: AlertTriangle, tone: "bg-rose-100 text-rose-700", testid: "report-nunggak" },
    { label: "Belum Tertagih", value: r ? rupiah(r.nominal_nunggak) : undefined, icon: Receipt, tone: "bg-slate-100 text-slate-700", testid: "report-nominal-nunggak" },
  ];

  return (
    <AppLayout>
      <PageHeader
        title="Laporan Bulanan"
        subtitle="Ringkasan angka per periode, bisa diunduh sebagai PDF"
        actions={
          <>
            <Select value={period} onValueChange={setChosen}>
              <SelectTrigger className="w-48 bg-white" data-testid="report-period-select">
                <SelectValue>{(v) => (v ? periodLabel(v as string) : "Pilih periode")}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(meta.data ? periodOptions(meta.data.period, 24, 0) : []).map((p) => (
                  <SelectItem key={p} value={p}>{periodLabel(p)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <a
              href={period ? `/api/reports/monthly.pdf?period=${period}` : undefined}
              download={period ? `laporan-${period}.pdf` : undefined}
              aria-disabled={!period}
              className={buttonVariants()}
              data-testid="report-download-pdf"
            >
              <Download className="size-4" /> Unduh PDF
            </a>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((c, i) => (
          <div key={c.label} style={{ animationDelay: `${i * 50}ms` }} className="animate-rise-in rounded-xl border border-slate-200 bg-white p-5 shadow-sm" data-testid={c.testid}>
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-slate-500">{c.label}</p>
              <span className={`flex size-8 items-center justify-center rounded-lg ${c.tone}`}><c.icon className="size-4" /></span>
            </div>
            <p className="mt-3 font-heading text-2xl font-semibold text-slate-900" data-testid={`${c.testid}-value`}>{c.value ?? "–"}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
          <div className="border-b border-slate-100 p-5">
            <h3 className="text-lg font-semibold">Penerimaan per Metode</h3>
            <p className="text-xs text-slate-500">{period ? periodLabel(period) : ""} · {r?.jumlah_transaksi ?? 0} transaksi</p>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>Metode</TableHead>
                <TableHead>Transaksi</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(r?.per_metode ?? []).length === 0 && (
                <TableRow><TableCell colSpan={3} className="py-8 text-center text-slate-400" data-testid="report-methods-empty">Belum ada pembayaran di periode ini.</TableCell></TableRow>
              )}
              {(r?.per_metode ?? []).map((m) => (
                <TableRow key={m.method} data-testid={`report-method-${m.method}`}>
                  <TableCell className="font-medium">{m.method}</TableCell>
                  <TableCell>{m.count}</TableCell>
                  <TableCell className="text-right font-mono">{rupiah(m.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="text-lg font-semibold">Tingkat Pelunasan</h3>
          <p className="text-xs text-slate-500">Persentase pelanggan yang sudah bayar</p>
          <p className="mt-6 font-heading text-6xl font-semibold tracking-tight text-emerald-600" data-testid="report-persen-lunas">{r?.persen_lunas ?? 0}%</p>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-out" style={{ width: `${r?.persen_lunas ?? 0}%` }} />
          </div>
          <p className="mt-4 text-sm text-slate-500">
            Potensi omzet bila semua lunas: <b className="text-slate-800">{r ? rupiah(r.omzet + r.nominal_nunggak) : "–"}</b>
          </p>
        </section>
      </div>
    </AppLayout>
  );
}
