import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import CompanyLogo from "@/components/CompanyLogo";
import { useBusiness } from "@/lib/business";

/** Lembar cetak A4: toolbar disembunyikan saat print, gunakan "Simpan sebagai PDF" di dialog print. */
export default function PrintShell({ backTo, children }: { backTo: string; children: ReactNode }) {
  return (
    <div className="min-h-svh bg-slate-200/70 py-6 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-2 px-4">
        <Link to={backTo} className={buttonVariants({ variant: "outline" })} data-testid="print-back-link">
          <ArrowLeft className="size-4" /> Kembali
        </Link>
        <div className="flex items-center gap-2">
          <p className="hidden text-xs text-slate-500 sm:block">Pilih "Simpan sebagai PDF" untuk menyimpan file</p>
          <Button onClick={() => window.print()} data-testid="print-button">
            <Printer className="size-4" /> Cetak / PDF
          </Button>
        </div>
      </div>
      <div className="print-sheet relative mx-auto max-w-[210mm] bg-white p-10 text-[#111827] shadow-xl">{children}</div>
    </div>
  );
}

export function LetterHead({ title, number }: { title: string; number: string }) {
  const BUSINESS = useBusiness();
  return (
    <div className="flex items-start justify-between border-b-2 border-[#0284C7] pb-5">
      <div className="flex items-start gap-3">
        <CompanyLogo logo={BUSINESS.logo} className="size-12 rounded-lg" fallbackClassName="bg-[#0284C7] text-white" testid="print-logo" />
        <div>
          <p className="font-heading text-xl font-bold" data-testid="print-company-name">{BUSINESS.name}</p>
          <p className="text-xs text-[#4B5563]">{BUSINESS.tagline}</p>
          <p className="text-xs text-[#4B5563]">{[BUSINESS.address, BUSINESS.phone].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="text-right">
        <p className="font-heading text-2xl font-bold tracking-wide text-[#0284C7]" data-testid="print-doc-title">{title}</p>
        <p className="font-mono text-xs text-[#4B5563]" data-testid="print-doc-number">{number}</p>
      </div>
    </div>
  );
}
