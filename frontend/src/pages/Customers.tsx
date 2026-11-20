import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Download, Eye, FileText, MessageCircle, Pencil, Plus, Search, Trash2, Upload, UserRoundCheck, UserRoundX } from "lucide-react";
import AppLayout, { PageHeader } from "@/components/AppLayout";
import ConfirmDialog from "@/components/ConfirmDialog";
import CustomerFormDialog from "@/components/CustomerFormDialog";
import StatusBadge, { PackageBadge } from "@/components/StatusBadge";
import TandaiLunasDialog from "@/components/TandaiLunasDialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiDelete, apiGet, apiPatch } from "@/lib/api";
import { useBusiness } from "@/lib/business";
import ImportCsvDialog from "@/components/ImportCsvDialog";
import { errorMessage, reminderMessage, rupiah, waLink } from "@/lib/format";
import type { Customer, Meta, Package } from "@/lib/types";

const STATUS_LABELS: Record<string, string> = { all: "Semua status", lunas: "Lunas", nunggak: "Nunggak" };
const SUBSCRIPTION_LABELS: Record<string, string> = { active: "Pelanggan aktif", inactive: "Pelanggan nonaktif" };
const EMPTY_CUSTOMERS: Customer[] = [];

export default function Customers() {
  const qc = useQueryClient();
  const BUSINESS = useBusiness();
  const [importOpen, setImportOpen] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<"active" | "inactive">("active");
  const customers = useQuery({
    queryKey: ["customers", subscriptionStatus],
    queryFn: () => apiGet<Customer[]>(`/customers?subscription_status=${subscriptionStatus}`),
  });
  const packages = useQuery({ queryKey: ["packages"], queryFn: () => apiGet<Package[]>("/packages") });
  const meta = useQuery({ queryKey: ["meta"], queryFn: () => apiGet<Meta>("/meta") });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [packageFilter, setPackageFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [paying, setPaying] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [changingStatus, setChangingStatus] = useState<Customer | null>(null);

  const list = customers.isError ? EMPTY_CUSTOMERS : (customers.data ?? EMPTY_CUSTOMERS);
  const packageList = packages.data ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter(
      (c) =>
        (status === "all" || c.status_bulan_ini === status) &&
        (packageFilter === "all" || c.package_id === packageFilter) &&
        (!q || c.name.toLowerCase().includes(q) || c.address.toLowerCase().includes(q) || c.phone.includes(q)),
    );
  }, [list, search, status, packageFilter]);

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/customers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Pelanggan dihapus");
      setDeleting(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const updateStatus = useMutation({
    mutationFn: (customer: Customer) =>
      apiPatch<Customer>(`/customers/${customer.id}/status`, {
        is_active: !customer.is_active,
      }),
    onSuccess: (_, customer) => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customer", customer.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["audit"] });
      qc.invalidateQueries({ queryKey: ["report"] });
      toast.success(customer.is_active ? "Pelanggan dinonaktifkan; riwayat tetap tersimpan" : "Pelanggan diaktifkan kembali");
      setChangingStatus(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (c: Customer) => {
    setEditing(c);
    setFormOpen(true);
  };

  const packageLabel = (v: string) =>
    v === "all" ? "Semua paket" : (packageList.find((p) => p.id === v)?.name ?? "Paket");

  return (
    <AppLayout>
      <PageHeader
        title="Pelanggan"
        subtitle={`${list.length} pelanggan terdaftar`}
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)} data-testid="btn-import-csv">
              <Upload className="size-4" /> Impor CSV
            </Button>
            <a href="/api/customers/export.csv" download className={buttonVariants({ variant: "outline" })} data-testid="btn-export-csv">
              <Download className="size-4" /> Ekspor CSV
            </a>
            <Button onClick={openNew} data-testid="btn-add-customer">
              <Plus className="size-4" /> Tambah Pelanggan
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, alamat, atau no HP..." className="bg-white pl-9" data-testid="customer-search-input" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full bg-white md:w-44" data-testid="status-filter-select">
            <SelectValue>{(v) => STATUS_LABELS[v as string]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua status</SelectItem>
            <SelectItem value="lunas">Lunas</SelectItem>
            <SelectItem value="nunggak">Nunggak</SelectItem>
          </SelectContent>
        </Select>
        <Select value={subscriptionStatus} onValueChange={(value) => setSubscriptionStatus(value as "active" | "inactive")}>
          <SelectTrigger className="w-full bg-white md:w-48" data-testid="subscription-status-filter">
            <SelectValue>{(v) => SUBSCRIPTION_LABELS[v as string]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Pelanggan aktif</SelectItem>
            <SelectItem value="inactive">Pelanggan nonaktif</SelectItem>
          </SelectContent>
        </Select>
        <Select value={packageFilter} onValueChange={setPackageFilter}>
          <SelectTrigger className="w-full bg-white md:w-56" data-testid="package-filter-select">
            <SelectValue>{(v) => packageLabel(v as string)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua paket</SelectItem>
            {packageList.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/80">
              <TableHead>Nama Pelanggan</TableHead>
              <TableHead>Alamat</TableHead>
              <TableHead>No HP</TableHead>
              <TableHead>Paket</TableHead>
              <TableHead className="text-right">Tagihan</TableHead>
              <TableHead>Status Bulan Ini</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.isLoading && (
              <TableRow><TableCell colSpan={7} className="py-10 text-center text-slate-400">Memuat data...</TableCell></TableRow>
            )}
            {!customers.isLoading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-400" data-testid="customers-empty">
                  {list.length === 0
                    ? subscriptionStatus === "active"
                      ? "Belum ada pelanggan aktif. Tambahkan pelanggan pertama."
                      : "Belum ada pelanggan nonaktif."
                    : "Tidak ada pelanggan yang cocok."}
                </TableCell>
              </TableRow>
            )}
            {filtered.map((c) => (
              <TableRow key={c.id} className="transition-colors duration-100 hover:bg-slate-50/80" data-testid={`customer-row-${c.id}`}>
                <TableCell className="font-medium">
                  <Link to={`/pelanggan/${c.id}`} className="hover:text-sky-700" data-testid={`customer-name-${c.id}`}>{c.name}</Link>
                  <p className="text-xs font-normal text-slate-400">Jatuh tempo tgl {c.due_day}</p>
                </TableCell>
                <TableCell className="max-w-[220px] truncate text-slate-600" title={c.address}>{c.address || "Belum tercatat"}</TableCell>
                <TableCell className="font-mono text-xs">{c.phone || "Belum tercatat"}</TableCell>
                <TableCell><PackageBadge name={c.package_name} speed={c.speed_mbps} /></TableCell>
                <TableCell className="text-right font-mono font-medium" data-testid={`customer-fee-${c.id}`}>{rupiah(c.monthly_fee)}</TableCell>
                <TableCell>
                  {c.is_active ? (
                    <StatusBadge status={c.status_bulan_ini} testid={`customer-status-${c.id}`} />
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Nonaktif</span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    {c.is_active && (c.status_bulan_ini === "nunggak" ? (
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setPaying(c)} data-testid={`btn-tandai-lunas-${c.id}`}>
                        Tandai Lunas
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setPaying(c)} data-testid={`btn-tandai-lunas-${c.id}`}>
                        Bayar lain
                      </Button>
                    ))}
                    <Link to={`/pelanggan/${c.id}`} className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label="Riwayat pembayaran" title="Detail & riwayat" data-testid={`btn-history-customer-${c.id}`}>
                      <Eye className="size-4" />
                    </Link>
                    {c.is_active && meta.data && (
                      <a href={`/tagihan/cetak/${c.id}?periode=${meta.data.period}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label="Cetak invoice" title="Cetak invoice" data-testid={`btn-print-invoice-${c.id}`}>
                        <FileText className="size-4" />
                      </a>
                    )}
                    {c.is_active && c.phone && meta.data && (
                      <a href={waLink(c.phone, reminderMessage(c.name, c.monthly_fee, meta.data.period, BUSINESS.name))} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label="Kirim pengingat WA" title="Kirim pengingat WA" data-testid={`btn-wa-reminder-${c.id}`}>
                        <MessageCircle className="size-4 text-emerald-600" />
                      </a>
                    )}
                    <Button variant="ghost" size="icon-sm" onClick={() => openEdit(c)} aria-label="Edit" title="Edit" data-testid={`btn-edit-customer-${c.id}`}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setChangingStatus(c)}
                      aria-label={c.is_active ? "Nonaktifkan pelanggan" : "Aktifkan pelanggan"}
                      title={c.is_active ? "Nonaktifkan pelanggan" : "Aktifkan pelanggan"}
                      data-testid={`btn-toggle-customer-${c.id}`}
                    >
                      {c.is_active ? <UserRoundX className="size-4 text-amber-600" /> : <UserRoundCheck className="size-4 text-emerald-600" />}
                    </Button>
                    <Button variant="ghost" size="icon-sm" onClick={() => setDeleting(c)} aria-label="Hapus" title="Hapus" className="text-red-600 hover:bg-red-50 hover:text-red-700" data-testid={`btn-delete-customer-${c.id}`}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <CustomerFormDialog open={formOpen} onOpenChange={setFormOpen} customer={editing} />
      <ImportCsvDialog open={importOpen} onOpenChange={setImportOpen} />
      <TandaiLunasDialog customer={paying} onClose={() => setPaying(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Hapus pelanggan?"
        description={<>Pelanggan <b>{deleting?.name}</b> beserta seluruh riwayat pembayarannya akan dihapus permanen.</>}
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
      <ConfirmDialog
        open={changingStatus !== null}
        onOpenChange={(open) => !open && setChangingStatus(null)}
        title={changingStatus?.is_active ? "Nonaktifkan pelanggan?" : "Aktifkan kembali pelanggan?"}
        confirmLabel={changingStatus?.is_active ? "Nonaktifkan" : "Aktifkan kembali"}
        description={
          changingStatus?.is_active
            ? <>Pelanggan <b>{changingStatus.name}</b> tidak akan muncul di tagihan aktif. Profil dan seluruh riwayat pembayaran tetap tersimpan.</>
            : <>Pelanggan <b>{changingStatus?.name}</b> akan kembali masuk ke daftar tagihan aktif.</>
        }
        pending={updateStatus.isPending}
        onConfirm={() => changingStatus && updateStatus.mutate(changingStatus)}
      />
    </AppLayout>
  );
}
