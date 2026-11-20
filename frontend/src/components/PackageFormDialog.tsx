import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { Textarea } from "@/components/ui/textarea";
import { apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { Package, PackageInput } from "@/lib/types";

function PackageForm({ pkg, onDone }: { pkg: Package | null; onDone: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(pkg?.name ?? "");
  const [speed, setSpeed] = useState(pkg ? String(pkg.speed_mbps) : "");
  const [price, setPrice] = useState(pkg ? String(pkg.price) : "");
  const [description, setDescription] = useState(pkg?.description ?? "");

  const save = useMutation({
    mutationFn: (body: PackageInput) =>
      pkg ? apiPut<Package>(`/packages/${pkg.id}`, body) : apiPost<Package>("/packages", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["packages"] });
      toast.success(pkg ? "Paket diperbarui" : "Paket baru ditambahkan");
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      name: name.trim(),
      speed_mbps: Number(speed),
      price: Number(price),
      description: description.trim(),
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-4" data-testid="package-form">
      <div className="grid gap-1.5">
        <Label htmlFor="p-name">Nama Paket</Label>
        <Input id="p-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="cth. Paket Keluarga 20 Mbps" data-testid="package-name-input" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="p-speed">Kecepatan (Mbps)</Label>
          <Input id="p-speed" required type="number" min={1} value={speed} onChange={(e) => setSpeed(e.target.value)} className="font-mono" data-testid="package-speed-input" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="p-price">Harga / bulan (Rp)</Label>
          <Input id="p-price" required type="number" min={0} step={1000} value={price} onChange={(e) => setPrice(e.target.value)} className="font-mono" data-testid="package-price-input" />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-desc">Deskripsi</Label>
        <Textarea id="p-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="cth. cocok untuk 5-8 perangkat" data-testid="package-description-input" />
      </div>
      {pkg && (
        <p className="text-xs text-slate-500">
          Mengubah harga paket tidak mengubah tagihan pelanggan lama — edit tagihan per pelanggan bila perlu.
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Batal</Button>
        <Button type="submit" disabled={save.isPending} data-testid="btn-submit-package-form">
          {save.isPending ? "Menyimpan..." : "Simpan"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function PackageFormDialog({
  open,
  onOpenChange,
  pkg,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pkg: Package | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="package-form-dialog">
        <DialogHeader>
          <DialogTitle>{pkg ? "Edit Paket Internet" : "Tambah Paket Internet"}</DialogTitle>
          <DialogDescription>Harga paket menjadi tagihan default pelanggan yang memilihnya.</DialogDescription>
        </DialogHeader>
        <PackageForm key={pkg?.id ?? "new"} pkg={pkg} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
