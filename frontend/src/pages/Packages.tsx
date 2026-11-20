import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Gauge, Pencil, Plus, Trash2, Users } from "lucide-react";
import AppLayout, { PageHeader } from "@/components/AppLayout";
import ConfirmDialog from "@/components/ConfirmDialog";
import PackageFormDialog from "@/components/PackageFormDialog";
import { Button } from "@/components/ui/button";
import { apiDelete, apiGet } from "@/lib/api";
import { errorMessage, rupiah } from "@/lib/format";
import type { Customer, Package } from "@/lib/types";

export default function Packages() {
  const qc = useQueryClient();
  const packages = useQuery({ queryKey: ["packages"], queryFn: () => apiGet<Package[]>("/packages") });
  const customers = useQuery({ queryKey: ["customers"], queryFn: () => apiGet<Customer[]>("/customers") });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Package | null>(null);
  const [deleting, setDeleting] = useState<Package | null>(null);

  const list = packages.isError ? [] : (packages.data ?? []);
  const countFor = (id: string) => (customers.data ?? []).filter((c) => c.package_id === id).length;

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/packages/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["packages"] });
      toast.success("Paket dihapus");
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      setDeleting(null);
    },
  });

  return (
    <AppLayout>
      <PageHeader
        title="Paket Internet"
        subtitle="Harga paket otomatis menjadi tagihan pelanggan baru"
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }} data-testid="btn-add-package">
            <Plus className="size-4" /> Tambah Paket
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {packages.isLoading && <p className="text-sm text-slate-400">Memuat paket...</p>}
        {!packages.isLoading && list.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-400 sm:col-span-2 xl:col-span-3" data-testid="packages-empty">
            Belum ada paket internet.
          </div>
        )}
        {list.map((p, i) => (
          <article
            key={p.id}
            style={{ animationDelay: `${i * 60}ms` }}
            className="animate-rise-in group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md"
            data-testid={`package-card-${p.id}`}
          >
            <div className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-sky-100/70 transition-transform duration-300 group-hover:scale-110" />
            <div className="relative">
              <div className="flex items-center gap-2 text-sky-700">
                <Gauge className="size-4" />
                <span className="font-mono text-sm font-semibold">{p.speed_mbps} Mbps</span>
              </div>
              <h3 className="mt-2 text-xl font-semibold" data-testid={`package-name-${p.id}`}>{p.name}</h3>
              <p className="mt-1 min-h-10 text-sm text-slate-500">{p.description || "—"}</p>
              <p className="mt-4 font-heading text-3xl font-semibold text-slate-900" data-testid={`package-price-${p.id}`}>
                {rupiah(p.price)}<span className="text-sm font-normal text-slate-400"> /bulan</span>
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500" data-testid={`package-customer-count-${p.id}`}>
                  <Users className="size-3.5" /> {countFor(p.id)} pelanggan
                </span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(p); setFormOpen(true); }} aria-label="Edit paket" data-testid={`btn-edit-package-${p.id}`}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-red-600 hover:bg-red-50" onClick={() => setDeleting(p)} aria-label="Hapus paket" data-testid={`btn-delete-package-${p.id}`}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      <PackageFormDialog open={formOpen} onOpenChange={setFormOpen} pkg={editing} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Hapus paket?"
        description={<>Paket <b>{deleting?.name}</b> akan dihapus. Paket yang masih dipakai pelanggan tidak bisa dihapus.</>}
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </AppLayout>
  );
}
