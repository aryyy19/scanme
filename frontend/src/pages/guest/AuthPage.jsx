import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errorText } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
export default function AuthPage({ mode }) {
  const register = mode === "register",
    navigate = useNavigate(),
    [params] = useSearchParams(),
    { accept } = useAuth();
  const [form, setForm] = useState({
      name: "",
      email: "",
      password: "",
      password_confirmation: "",
    }),
    [busy, setBusy] = useState(false),
    [visible, setVisible] = useState(false),
    [formError, setFormError] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (register && form.password !== form.password_confirmation) {
      setFormError("Konfirmasi kata sandi belum sama.");
      return;
    }
    setFormError("");
    setBusy(true);
    try {
      const { data } = await api.post(register ? "/register" : "/login", form);
      accept(data);
      toast.success("Selamat datang di Scan Me");
      const next = params.get("next");
      navigate(
        /^\/(m\/[A-Za-z0-9]{32}|dashboard(?:\/[A-Za-z0-9]{32})?)(?:\?[^#]*)?$/.test(next || "") && data.user.role === "customer"
          ? next
          : data.user.role === "admin"
            ? "/admin"
            : "/dashboard",
      );
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page max-w-[500px]">
      <div className="card mt-8">
        <p className="text-[#425c4b] font-bold">Scan Me</p>
        <h1 className="section-title mt-3 mb-2">
          {register ? "Buat akun" : "Selamat datang kembali"}
        </h1>
        <p className="muted mb-8">
          {register
            ? "Mulai simpan cerita pada QR milikmu."
            : "Masuk untuk mengelola kenanganmu."}
        </p>
        <form onSubmit={submit} aria-busy={busy}>
          {register && (
            <label className="label">
              Nama
              <input
                className="input"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
          )}
          <label className="label">
            Email
            <input
              className="input"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="label">
            Kata sandi
            <input
              className="input"
              type={visible ? "text" : "password"}
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <button type="button" className="text-sm font-semibold text-[#425c4b] mb-4" onClick={() => setVisible(!visible)} aria-pressed={visible}>{visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}</button>
          {register && (
            <label className="label">
              Konfirmasi kata sandi
              <input
                className="input"
                type={visible ? "text" : "password"}
                required
                minLength={8}
                value={form.password_confirmation}
                onChange={(e) =>
                  setForm({ ...form, password_confirmation: e.target.value })
                }
              />
            </label>
          )}
          {formError && <p role="alert" className="text-red-700 text-sm mb-4">{formError}</p>}
          <button className="btn w-full" disabled={busy}>
            {busy ? "Memproses..." : register ? "Daftar" : "Masuk"}
          </button>
        </form>
        <p className="text-sm mt-6 text-center">
          {register ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
          <Link
            className="text-[#425c4b] font-semibold"
            to={(register ? "/login" : "/register") + location.search}
          >
            {register ? "Masuk" : "Daftar"}
          </Link>
        </p>
      </div>
    </div>
  );
}
