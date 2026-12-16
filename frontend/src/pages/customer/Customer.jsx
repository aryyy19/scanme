import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ScanLine } from "lucide-react";
import { api, errorText } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import RegularScanner from "../../components/customer/RegularScanner";
import PrivateMedia from "../../components/common/PrivateMedia";
import StatusBadge from "../../components/common/StatusBadge";
import PageState from "../../components/common/PageState";

export default function Customer() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [choice, setChoice] = useState("");
  const activating = params.has("activate");
  const { data: codes = [], error, isLoading } = useQuery({
    queryKey: ["my-codes", user?.id],
    queryFn: async () => (await api.get("/my-codes")).data,
  });
  function closeActivation() { setParams({}); setChoice(""); }
  return <div className="page">
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div><p className="eyebrow">HALAMAN SAYA</p><h1 className="section-title mt-2">Halo, {user?.name}.</h1><p className="muted mt-2">Kenanganmu tersimpan di sini.</p></div>
      <button className="btn" onClick={() => { setParams({ activate: "1" }); setChoice(""); }}><ScanLine size={18} /> Aktivasi QR Baru</button>
    </div>
    {activating && <section className="card mb-8" aria-label="Aktivasi QR">
      <div className="flex justify-between gap-3"><div><h2 className="text-xl font-semibold">Aktivasi QR milikmu</h2><p className="muted text-sm mt-1">Pilih jenis yang tercetak pada gantungan kuncimu.</p></div><button className="text-sm font-semibold text-[#425c4b]" onClick={closeActivation}>Tutup</button></div>
      <div className="grid sm:grid-cols-2 gap-3 mt-5">
        <button className={`choice-button ${choice === "regular" ? "is-selected" : ""}`} onClick={() => setChoice("regular")}><strong>Regular QR</strong><span>Satu QR utuh untuk satu halaman kenangan.</span></button>
        <button className={`choice-button ${choice === "couple" ? "is-selected" : ""}`} onClick={() => setChoice("couple")}><strong>Couple QR</strong><span>Dua potongan yang dipindai berurutan.</span></button>
      </div>
      {choice === "regular" && <div className="mt-5"><RegularScanner /></div>}
      {choice === "couple" && <div className="mt-5"><p className="muted text-sm mb-3">Siapkan kedua potongan, lalu pindai A dan B. Setelah halaman terbuka, konfirmasi kepemilikan.</p><Link to="/scan-couple" className="btn">Mulai scan Couple <ArrowRight size={17} /></Link></div>}
    </section>}
    <h2 className="text-xl font-semibold mb-4">QR Code milik saya</h2>
    {isLoading ? <PageState kind="loading" title="Memuat QR Code..." /> : error ? <PageState kind="error" title="QR Code belum dapat dimuat">{errorText(error)}</PageState> : codes.length === 0 ? <div className="empty-state"><ScanLine size={30} /><h3>Belum ada QR Code</h3><p>Aktifkan QR pada gantungan kuncimu untuk mulai menyimpan kenangan.</p><button className="btn" onClick={() => setParams({ activate: "1" })}>Aktivasi QR Pertama</button></div> : <div className="grid-cards">
      {codes.map(q => <article className="memory-owner-card" key={q.id}>
        <div className="memory-owner-cover">{q.page?.cover_image ? <PrivateMedia path={`/cover/${q.page.id}?v=${encodeURIComponent(q.page.updated_at || "")}`} type="image" title={q.page.title || "Sampul kenangan"} variant="cover" /> : <span>Scan Me</span>}</div>
        <div className="p-5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-[#425c4b]">{q.type === "couple" ? "Couple QR" : "Regular QR"}</span><StatusBadge published={q.page?.is_published} active={q.is_active} /></div>
        <h3 className="text-lg font-semibold mt-3 line-clamp-2">{q.page?.title || "Halaman kenangan baru"}</h3>
        <div className="flex flex-wrap gap-3 mt-5"><Link className="btn" to={`/dashboard/${q.code}`}>Kelola konten</Link><Link className="btn secondary" to={`/dashboard/${q.code}?preview=1`}>Preview</Link></div></div>
      </article>)}
    </div>}
  </div>;
}
