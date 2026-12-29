import { useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { FileText, History, LayoutDashboard, LogOut, Menu, Settings as SettingsIcon, Users, Package as PackageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import CompanyLogo from "@/components/CompanyLogo";
import { endSession, meQuery } from "@/lib/session";
import { useQuery } from "@tanstack/react-query";
import { useBusiness } from "@/lib/business";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/format";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/pelanggan", label: "Pelanggan", icon: Users, testid: "nav-pelanggan" },
  { to: "/paket", label: "Paket Internet", icon: PackageIcon, testid: "nav-paket" },
  { to: "/laporan", label: "Laporan Bulanan", icon: FileText, testid: "nav-laporan" },
  { to: "/aktivitas", label: "Riwayat Aktivitas", icon: History, testid: "nav-aktivitas" },
  { to: "/pengaturan", label: "Pengaturan", icon: SettingsIcon, testid: "nav-pengaturan" },
];

function Brand() {
  const BUSINESS = useBusiness();
  return (
    <div className="flex items-center gap-3 px-5 py-6">
      <div className="relative">
        <CompanyLogo logo={BUSINESS.logo} fallbackClassName="bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/30" testid="sidebar-logo" />
        <span className="animate-signal absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-emerald-400" />
      </div>
      <div className="min-w-0 leading-tight">
        <p className="truncate font-heading text-[15px] font-semibold text-white" data-testid="sidebar-company-name">{BUSINESS.name}</p>
        <p className="text-xs text-slate-400">Sistem Tagihan WiFi</p>
      </div>
    </div>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === "/"}
          onClick={onNavigate}
          data-testid={item.testid}
          className={({ isActive }) =>
            cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
              isActive
                ? "bg-slate-800 text-sky-300 shadow-[inset_3px_0_0_#38BDF8]"
                : "text-slate-300 hover:bg-slate-800/60 hover:text-white",
            )
          }
        >
          <item.icon className="size-4 transition-transform duration-150 group-hover:scale-110" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const me = useQuery(meQuery);
  const BUSINESS = useBusiness();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const logout = async () => {
    try {
      await endSession();
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(errorMessage(error, "Tidak dapat keluar. Periksa koneksi lalu coba lagi."));
    }
  };

  const footer = (
    <div className="mt-auto border-t border-slate-800 p-4">
      <p className="mb-2 text-xs text-slate-400">
        Masuk sebagai{" "}
        <span className="font-semibold text-slate-200" data-testid="current-admin-username">
          {me.data?.display_name || me.data?.username || "admin"}
        </span>
      </p>
      <Button
        variant="ghost"
        className="w-full justify-start gap-2 text-slate-300 hover:bg-slate-800 hover:text-white"
        onClick={logout}
        data-testid="logout-button"
      >
        <LogOut className="size-4" /> Keluar
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-svh bg-background">
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col bg-sidebar md:flex">
        <Brand />
        <NavItems />
        {footer}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex min-w-0 items-center gap-2 font-heading font-semibold">
            <CompanyLogo logo={BUSINESS.logo} className="size-7 rounded-lg" fallbackClassName="text-sky-600" />
            <span className="truncate">{BUSINESS.name}</span>
          </div>
          <Button variant="outline" size="icon" onClick={() => setMobileOpen(true)} data-testid="mobile-menu-button">
            <Menu className="size-4" />
          </Button>
        </header>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="flex w-64 flex-col border-slate-800 bg-sidebar p-0 text-white">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Brand />
            <NavItems onNavigate={() => setMobileOpen(false)} />
            {footer}
          </SheetContent>
        </Sheet>

        <motion.main
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="flex-1 p-4 sm:p-6 lg:p-8"
        >
          {children}
        </motion.main>
      </div>
      <Toaster richColors />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-sky-700">Tagihan WiFi</p>
        <h1 className="text-3xl font-semibold text-slate-900 sm:text-4xl" data-testid="page-title">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
