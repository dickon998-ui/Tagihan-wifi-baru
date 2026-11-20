import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import AppLayout, { PageHeader } from "@/components/AppLayout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiGet } from "@/lib/api";
import { periodLabel, rupiah } from "@/lib/format";
import type { AuditEvent } from "@/lib/types";

function activityTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function Activity() {
  const events = useQuery({
    queryKey: ["audit"],
    queryFn: () => apiGet<AuditEvent[]>("/audit"),
  });

  return (
    <AppLayout>
      <PageHeader
        title="Riwayat Aktivitas"
        subtitle="Catatan pembayaran dan perubahan data/status pelanggan."
      />
      {events.isError ? (
        <div className="rounded-xl border border-red-200 bg-white p-8 text-center text-sm text-red-600" data-testid="activity-error">
          Riwayat aktivitas tidak dapat dimuat.
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>Aktivitas</TableHead>
                <TableHead>Rincian</TableHead>
                <TableHead>Petugas</TableHead>
                <TableHead>Waktu</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.isLoading && (
                <TableRow><TableCell colSpan={4} className="py-12 text-center text-slate-400">Memuat riwayat...</TableCell></TableRow>
              )}
              {events.data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-14 text-center text-slate-400" data-testid="activity-empty">
                    <History className="mx-auto mb-2 size-8 opacity-40" />
                    Belum ada pembayaran atau pelanggan yang dihapus.
                  </TableCell>
                </TableRow>
              )}
              {events.data?.map((event) => (
                <TableRow key={event.id} data-testid={`activity-row-${event.id}`}>
                  <TableCell className="font-medium">
                    {event.action === "payment.deleted"
                      ? "Menghapus pembayaran"
                      : event.action === "customer.bulk_deleted"
                        ? "Menghapus semua pelanggan"
                      : event.action === "customer.deleted"
                        ? "Menghapus pelanggan"
                        : event.action === "customer.deactivated"
                          ? "Menonaktifkan pelanggan"
                          : "Mengaktifkan kembali pelanggan"}
                  </TableCell>
                  <TableCell>
                    <p>{event.customer_name}</p>
                    {event.action === "payment.deleted" ? (
                      <p className="text-xs text-slate-500">
                        {periodLabel(event.period)} · {event.amount === null ? "-" : rupiah(event.amount)}
                      </p>
                    ) : event.action === "customer.bulk_deleted" ? (
                      <p className="text-xs text-slate-500">
                        {event.deleted_customer_count} pelanggan · {event.related_payment_count} pembayaran ikut dihapus
                      </p>
                    ) : event.action === "customer.deleted" ? (
                      <p className="text-xs text-slate-500">
                        {event.related_payment_count} pembayaran ikut dihapus
                        {event.related_payment_periods.length > 0
                          ? ` · ${event.related_payment_periods.map(periodLabel).join(", ")}`
                          : ""}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500">{event.reason || "Tidak ada keterangan"}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    <p>{event.actor_name || event.actor_username}</p>
                    <p className="text-xs text-slate-400">@{event.actor_username}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-slate-500">{activityTime(event.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </AppLayout>
  );
}
