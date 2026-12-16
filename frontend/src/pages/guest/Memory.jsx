import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errorText } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import MemoryView from "../../components/common/MemoryView";
export default function Memory() {
  const { code } = useParams(),
    { user } = useAuth(),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api
      .get("/public/" + code)
      .then((r) => setData(r.data))
      .catch((e) => setError(e.response?.status === 403 ? "Akses Couple QR sudah berakhir. Pindai kembali kedua potongannya." : e.response?.status === 404 ? "QR Code tidak ditemukan atau sedang dinonaktifkan." : errorText(e)));
  }, [code]);
  async function claim() {
    if (!user) return;
    setBusy(true);
    try {
      await api.post("/claim/" + code);
      toast.success("QR berhasil diaktifkan");
      window.location.href = "/dashboard/" + code;
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const claimAction =
    data?.claim_enabled &&
    user?.role !== "admin" &&
    (user?.role === "customer" ? (
      <button className="btn mt-6" disabled={busy} onClick={claim}>
        Aktifkan sebagai milik saya
      </button>
    ) : (
      <Link
        className="btn mt-6"
        to={"/login?next=" + encodeURIComponent("/m/" + code)}
      >
        Masuk untuk aktivasi
      </Link>
    ));
  return (
    <div className="page">
      {error ? (
        <div className="card max-w-[650px] mx-auto">
          <h1 className="section-title">Halaman tidak tersedia</h1>
          <p className="muted mt-3">{error}</p>
          <div className="flex flex-wrap gap-3 mt-5"><Link className="btn" to="/scan-couple">Scan Couple QR</Link><Link className="btn secondary" to="/">Beranda</Link></div>
        </div>
      ) : !data ? (
        <p>Memuat halaman kenangan...</p>
      ) : data.status === "published" ? (
        <>
          <MemoryView page={data.page} />
          {data.unclaimed && data.claim_enabled && (
            <div className="card max-w-[820px] mx-auto mt-10">
              <p className="font-semibold">Ini QR milik Anda?</p>
              <p className="muted mt-2">
                Halaman ini sudah berisi konten. Anda dapat mengaktifkan
                kepemilikannya tanpa menghapus isi yang disiapkan admin.
              </p>
              {claimAction}
            </div>
          )}
        </>
      ) : (
        <div className="card max-w-[650px] mx-auto">
          <span className="text-[#425c4b] font-semibold">SCAN ME</span>
          <h1 className="section-title mt-3">
            {data.status === "unclaimed"
              ? "QR ini menunggu pemiliknya."
              : "Cerita sedang disiapkan."}
          </h1>
          <p className="muted mt-4">
            {data.status === "unclaimed"
              ? data.has_draft
                ? "Konten telah disiapkan, tetapi belum dipublikasikan. Setelah aktivasi, Anda dapat meninjau dan mempublikasikannya."
                : "Pemilik dapat mengaktifkannya dan mulai menulis kenangan."
              : "Pemilik belum mempublikasikan halaman ini."}
          </p>
          {data.status === "unclaimed" && claimAction}
        </div>
      )}
    </div>
  );
}
