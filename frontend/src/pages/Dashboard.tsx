import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle2, MessageCircle, TrendingUp, Users, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import AppLayout, { PageHeader } from "@/components/AppLayout";
import StatusBadge, { PackageBadge } from "@/components/StatusBadge";
import TandaiLunasDialog from "@/components/TandaiLunasDialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { useBusiness } from "@/lib/business";
import { BULAN, periodLabel, reminderMessage, rupiah, waLink } from "@/lib/format";
import type { Customer, DashboardStats } from "@/lib/types";
import { cn } from "@/lib/utils";

function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
  testid,
  children,
  onClick,
  expanded = false,
  expandedContent,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ReactNode;
  tone: "blue" | "emerald" | "rose" | "amber";
  testid: string;
  children?: ReactNode;
  onClick?: () => void;
  expanded?: boolean;
  expandedContent?: ReactNode;
}) {
  const tones = {
    blue: "bg-sky-100 text-sky-700",
    emerald: "bg-emerald-100 text-emerald-700",
    rose: "bg-rose-100 text-rose-700",
    amber: "bg-amber-100 text-amber-700",
  };
  return (
    <div
      className={cn(
        "animate-rise-in rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-transform duration-150 ease-out",
        onClick && "hover:-translate-y-0.5",
        expanded && "sm:col-span-2 lg:col-span-4",
      )}
      data-testid={testid}
    >
      {onClick ? (
        <button
          type="button"
          className="w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
          onClick={onClick}
          aria-expanded={expanded}
          aria-controls={`${testid}-details`}
        >
          <div className="flex items-start justify-between">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <span className={cn("flex size-9 items-center justify-center rounded-lg", tones[tone])}>{icon}</span>
          </div>
          <p className="mt-3 font-heading text-3xl font-semibold tracking-tight text-slate-900" data-testid={`${testid}-value`}>
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
          {children}
          <p className="mt-2 text-xs font-medium text-sky-700">
            {expanded ? "Klik untuk menutup daftar" : "Klik untuk melihat daftar"}
          </p>
        </button>
      ) : (
        <>
          <div className="flex items-start justify-between">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <span className={cn("flex size-9 items-center justify-center rounded-lg", tones[tone])}>{icon}</span>
          </div>
          <p className="mt-3 font-heading text-3xl font-semibold tracking-tight text-slate-900" data-testid={`${testid}-value`}>
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
          {children}
        </>
      )}
      {expanded && <div id={`${testid}-details`} className="mt-4 border-t border-slate-100 pt-4">{expandedContent}</div>}
    </div>
  );
}

