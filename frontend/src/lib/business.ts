import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import type { CompanySettings } from "@/lib/types";

// Fallback saat backend tidak tersedia (preview statis). Data asli diatur di halaman Pengaturan.
export const DEFAULT_BUSINESS: CompanySettings = {
  name: "Sukamaju WiFi Net",
  tagline: "Layanan Internet RT/RW Net",
  address: "Jl. Raya Sukamaju No. 1, Kec. Sukamaju",
  phone: "0812-0000-1234",
  collector: "Admin Penagihan",
  banks: [
    { bank: "BCA", number: "1234567890", holder: "Sukamaju WiFi Net" },
    { bank: "BRI", number: "0987-01-123456-50-1", holder: "Sukamaju WiFi Net" },
  ],
  logo: "",
};

const LOADING: CompanySettings = { ...DEFAULT_BUSINESS, name: "", tagline: "", address: "", phone: "", collector: "", banks: [] };

export const settingsQuery = {
  queryKey: ["settings"],
  queryFn: () => apiGet<CompanySettings>("/settings"),
  staleTime: 5 * 60 * 1000,
} as const;

/** Profil perusahaan (nama, logo, alamat, rekening) untuk sidebar, login, invoice, kuitansi. */
export function useBusiness(): CompanySettings {
  const q = useQuery(settingsQuery);
  if (q.data) return q.data;
  return q.isError ? DEFAULT_BUSINESS : LOADING;
}

export const PAYMENT_METHODS = ["Tunai", "Transfer BCA", "Transfer BRI", "Transfer Mandiri", "QRIS", "E-Wallet"];
