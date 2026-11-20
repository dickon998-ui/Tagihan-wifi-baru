import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, FileText, MapPin, MessageCircle, Pencil, Phone, Printer, Trash2, UserRoundCheck, UserRoundX } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import ConfirmDialog from "@/components/ConfirmDialog";
import CustomerFormDialog from "@/components/CustomerFormDialog";
import StatusBadge, { PackageBadge } from "@/components/StatusBadge";
import TandaiLunasDialog from "@/components/TandaiLunasDialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiDelete, apiGet, apiPatch } from "@/lib/api";
import { useBusiness } from "@/lib/business";
import { dateLabel, errorMessage, periodLabel, reminderMessage, rupiah, waLink } from "@/lib/format";
import type { Customer, CustomerDetail as CustomerDetailT, Meta, Payment } from "@/lib/types";

export default function CustomerDetail() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const BUSINESS = useBusiness();
  const detail = useQuery({
    queryKey: ["customer", id],
    queryFn: () => apiGet<CustomerDetailT>(`/customers/${id}`),
  });
  const meta = useQuery({ queryKey: ["meta"], queryFn: () => apiGet<Meta>("/meta") });
  const [editOpen, setEditOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState<Payment | null>(null);
  const [confirmStatusChange, setConfirmStatusChange] = useState(false);

  const c = detail.isError ? undefined : detail.data;
  const total = (c?.payments ?? []).reduce((sum, p) => sum + p.amount, 0);

  const removePayment = useMutation({
    mutationFn: (paymentId: string) => apiDelete(`/payments/${paymentId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customer", id] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Pembayaran dihapus");
      setDeletingPayment(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const updateStatus = useMutation({
    mutationFn: () =>
      apiPatch<Customer>(`/customers/${id}/status`, {
        is_active: !c?.is_active,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customer", id] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
      qc.invalidateQueries({ queryKey: ["report"] });
      toast.success(c?.is_active ? "Pelanggan dinonaktifkan; riwayat tetap tersimpan" : "Pelanggan diaktifkan kembali");
      setConfirmStatusChange(false);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <AppLayout>
      <Link to="/pelanggan" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 transition-colors hover:text-sky-700" data-testid="back-to-customers">
        <ArrowLeft className="size-4" /> Kembali ke daftar pelanggan
      </Link>

      {detail.isError && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500" data-testid="customer-not-found">
          Data pelanggan tidak dapat dimuat.
        </div>
      )}

      {c && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside className="animate-rise-in rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-2xl font-semibold" data-testid="customer-detail-name">{c.name}</h1>
              {c.is_active ? (
                <StatusBadge status={c.status_bulan_ini} testid="customer-detail-status" />
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600" data-testid="customer-detail-status">Nonaktif</span>
              )}
            </div>
            <div className="mt-2"><PackageBadge name={c.package_name} speed={c.speed_mbps} /></div>
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex gap-3"><MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" /><dd data-testid="customer-detail-address">{c.address || "Belum tercatat"}</dd></div>
              <div className="flex gap-3"><Phone className="mt-0.5 size-4 shrink-0 text-slate-400" /><dd className="font-mono" data-testid="customer-detail-phone">{c.phone || "Belum tercatat"}</dd></div>
              <div className="flex gap-3"><CalendarDays className="mt-0.5 size-4 shrink-0 text-slate-400" /><dd>Jatuh tempo setiap tanggal {c.due_day}</dd></div>
            </dl>
            <div className="mt-6 rounded-lg bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.15em] text-slate-500">Tagihan bulanan</p>
              <p className="font-heading text-3xl font-semibold text-slate-900" data-testid="customer-detail-fee">{rupiah(c.monthly_fee)}</p>
            </div>
            <div className="mt-6 grid gap-2">
              {c.is_active ? (
                <>
                  <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setPaying(true)} data-testid={`btn-tandai-lunas-${c.id}`}>
                    Tandai Lunas
                  </Button>
                  <div className="grid grid-cols-2 gap-2">
                    <a href={`/tagihan/cetak/${c.id}${meta.data ? `?periode=${meta.data.period}` : ""}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })} data-testid={`btn-print-invoice-${c.id}`}>
                      <FileText className="size-4" /> Invoice
                    </a>
                    {c.phone && (
                      <a href={waLink(c.phone, reminderMessage(c.name, c.monthly_fee, meta.data?.period ?? "", BUSINESS.name))} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })} data-testid={`btn-wa-reminder-${c.id}`}>
                        <MessageCircle className="size-4 text-emerald-600" /> WA
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Pelanggan nonaktif tidak masuk tagihan aktif.</p>
              )}
              <Button variant="ghost" onClick={() => setEditOpen(true)} data-testid={`btn-edit-customer-${c.id}`}>
                <Pencil className="size-4" /> Edit data pelanggan
              </Button>
              <Button
                variant={c.is_active ? "outline" : "default"}
                className={!c.is_active ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                onClick={() => setConfirmStatusChange(true)}
                data-testid={`btn-toggle-customer-${c.id}`}
              >
                {c.is_active ? <UserRoundX className="size-4" /> : <UserRoundCheck className="size-4" />}
                {c.is_active ? "Nonaktifkan pelanggan" : "Aktifkan kembali"}
              </Button>
            </div>
            <section className="mt-6 border-t border-slate-100 pt-4">
              <h2 className="text-sm font-semibold">Riwayat status langganan</h2>
              {c.status_history.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Belum ada perubahan status.</p>
              ) : (
                <ol className="mt-2 space-y-3">
                  {[...c.status_history].reverse().map((entry, index) => (
                    <li key={`${entry.changed_at}-${index}`} className="text-xs text-slate-600">
                      <p className="font-medium">
                        {entry.status === "inactive" ? "Dinonaktifkan" : "Diaktifkan kembali"} ·{" "}
                        {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.changed_at))}
                      </p>
                      <p>Oleh {entry.changed_by_name || entry.changed_by_username}</p>
                      {entry.reason && <p>{entry.reason}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </aside>

          <section className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-8">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-100 p-5">
              <div>
                <h2 className="text-xl font-semibold">Riwayat Pembayaran</h2>
                <p className="text-xs text-slate-500">{c.payments.length} pembayaran · total {rupiah(total)}</p>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80">
                  <TableHead>Periode</TableHead>
                  <TableHead>Tanggal Bayar</TableHead>
                  <TableHead>Metode</TableHead>
                  <TableHead className="text-right">Jumlah</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.payments.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="py-10 text-center text-slate-400" data-testid="payments-empty">Belum ada pembayaran.</TableCell></TableRow>
                )}
                {c.payments.map((p) => (
                  <TableRow key={p.id} className="transition-colors duration-100 hover:bg-slate-50/80" data-testid={`payment-row-${p.id}`}>
                    <TableCell className="font-medium">
                      {periodLabel(p.period)}
                      {p.note && <p className="text-xs font-normal text-slate-400">{p.note}</p>}
                    </TableCell>
                    <TableCell>
                      {dateLabel(p.paid_at)}
                      <p className="text-xs text-slate-400">
                        Dicatat oleh {p.recorded_by_name || p.recorded_by_username || "pengguna belum tercatat"}
                      </p>
                    </TableCell>
                    <TableCell><span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{p.method}</span></TableCell>
                    <TableCell className="text-right font-mono font-medium">{rupiah(p.amount)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <a href={`/kuitansi/cetak/${p.id}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "sm" })} data-testid={`btn-print-receipt-${p.id}`}>
                          <Printer className="size-4" /> Kuitansi
                        </a>
                        <Button variant="ghost" size="icon-sm" className="text-red-600 hover:bg-red-50" onClick={() => setDeletingPayment(p)} aria-label="Hapus pembayaran" data-testid={`btn-delete-payment-${p.id}`}>
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </div>
      )}

      {c && <CustomerFormDialog open={editOpen} onOpenChange={setEditOpen} customer={c} />}
      <TandaiLunasDialog customer={paying && c ? c : null} onClose={() => setPaying(false)} />
      <ConfirmDialog
        open={deletingPayment !== null}
        onOpenChange={(o) => !o && setDeletingPayment(null)}
        title="Hapus pembayaran?"
        description={<>Pembayaran periode <b>{deletingPayment ? periodLabel(deletingPayment.period) : ""}</b> akan dihapus dan status kembali nunggak untuk periode itu.</>}
        pending={removePayment.isPending}
        onConfirm={() => deletingPayment && removePayment.mutate(deletingPayment.id)}
      />
      <ConfirmDialog
        open={confirmStatusChange}
        onOpenChange={setConfirmStatusChange}
        title={c?.is_active ? "Nonaktifkan pelanggan?" : "Aktifkan kembali pelanggan?"}
        confirmLabel={c?.is_active ? "Nonaktifkan" : "Aktifkan kembali"}
        description={
          c?.is_active
            ? <>Pelanggan <b>{c.name}</b> tidak akan masuk tagihan aktif. Profil dan riwayat pembayaran tetap tersimpan.</>
            : <>Pelanggan <b>{c?.name}</b> akan kembali masuk daftar tagihan aktif.</>
        }
        pending={updateStatus.isPending}
        onConfirm={() => updateStatus.mutate()}
      />
    </AppLayout>
  );
}
