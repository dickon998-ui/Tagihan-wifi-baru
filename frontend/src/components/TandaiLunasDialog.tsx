import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Printer } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { apiGet, apiPost } from "@/lib/api";
import { PAYMENT_METHODS } from "@/lib/business";
import { dateLabel, errorMessage, periodLabel, periodOptions, rupiah, shiftPeriod } from "@/lib/format";
import type { Customer, CustomerDetail, Meta, Payment, PaymentInput } from "@/lib/types";

function LunasForm({ customer, onDone }: { customer: Customer; onDone: () => void }) {
  const qc = useQueryClient();
  const meta = useQuery({ queryKey: ["meta"], queryFn: () => apiGet<Meta>("/meta") });
  const detail = useQuery({
    queryKey: ["customer", customer.id],
    queryFn: () => apiGet<CustomerDetail>(`/customers/${customer.id}`),
  });
  const current = meta.data?.period;
  const paid = new Set((detail.data?.payments ?? []).map((p) => p.period));
  const defaultPeriod = current ? (paid.has(current) ? shiftPeriod(current, 1) : current) : "";

  const [period, setPeriod] = useState("");
  const [amount, setAmount] = useState(String(customer.monthly_fee));
  const [method, setMethod] = useState("Tunai");
  const [note, setNote] = useState("");
  const [done, setDone] = useState<Payment | null>(null);
  const chosen = period || defaultPeriod;

  const pay = useMutation({
    mutationFn: (body: PaymentInput) => apiPost<Payment>("/payments", body),
    onSuccess: (payment) => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customer", customer.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`${customer.name} lunas untuk ${periodLabel(payment.period)}`);
      setDone(payment);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!chosen) return;
    pay.mutate({
      customer_id: customer.id,
      period: chosen,
      amount: amount.trim() === "" ? null : Number(amount),
      method,
      note: note.trim(),
    });
  };

  if (done) {
    return (
      <div className="grid gap-4 py-2 text-center" data-testid="lunas-success-panel">
        <CheckCircle2 className="mx-auto size-12 text-emerald-500 animate-stamp-in" />
        <div>
          <p className="font-heading text-lg font-semibold">Pembayaran tercatat</p>
          <p className="text-sm text-slate-500">
            {periodLabel(done.period)} · {rupiah(done.amount)} · dibayar {dateLabel(done.paid_at)}
          </p>
        </div>
        <DialogFooter className="sm:justify-center">
          <Button variant="outline" onClick={onDone} data-testid="lunas-close-button">
            Tutup
          </Button>
          <a
            href={`/kuitansi/cetak/${done.id}`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants()}
            data-testid="lunas-print-receipt-link"
          >
            <Printer className="size-4" /> Cetak Bukti Bayar
          </a>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4" data-testid="lunas-form">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <p className="font-semibold text-slate-900" data-testid="lunas-customer-name">{customer.name}</p>
        <p className="text-slate-500">{customer.package_name || "Tanpa paket"} · tagihan {rupiah(customer.monthly_fee)}</p>
      </div>
      <div className="grid gap-1.5">
        <Label>Periode Tagihan</Label>
        <Select value={chosen} onValueChange={setPeriod}>
          <SelectTrigger className="w-full" data-testid="lunas-period-select">
            <SelectValue>{(v) => (v ? periodLabel(v as string) : "Memuat periode...")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(current ? periodOptions(current) : []).map((p) => (
              <SelectItem key={p} value={p} disabled={paid.has(p)} data-testid={`lunas-period-option-${p}`}>
                {periodLabel(p)} {paid.has(p) ? "· sudah lunas" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="l-amount">Jumlah Bayar (Rp)</Label>
          <Input id="l-amount" type="number" min={0} step={1000} value={amount} onChange={(e) => setAmount(e.target.value)} className="font-mono" data-testid="lunas-amount-input" />
        </div>
        <div className="grid gap-1.5">
          <Label>Metode</Label>
          <Select value={method} onValueChange={setMethod}>
            <SelectTrigger className="w-full" data-testid="lunas-method-select">
              <SelectValue>{(v) => v as string}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="l-note">Catatan (opsional)</Label>
        <Input id="l-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="cth. dibayar via istri" data-testid="lunas-note-input" />
      </div>
      <p className="text-xs text-slate-500" data-testid="lunas-paid-date">
        Tanggal bayar: <span className="font-semibold">{meta.data ? dateLabel(meta.data.today) : "hari ini"}</span> (otomatis)
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Batal</Button>
        <Button type="submit" disabled={pay.isPending || !chosen} className="bg-emerald-600 hover:bg-emerald-700" data-testid="btn-confirm-lunas-submit">
          {pay.isPending ? "Menyimpan..." : "Tandai Lunas"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function TandaiLunasDialog({
  customer,
  onClose,
}: {
  customer: Customer | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={customer !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md" data-testid="lunas-dialog">
        <DialogHeader>
          <DialogTitle>Tandai Lunas</DialogTitle>
          <DialogDescription>Catat pembayaran tagihan internet untuk satu periode.</DialogDescription>
        </DialogHeader>
        {customer && <LunasForm key={customer.id} customer={customer} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
