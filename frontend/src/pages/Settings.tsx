import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import AppLayout, { PageHeader } from "@/components/AppLayout";
import CompanyLogo from "@/components/CompanyLogo";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { settingsQuery } from "@/lib/business";
import { errorMessage } from "@/lib/format";
import { meQuery } from "@/lib/session";
import type { AdminUser, BankAccount, CompanySettings, UserInput } from "@/lib/types";

const MAX_SIDE = 320;

/** Perkecil gambar di browser agar logo ringan (maks. 320px, PNG). */
function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode"));
      img.onload = () => {
        const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function SettingsForm({ initial }: { initial: CompanySettings }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<CompanySettings>(initial);
  const set = <K extends keyof CompanySettings>(key: K, value: CompanySettings[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setBank = (i: number, patch: Partial<BankAccount>) =>
    set("banks", form.banks.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));

  const save = useMutation({
    mutationFn: (body: CompanySettings) => apiPut<CompanySettings>("/settings", body),
    onSuccess: (saved) => {
      qc.setQueryData(settingsQuery.queryKey, saved);
      toast.success("Profil perusahaan disimpan");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast.error("Gunakan gambar PNG, JPG, atau WEBP");
      return;
    }
    try {
      set("logo", await resizeImage(file));
    } catch {
      toast.error("Gambar tidak dapat dibaca");
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ ...form, banks: form.banks.filter((b) => b.bank.trim() || b.number.trim()) });
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-12" data-testid="settings-form">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4">
        <h3 className="text-lg font-semibold">Logo</h3>
        <p className="text-xs text-slate-500">Tampil di menu, halaman login, invoice, kuitansi, dan laporan PDF.</p>
        <div className="mt-5 flex flex-col items-center gap-4 rounded-xl bg-slate-50 p-6">
          <CompanyLogo logo={form.logo} className="size-28 rounded-2xl" fallbackClassName="bg-sky-100 text-sky-700 [&_svg]:size-12" testid="settings-logo-preview" />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} data-testid="settings-logo-upload-button">
              <ImagePlus className="size-4" /> {form.logo ? "Ganti" : "Unggah"} logo
            </Button>
            {form.logo && (
              <Button type="button" variant="ghost" className="text-red-600" onClick={() => set("logo", "")} data-testid="settings-logo-remove-button">
                <X className="size-4" /> Hapus
              </Button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onLogo} data-testid="settings-logo-input" />
          <p className="text-center text-xs text-slate-400">PNG/JPG/WEBP, otomatis diperkecil. Logo persegi paling bagus.</p>
        </div>
      </section>

      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8">
        <h3 className="text-lg font-semibold">Profil Perusahaan</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="s-name">Nama aplikasi / usaha</Label>
            <Input id="s-name" required maxLength={80} value={form.name} onChange={(e) => set("name", e.target.value)} data-testid="settings-name-input" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-tagline">Slogan / keterangan</Label>
            <Input id="s-tagline" maxLength={120} value={form.tagline} onChange={(e) => set("tagline", e.target.value)} data-testid="settings-tagline-input" />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="s-address">Alamat</Label>
          <Textarea id="s-address" rows={2} maxLength={200} value={form.address} onChange={(e) => set("address", e.target.value)} data-testid="settings-address-input" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="s-phone">No HP / WhatsApp usaha</Label>
            <Input id="s-phone" maxLength={40} value={form.phone} onChange={(e) => set("phone", e.target.value)} data-testid="settings-phone-input" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-collector">Nama penanda tangan</Label>
            <Input id="s-collector" maxLength={80} value={form.collector} onChange={(e) => set("collector", e.target.value)} data-testid="settings-collector-input" />
          </div>
        </div>

        <div className="mt-2">
          <div className="mb-2 flex items-center justify-between">
            <Label>Rekening pembayaran (tampil di invoice)</Label>
            <Button type="button" size="sm" variant="outline" disabled={form.banks.length >= 5} onClick={() => set("banks", [...form.banks, { bank: "", number: "", holder: form.name }])} data-testid="settings-add-bank-button">
              <Plus className="size-4" /> Rekening
            </Button>
          </div>
          <div className="grid gap-2">
            {form.banks.length === 0 && <p className="text-xs text-slate-400">Belum ada rekening.</p>}
            {form.banks.map((b, i) => (
              <div key={i} className="grid grid-cols-[90px_1fr_1fr_auto] gap-2" data-testid={`settings-bank-row-${i}`}>
                <Input placeholder="Bank" value={b.bank} onChange={(e) => setBank(i, { bank: e.target.value })} data-testid={`settings-bank-name-${i}`} />
                <Input placeholder="No rekening" className="font-mono" value={b.number} onChange={(e) => setBank(i, { number: e.target.value })} data-testid={`settings-bank-number-${i}`} />
                <Input placeholder="Atas nama" value={b.holder} onChange={(e) => setBank(i, { holder: e.target.value })} data-testid={`settings-bank-holder-${i}`} />
                <Button type="button" variant="ghost" size="icon" className="text-red-600" onClick={() => set("banks", form.banks.filter((_, idx) => idx !== i))} aria-label="Hapus rekening" data-testid={`settings-bank-remove-${i}`}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <Button type="submit" disabled={save.isPending} data-testid="settings-save-button">
            {save.isPending ? "Menyimpan..." : "Simpan Profil"}
          </Button>
        </div>
      </section>
    </form>
  );
}

function UserManagement() {
  const qc = useQueryClient();
  const me = useQuery(meQuery);
  const users = useQuery({
    queryKey: ["users"],
    queryFn: () => apiGet<AdminUser[]>("/users"),
    enabled: me.data?.role === "admin",
  });
  const [form, setForm] = useState<UserInput>({ username: "", display_name: "", password: "" });
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
    new_password_confirmation: "",
  });

  const create = useMutation({
    mutationFn: (body: UserInput) => apiPost<AdminUser>("/users", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      setForm({ username: "", display_name: "", password: "" });
      toast.success("Akun petugas ditambahkan");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/users/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      setDeleting(null);
      toast.success("Akun petugas dihapus");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const changePassword = useMutation({
    mutationFn: (body: typeof passwordForm) => apiPost<{ ok: boolean }>("/auth/change-password", body),
    onSuccess: () => {
      setPasswordForm({ current_password: "", new_password: "", new_password_confirmation: "" });
      toast.success("Password admin berhasil diubah. Sesi admin lain telah dikeluarkan.");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (me.data?.role !== "admin") return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(form);
  };

  return (
    <>
      <section className="mt-6 grid gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm" data-testid="admin-password-section">
        <div>
          <h3 className="text-lg font-semibold">Ganti Password Admin</h3>
          <p className="text-sm text-slate-500">Masukkan password saat ini untuk mengatur password baru. Sesi admin lain akan dikeluarkan setelah perubahan berhasil.</p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            changePassword.mutate(passwordForm);
          }}
          className="grid max-w-xl gap-3"
          data-testid="admin-password-form"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="admin-current-password">Password saat ini</Label>
            <Input
              id="admin-current-password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
              value={passwordForm.current_password}
              onChange={(event) => setPasswordForm((formValue) => ({ ...formValue, current_password: event.target.value }))}
              data-testid="admin-current-password-input"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="admin-new-password">Password baru (minimal 8 karakter)</Label>
            <Input
              id="admin-new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              value={passwordForm.new_password}
              onChange={(event) => setPasswordForm((formValue) => ({ ...formValue, new_password: event.target.value }))}
              data-testid="admin-new-password-input"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="admin-new-password-confirmation">Ulangi password baru</Label>
            <Input
              id="admin-new-password-confirmation"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              value={passwordForm.new_password_confirmation}
              onChange={(event) => setPasswordForm((formValue) => ({ ...formValue, new_password_confirmation: event.target.value }))}
              data-testid="admin-new-password-confirmation-input"
            />
            {passwordForm.new_password_confirmation && passwordForm.new_password !== passwordForm.new_password_confirmation && (
              <p className="text-xs text-red-600" data-testid="admin-password-mismatch">Konfirmasi password tidak cocok.</p>
            )}
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={
                changePassword.isPending ||
                passwordForm.new_password.length < 8 ||
                passwordForm.new_password !== passwordForm.new_password_confirmation
              }
              data-testid="admin-change-password-submit"
            >
              {changePassword.isPending ? "Menyimpan..." : "Simpan Password Baru"}
            </Button>
          </div>
        </form>
      </section>

      <section className="mt-6 grid gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm" data-testid="user-management">
        <div>
          <h3 className="text-lg font-semibold">Akun Petugas</h3>
          <p className="text-sm text-slate-500">Setiap petugas masuk dengan akunnya sendiri agar pencatatan pembayaran dan penghapusan jelas.</p>
        </div>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" data-testid="create-user-form">
          <div className="grid gap-1.5">
            <Label htmlFor="user-display-name">Nama petugas</Label>
            <Input id="user-display-name" required maxLength={80} value={form.display_name} onChange={(e) => setForm((v) => ({ ...v, display_name: e.target.value }))} data-testid="user-display-name-input" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="user-username">Username</Label>
            <Input id="user-username" required minLength={3} maxLength={50} autoComplete="off" value={form.username} onChange={(e) => setForm((v) => ({ ...v, username: e.target.value }))} data-testid="user-username-input" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="user-password">Password awal (minimal 8 karakter)</Label>
            <Input id="user-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={form.password} onChange={(e) => setForm((v) => ({ ...v, password: e.target.value }))} data-testid="user-password-input" />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={create.isPending} data-testid="create-user-submit">
              <Plus className="size-4" /> {create.isPending ? "Menyimpan..." : "Tambah Petugas"}
            </Button>
          </div>
        </form>

        {users.isError && <p className="text-sm text-red-600">Daftar akun tidak dapat dimuat.</p>}
        {users.data && (
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {users.data.map((account) => (
              <div key={account.id} className="flex items-center justify-between gap-3 py-3" data-testid={`user-row-${account.id}`}>
                <div>
                  <p className="font-medium">{account.display_name || account.username}</p>
                  <p className="text-xs text-slate-500">@{account.username} · {account.role === "admin" ? "Admin" : "Petugas"}</p>
                </div>
                {account.role === "staff" && (
                  <Button type="button" variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleting(account)} aria-label={`Hapus akun ${account.username}`} data-testid={`delete-user-${account.id}`}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Hapus akun petugas?"
        description={<>Akun <b>{deleting?.display_name || deleting?.username}</b> tidak dapat digunakan untuk login lagi.</>}
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

export default function Settings() {
  const settings = useQuery(settingsQuery);
  return (
    <AppLayout>
      <PageHeader title="Pengaturan" subtitle="Profil perusahaan dan akun petugas" />
      {settings.data ? (
        <>
          <SettingsForm initial={settings.data} />
          <UserManagement />
        </>
      ) : (
        <div className="h-64 animate-pulse rounded-xl bg-slate-200/70" data-testid="settings-loading" />
      )}
    </AppLayout>
  );
}
