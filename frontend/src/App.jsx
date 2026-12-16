import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Shell from "./layout/Shell";
import Landing from "./pages/guest/Landing";
import AuthPage from "./pages/guest/AuthPage";
const Scanner = lazy(() => import("./pages/guest/Scanner"));
const Memory = lazy(() => import("./pages/guest/Memory"));
const Customer = lazy(() => import("./pages/customer/Customer"));
const Editor = lazy(() => import("./pages/customer/Editor"));
const Admin = lazy(() => import("./pages/admin/Admin"));

function Guard({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading)
    return (
      <div className="page">
        <p>Memuat akun...</p>
      </div>
    );
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return user.role === role ? (
    children
  ) : (
    <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} replace />
  );
}
function AppRoutes() {
  return (
    <Shell>
      <Suspense fallback={<div className="page">Memuat halaman...</div>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/scan-couple" element={<Scanner />} />
          <Route path="/m/:code" element={<Memory />} />
          <Route
            path="/dashboard"
            element={
              <Guard role="customer">
                <Customer />
              </Guard>
            }
          />
          <Route
            path="/dashboard/:code"
            element={
              <Guard role="customer">
                <Editor />
              </Guard>
            }
          />
          <Route
            path="/admin"
            element={
              <Guard role="admin">
                <Admin />
              </Guard>
            }
          />
          <Route
            path="/admin/:code"
            element={
              <Guard role="admin">
                <Editor admin />
              </Guard>
            }
          />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}
const queryClient = new QueryClient();
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
          <Toaster position="top-center" />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
