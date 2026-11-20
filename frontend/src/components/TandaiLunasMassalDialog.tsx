import { useState } from "react";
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiPost } from "@/lib/api";
import { PAYMENT_METHODS } from "@/lib/business";
import { errorMessage, periodLabel, rupiah } from "@/lib/format";
import type { Customer, Payment, PaymentInput } from "@/lib/types";

export default function TandaiLunasMassalDialog({
  open,
  customers,
  period,
  onClose,
}: {
  open: boolean;
  customers: Customer[];
  period?: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [method, setMethod] = useState("Tunai");
  const total = customers.reduce((sum, customer) => sum + customer.monthly_fee, 0);

  const pay = useMutation({
    mutationFn: async () => {
      if (!period) throw new Error("Periode tagihan belum tersedia");

      const succeeded: string[] = [];
      const failed: { name: string; message: string }[] = [];

      for (const customer of customers) {
        const body: PaymentInput = {
          customer_id: customer.id,
          period,
          amount: null,
          method,
          note: "",
        };
        try {
          await apiPost<Payment>("/payments", body);
          succeeded.push(customer.id);
        } catch (error) {
          failed.push({ name: customer.name, message: errorMessage(error) });
        }
      }

      return { succeeded, failed };
    },
    onSuccess: ({ succeeded, failed }) => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["customer"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["report"] });

      if (succeeded.length > 0) {
        toast.success(`${succeeded.length} pembayaran berhasil dicatat untuk ${period ? periodLabel(period) : "periode ini"}.`);
      }
      if (failed.length > 0) {
        const details = failed.slice(0, 2).map((item) => `${item.name}: ${item.message}`).join("; ");
        const more = failed.length > 2 ? `; dan ${failed.length - 2} lainnya` : "";
        toast.error(`${failed.length} pembayaran gagal. ${details}${more}`);
      }
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pay.isPending) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg" data-testid="bulk-payment-dialog">
        <DialogHeader>
          <DialogTitle>Tandai Lunas Sekaligus</DialogTitle>
          <DialogDescription>
            Pembayaran dicatat untuk periode berjalan. Nominal setiap pelanggan mengikuti tagihan masing-masing.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <p className="font-semibold text-slate-900">
              {customers.length} pelanggan · Total {rupiah(total)}
            </p>
            <p className="mt-1 text-slate-500">{period ? periodLabel(period) : "Memuat periode..."}</p>
            {customers.length > 0 && (
              <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-slate-600">
                {customers.map((customer) => (
                  <li key={customer.id} className="flex justify-between gap-3">
                    <span className="truncate">{customer.name}</span>
                    <span className="shrink-0 font-mono">{rupiah(customer.monthly_fee)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label>Metode Pembayaran</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger className="w-full" data-testid="bulk-payment-method-select">
                <SelectValue>{(value) => value as string}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((paymentMethod) => (
                  <SelectItem key={paymentMethod} value={paymentMethod}>{paymentMethod}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pay.isPending}>
            Batal
          </Button>
          <Button
            type="button"
            className="bg-emerald-600 hover:bg-emerald-700"
            onClick={() => pay.mutate()}
            disabled={pay.isPending || customers.length === 0 || !period}
            data-testid="btn-confirm-bulk-payment"
          >
            {pay.isPending ? "Menyimpan..." : `Konfirmasi ${customers.length} Pembayaran`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
