// Hand-written mirrors of backend/models/wifi.py — keep both sides in sync in the same edit.

export type StatusBulanIni = "lunas" | "nunggak";

export interface AdminUser {
  id: string;
  username: string;
  display_name: string;
  role: "admin" | "staff";
}

export interface UserInput {
  username: string;
  display_name: string;
  password: string;
}

export interface OmzetBulan {
  period: string;
  total: number;
}

export interface DashboardStats {
  periode: string;
  today: string;
  total_pelanggan: number;
  pelanggan_lunas: number;
  pelanggan_nunggak: number;
  nominal_nunggak: number;
  omzet_bulan_ini: number;
  omzet_total: number;
  omzet_6_bulan: OmzetBulan[];
}

export interface Meta {
  today: string;
  period: string;
}

export interface Package {
  id: string;
  name: string;
  speed_mbps: number;
  price: number;
  description: string;
  created_at: string;
}

export interface PackageInput {
  name: string;
  speed_mbps: number;
  price: number;
  description: string;
}

export interface Payment {
  id: string;
  customer_id: string;
  customer_name: string;
  period: string;
  amount: number;
  method: string;
  paid_at: string;
  note: string;
  recorded_by_username: string | null;
  recorded_by_name: string | null;
  created_at: string;
}

export interface AuditEvent {
  id: string;
  entity_id: string;
  action:
    | "payment.deleted"
    | "customer.deleted"
    | "customer.bulk_deleted"
    | "customer.deactivated"
    | "customer.reactivated";
  actor_username: string;
  actor_name: string;
  customer_name: string;
  reason: string;
  period: string;
  amount: number | null;
  related_payment_count: number;
  related_payment_periods: string[];
  deleted_customer_count: number;
  created_at: string;
}

export interface BulkCustomerDeleteResult {
  deleted_customers: number;
  deleted_payments: number;
  files_marked_deleted: number;
}

export interface PaymentInput {
  customer_id: string;
  period: string;
  amount: number | null;
  method: string;
  note: string;
}

export interface Customer {
  id: string;
  name: string;
  address: string;
  phone: string;
  package_id: string | null;
  package_name: string;
  speed_mbps: number | null;
  monthly_fee: number;
  due_day: number;
  is_active: boolean;
  status_history: CustomerStatusChange[];
  status_bulan_ini: StatusBulanIni;
  created_at: string;
}

export interface CustomerStatusChange {
  status: "active" | "inactive";
  changed_at: string;
  changed_by_username: string;
  changed_by_name: string;
  reason: string;
}

export interface CustomerInput {
  name: string;
  address: string;
  phone: string;
  package_id: string | null;
  monthly_fee: number | null;
  due_day: number;
}

export interface CustomerDetail extends Customer {
  payments: Payment[];
}

export interface BankAccount {
  bank: string;
  number: string;
  holder: string;
}

export interface CompanySettings {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  collector: string;
  banks: BankAccount[];
  logo: string;
}

export interface MethodTotal {
  method: string;
  count: number;
  total: number;
}

export interface MonthlyReport {
  period: string;
  generated_on: string;
  total_pelanggan: number;
  pelanggan_lunas: number;
  pelanggan_nunggak: number;
  persen_lunas: number;
  omzet: number;
  nominal_nunggak: number;
  jumlah_transaksi: number;
  per_metode: MethodTotal[];
}

export interface ImportRowError {
  row: number;
  message: string;
}

export interface ImportResult {
  created: number;
  updated: number;
  errors: ImportRowError[];
}
