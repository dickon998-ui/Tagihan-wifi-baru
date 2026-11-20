import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage, rupiah } from "@/lib/format";
import type { Customer, CustomerInput, Package } from "@/lib/types";

const NO_PACKAGE = "none";

function CustomerForm({ customer, onDone }: { customer: Customer | null; onDone: () => void }) {
  const qc = useQueryClient();
  const packages = useQuery({ queryKey: ["packages"], queryFn: () => apiGet<Package[]>("/packages") });
  const [name, setName] = useState(customer?.name ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [packageId, setPackageId] = useState(customer?.package_id ?? NO_PACKAGE);
  const [fee, setFee] = useState(customer ? String(customer.monthly_fee) : "");
  const [dueDay, setDueDay] = useState(String(customer?.due_day ?? 5));

  const packageList = packages.data ?? [];
  const selected = packageList.find((p) => p.id === packageId);

  const save = useMutation({
    mutationFn: (body: CustomerInput) =>
      customer ? apiPut<Customer>(`/customers/${customer.id}`, body) : apiPost<Customer>("/customers", body),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customer", saved.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(customer ? "Data pelanggan diperbarui" : "Pelanggan baru ditambahkan");
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onPackageChange = (value: string) => {
    setPackageId(value);
    const pkg = packageList.find((p) => p.id === value);
    if (pkg) setFee(String(pkg.price)); // tagihan mengikuti harga paket, tetap bisa diedit
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const feeNumber = fee.trim() === "" ? null : Number(fee);
    if (feeNumber === null && packageId === NO_PACKAGE) {
      toast.error("Isi jumlah tagihan atau pilih paket internet");
      return;
    }
    save.mutate({
      name: name.trim(),
      address: address.trim(),
      phone: phone.trim(),
      package_id: packageId === NO_PACKAGE ? null : packageId,
      monthly_fee: feeNumber,
      due_day: Number(dueDay) || 5,
    });
  };

  const labelFor = (value: string) => {
    if (value === NO_PACKAGE) return "Tanpa paket (harga manual)";
    const pkg = packageList.find((p) => p.id === value);
    return pkg ? `${pkg.name} — ${rupiah(pkg.price)}` : customer?.package_name || "Pilih paket";
  };

  return (
    <form onSubmit={submit} className="grid gap-4" data-testid="customer-form">
      <div className="grid gap-1.5">
        <Label htmlFor="c-name">Nama Pelanggan</Label>
        <Input id="c-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="cth. Budi Santoso" data-testid="customer-name-input" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="c-address">Alamat</Label>
        <Textarea id="c-address" required rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Jl. Melati No. 14 RT 02/05" data-testid="customer-address-input" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="c-phone">No HP / WhatsApp</Label>
        <Input id="c-phone" required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812-xxxx-xxxx" data-testid="customer-phone-input" />
      </div>
      <div className="grid gap-1.5">
        <Label>Paket Internet</Label>
        <Select value={packageId} onValueChange={onPackageChange}>
          <SelectTrigger className="w-full" data-testid="customer-package-select">
            <SelectValue>{(v) => labelFor(v as string)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_PACKAGE} data-testid="customer-package-option-none">Tanpa paket (harga manual)</SelectItem>
            {packageList.map((p) => (
              <SelectItem key={p.id} value={p.id} data-testid={`customer-package-option-${p.id}`}>
                {p.name} — {rupiah(p.price)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
        <div className="grid gap-1.5">
          <Label htmlFor="c-fee">Jumlah Tagihan / bulan (Rp)</Label>
          <Input id="c-fee" type="number" min={0} step={1000} value={fee} onChange={(e) => setFee(e.target.value)} placeholder={selected ? String(selected.price) : "150000"} className="font-mono" data-testid="customer-fee-input" />
          <p className="text-xs text-slate-500">
            {selected && fee && Number(fee) !== selected.price
              ? `Harga khusus (harga paket ${rupiah(selected.price)})`
              : "Otomatis mengikuti harga paket, bisa diubah."}
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="c-due">Jatuh tempo (tgl)</Label>
          <Input id="c-due" type="number" min={1} max={28} value={dueDay} onChange={(e) => setDueDay(e.target.value)} className="font-mono" data-testid="customer-due-day-input" />
        </div>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} data-testid="customer-form-cancel">
          Batal
        </Button>
        <Button type="submit" disabled={save.isPending} data-testid="btn-submit-customer-form">
          {save.isPending ? "Menyimpan..." : "Simpan"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" data-testid="customer-form-dialog">
        <DialogHeader>
          <DialogTitle>{customer ? "Edit Pelanggan" : "Tambah Pelanggan"}</DialogTitle>
          <DialogDescription>Data pelanggan, paket internet, dan jumlah tagihan bulanan.</DialogDescription>
        </DialogHeader>
        <CustomerForm key={customer?.id ?? "new"} customer={customer} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