function CustomerStatusCard({
  status,
  customers,
  isLoading,
  isError,
  period,
  businessName,
  onPay,
}: {
  status: "lunas" | "nunggak";
  customers: Customer[];
  isLoading: boolean;
  isError: boolean;
  period: string;
  businessName: string;
  onPay: (customer: Customer) => void;
}) {
  const paid = status === "lunas";

  return (
    <div data-testid={paid ? "lunas-list-card" : "nunggak-list-card"}>
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold">{paid ? "Daftar pelanggan lunas" : "Daftar pelanggan nunggak"}</p>
          <p className="text-xs text-slate-500">
            {isLoading ? "Memuat pelanggan..." : isError ? "Data tidak tersedia" : `${customers.length} pelanggan`}
          </p>
        </div>
        <StatusBadge status={status} />
      </div>
      <ul className="max-h-[320px] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-100">
        {isLoading && (
          <li className="p-6 text-center text-sm text-slate-400" data-testid={`${status}-loading`}>
            Memuat daftar pelanggan...
          </li>
        )}
        {isError && (
          <li className="p-6 text-center text-sm text-red-600" data-testid={`${status}-error`}>
            Daftar pelanggan tidak dapat dimuat.
          </li>
        )}
        {!isLoading && !isError && customers.length === 0 && (
          <li className="p-6 text-center text-sm text-slate-400" data-testid={`${status}-empty`}>
            {paid ? "Belum ada pelanggan yang lunas bulan ini." : "Semua pelanggan sudah lunas 🎉"}
          </li>
        )}
        {!isLoading && !isError && customers.map((customer) => (
          <li
            key={customer.id}
            className="flex items-center gap-3 px-5 py-3 transition-colors duration-100 hover:bg-slate-50"
            data-testid={`${status}-row-${customer.id}`}
          >
            <div className="min-w-0 flex-1">
              <Link to={`/pelanggan/${customer.id}`} className="block truncate font-medium text-slate-900 hover:text-sky-700">
                {customer.name}
              </Link>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <PackageBadge name={customer.package_name} speed={customer.speed_mbps} />
                <span className="font-mono text-xs text-slate-600">{rupiah(customer.monthly_fee)}</span>
              </div>
            </div>
            {!paid && (
              <>
                {period && customer.phone && (
                  <a
                    href={waLink(customer.phone, reminderMessage(customer.name, customer.monthly_fee, period, businessName))}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Kirim pengingat WA ke ${customer.name}`}
                    className={buttonVariants({ variant: "outline", size: "icon-sm" })}
                    data-testid={`btn-wa-reminder-${customer.id}`}
                  >
                    <MessageCircle className="size-4 text-emerald-600" />
                  </a>
                )}
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => onPay(customer)}
                  data-testid={`btn-tandai-lunas-${customer.id}`}
                >
                  Lunas
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function registrationLabel(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function CustomerRegistrationCard({
  customers,
  isLoading,
  isError,
}: {
  customers: Customer[];
  isLoading: boolean;
  isError: boolean;
}) {
  return (
    <div data-testid="registered-list-card">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold">Daftar pelanggan aktif</p>
          <p className="text-xs text-slate-500">
            {isLoading ? "Memuat pelanggan..." : isError ? "Data tidak tersedia" : `${customers.length} pelanggan`}
          </p>
        </div>
      </div>
      <ul className="max-h-[320px] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-100">
        {isLoading && (
          <li className="p-6 text-center text-sm text-slate-400" data-testid="registered-loading">
            Memuat daftar pelanggan...
          </li>
        )}
        {isError && (
          <li className="p-6 text-center text-sm text-red-600" data-testid="registered-error">
            Daftar pelanggan tidak dapat dimuat.
          </li>
        )}
        {!isLoading && !isError && customers.length === 0 && (
          <li className="p-6 text-center text-sm text-slate-400" data-testid="registered-empty">
            Belum ada pelanggan aktif terdaftar.
          </li>
        )}
        {!isLoading && !isError && customers.map((customer) => (
          <li
            key={customer.id}
            className="flex items-center gap-3 px-5 py-3 transition-colors duration-100 hover:bg-slate-50"
            data-testid={`registered-row-${customer.id}`}
          >
            <div className="min-w-0 flex-1">
              <Link to={`/pelanggan/${customer.id}`} className="block truncate font-medium text-slate-900 hover:text-sky-700">
                {customer.name}
              </Link>
              <p className="mt-0.5 text-xs text-slate-500">Terdaftar {registrationLabel(customer.created_at)}</p>
            </div>
            <StatusBadge status={customer.status_bulan_ini} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const stats = useQuery({ queryKey: ["dashboard"], queryFn: () => apiGet<DashboardStats>("/dashboard") });
  const customers = useQuery({ queryKey: ["customers"], queryFn: () => apiGet<Customer[]>("/customers") });
  const [paying, setPaying] = useState<Customer | null>(null);
  const [expandedStatus, setExpandedStatus] = useState<"terdaftar" | "lunas" | "nunggak" | null>(null);
  const BUSINESS = useBusiness();

  const s = stats.isError ? undefined : stats.data;
  const customerList = customers.data ?? [];
  const nunggak = customerList.filter((c) => c.status_bulan_ini === "nunggak");
  const lunas = customerList.filter((c) => c.status_bulan_ini === "lunas");
  const registrations = [...customerList].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const pctLunas = s && s.total_pelanggan ? Math.round((s.pelanggan_lunas / s.total_pelanggan) * 100) : 0;
  const chartData = (s?.omzet_6_bulan ?? []).map((o) => ({
    label: BULAN[Number(o.period.slice(5, 7)) - 1].slice(0, 3),
    period: o.period,
    total: o.total,
  }));

  return (
    <AppLayout>
      <PageHeader
        title="Dashboard"
        subtitle={s ? <>Ringkasan periode <span className="font-semibold text-slate-700">{periodLabel(s.periode)}</span></> : "Ringkasan tagihan bulan berjalan"}
        actions={
          <Link to="/pelanggan" className={buttonVariants({ variant: "outline" })} data-testid="dashboard-goto-customers">
            Kelola Pelanggan <ArrowRight className="size-4" />
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          testid="stat-total-pelanggan"
          label="Pelanggan Aktif"
          tone="blue"
          icon={<Users className="size-4" />}
          value={s?.total_pelanggan ?? "–"}
          hint="Masuk daftar tagihan aktif"
          onClick={() => setExpandedStatus((current) => current === "terdaftar" ? null : "terdaftar")}
          expanded={expandedStatus === "terdaftar"}
          expandedContent={
            <CustomerRegistrationCard
              customers={registrations}
              isLoading={customers.isLoading}
              isError={customers.isError}
            />
          }
        />
        <StatCard testid="stat-omzet" label="Omzet Bulan Ini" tone="amber" icon={<Wallet className="size-4" />} value={s ? rupiah(s.omzet_bulan_ini) : "–"} hint={s ? `Total sepanjang waktu ${rupiah(s.omzet_total)}` : undefined} />
        <StatCard
          testid="stat-nunggak"
          label="Pelanggan Nunggak"
          tone="rose"
          icon={<AlertTriangle className="size-4" />}
          value={s?.pelanggan_nunggak ?? "–"}
          hint={s ? `Belum tertagih ${rupiah(s.nominal_nunggak)}` : undefined}
          onClick={() => setExpandedStatus((current) => current === "nunggak" ? null : "nunggak")}
          expanded={expandedStatus === "nunggak"}
          expandedContent={
            <CustomerStatusCard
              status="nunggak"
              customers={nunggak}
              isLoading={customers.isLoading}
              isError={customers.isError}
              period={s?.periode ?? ""}
              businessName={BUSINESS.name}
              onPay={setPaying}
            />
          }
        />
        <StatCard
          testid="stat-lunas"
          label="Pelanggan Lunas"
          tone="emerald"
          icon={<CheckCircle2 className="size-4" />}
          value={s?.pelanggan_lunas ?? "–"}
          hint={`${pctLunas}% sudah bayar bulan ini`}
          onClick={() => setExpandedStatus((current) => current === "lunas" ? null : "lunas")}
          expanded={expandedStatus === "lunas"}
          expandedContent={
            <CustomerStatusCard
              status="lunas"
              customers={lunas}
              isLoading={customers.isLoading}
              isError={customers.isError}
              period={s?.periode ?? ""}
              businessName={BUSINESS.name}
              onPay={setPaying}
            />
          }
        >
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-out" style={{ width: `${pctLunas}%` }} />
          </div>
        </StatCard>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" data-testid="omzet-chart-card">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Omzet 6 Bulan Terakhir</h3>
              <p className="text-xs text-slate-500">Total pembayaran yang diterima per periode</p>
            </div>
            <TrendingUp className="size-5 text-sky-600" />
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} fontSize={11} width={48} tickFormatter={(v: number) => `${Math.round(v / 1000)}rb`} />
                  <Tooltip cursor={{ fill: "#F1F5F9" }} formatter={(value: number) => [rupiah(value), "Omzet"]} />
                  <Bar dataKey="total" fill="#0284C7" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">Data omzet belum tersedia</div>
            )}
          </div>
        </section>
      </div>

      <TandaiLunasDialog customer={paying} onClose={() => setPaying(null)} />
    </AppLayout>
  );
}
