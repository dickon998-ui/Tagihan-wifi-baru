import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiPost } from "@/lib/api";
import { useBusiness } from "@/lib/business";
import CompanyLogo from "@/components/CompanyLogo";
import { errorMessage } from "@/lib/format";
import { beginSession, meQuery } from "@/lib/session";
import type { AdminUser } from "@/lib/types";

export default function Login() {
  const navigate = useNavigate();
  const BUSINESS = useBusiness();
  const me = useQuery(meQuery);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (me.data) navigate("/", { replace: true });
  }, [me.data, navigate]);

  const login = useMutation({
    mutationFn: () => apiPost<AdminUser>("/auth/login", { username: username.trim(), password }),
    onSuccess: () => {
      beginSession();
      navigate("/", { replace: true });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate();
  };

  return (
    <div className="relative grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -left-24 top-1/3 size-[520px] rounded-full border border-sky-500/20" />
        <div className="pointer-events-none absolute -left-8 top-[42%] size-[360px] rounded-full border border-sky-400/25" />
        <div className="pointer-events-none absolute left-10 top-[51%] size-[200px] rounded-full border border-sky-300/30" />
        <div className="flex items-center gap-3">
          <CompanyLogo logo={BUSINESS.logo} className="size-11" fallbackClassName="bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/40" testid="login-logo" />
          <span className="font-heading text-lg font-semibold" data-testid="login-company-name">{BUSINESS.name}</span>
        </div>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-5xl font-semibold leading-[1.05] tracking-[-0.03em]">
            Tagihan rapi,<br />
            <span className="text-sky-300">sinyal lancar.</span>
          </h2>
          <p className="mt-4 text-slate-400">
            Kelola pelanggan, paket internet, pembayaran bulanan, invoice dan kuitansi dalam satu tempat.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-background p-6">
        <form
          onSubmit={submit}
          className="animate-rise-in w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.35)]"
          data-testid="login-form"
        >
          <div className="mb-6">
            <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <Lock className="size-5" />
            </div>
            <h1 className="text-2xl font-semibold">Masuk</h1>
            <p className="text-sm text-slate-500">Gunakan akun admin atau petugas untuk melanjutkan.</p>
          </div>
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="username">Username</Label>
              <Input id="username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} data-testid="login-username-input" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="login-password-input" />
            </div>
            {login.isError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="login-error-message">
                {errorMessage(login.error, "Gagal login, coba lagi")}
              </p>
            )}
            <Button type="submit" size="lg" disabled={login.isPending} data-testid="login-form-submit-button">
              {login.isPending ? "Memeriksa..." : "Masuk"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
