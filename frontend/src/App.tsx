import { Navigate, Route, Routes } from "react-router-dom";
import Login from "@/pages/Login";
import RequireAuth from "@/components/RequireAuth";
import Dashboard from "@/pages/Dashboard";
import Customers from "@/pages/Customers";
import CustomerDetail from "@/pages/CustomerDetail";
import Packages from "@/pages/Packages";
import Reports from "@/pages/Reports";
import Settings from "@/pages/Settings";
import Activity from "@/pages/Activity";
import PrintInvoice from "@/pages/PrintInvoice";
import PrintReceipt from "@/pages/PrintReceipt";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/pelanggan" element={<Customers />} />
        <Route path="/pelanggan/:id" element={<CustomerDetail />} />
        <Route path="/paket" element={<Packages />} />
        <Route path="/laporan" element={<Reports />} />
        <Route path="/pengaturan" element={<Settings />} />
        <Route path="/aktivitas" element={<Activity />} />
        <Route path="/tagihan/cetak/:id" element={<PrintInvoice />} />
        <Route path="/kuitansi/cetak/:id" element={<PrintReceipt />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
