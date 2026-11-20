import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, FileUp, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiUpload } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { ImportResult } from "@/lib/types";

function ImportForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const upload = useMutation({
    mutationFn: (f: File) => {
      const form = new FormData();
      form.append("file", f);
      return apiUpload<ImportResult>("/customers/import", form);
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setResult(r);
      toast.success(`Impor selesai: ${r.created} baru, ${r.updated} diperbarui`);
    },
    onError: (err) => toast.error(errorMessage(err, "Gagal mengimpor file")),
  });

  if (result) {
    return (
      <div className="grid gap-4" data-testid="import-result">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-emerald-50 p-3">
            <p className="font-heading text-2xl font-semibold text-emerald-700" data-testid="import-created-count">{result.created}</p>
            <p className="text-xs text-emerald-700">baru</p>
          </div>
          <div className="rounded-lg bg-sky-50 p-3">
            <p className="font-heading text-2xl font-semibold text-sky-700" data-testid="import-updated-count">{result.updated}</p>
            <p className="text-xs text-sky-700">diperbarui</p>
          </div>
          <div className="rounded-lg bg-red-50 p-3">
            <p className="font-heading text-2xl font-semibold text-red-700" data-testid="import-error-count">{result.errors.length}</p>
            <p className="text-xs text-red-700">gagal</p>
          </div>
        </div>
        {result.errors.length > 0 && (
          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-red-100 bg-red-50/50 p-3 text-xs text-red-800" data-testid="import-error-list">
            {result.errors.map((e) => (
              <li key={`${e.row}-${e.message}`}>Baris {e.row}: {e.message}</li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button onClick={onDone} data-testid="import-close-button">Selesai</Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600 transition-colors duration-150 hover:border-sky-400 hover:bg-sky-50"
        data-testid="import-dropzone"
      >
        <FileUp className="size-8 text-sky-600" />
        {file ? <span className="font-medium text-slate-900" data-testid="import-file-name">{file.name}</span> : "Klik untuk memilih file .csv"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        data-testid="import-file-input"
      />
      <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        <p className="font-semibold text-slate-800">Format kolom:</p>
        <p className="font-mono">nama, alamat, no_hp, paket, tagihan, jatuh_tempo</p>
        <p className="mt-1">Pelanggan dengan nama + no HP yang sama akan <b>diperbarui</b>. Kolom paket harus sama dengan nama paket di aplikasi; tagihan kosong = harga paket.</p>
        <a href="/api/customers/import-template.csv" download className="mt-2 inline-flex items-center gap-1 font-medium text-sky-700 hover:underline" data-testid="import-template-link">
          <Download className="size-3.5" /> Unduh template CSV
        </a>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>Batal</Button>
        <Button disabled={!file || upload.isPending} onClick={() => file && upload.mutate(file)} data-testid="import-submit-button">
          <Upload className="size-4" /> {upload.isPending ? "Mengimpor..." : "Impor"}
        </Button>
      </DialogFooter>
    </div>
  );
}

export default function ImportCsvDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="import-dialog">
        <DialogHeader>
          <DialogTitle>Impor Pelanggan dari CSV</DialogTitle>
          <DialogDescription>Tambah atau perbarui banyak pelanggan sekaligus.</DialogDescription>
        </DialogHeader>
        {open && <ImportForm onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
