import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errorText } from "../../utils/api";
import { createQr, splitQr, qrSvg, downloadPng, downloadSvg } from "../../utils/qr";
import StatusBadge from "../../components/common/StatusBadge";
import Dialog from "../../components/common/Dialog";
import PageState from "../../components/common/PageState";

function QrPreview({ qr }) {
  let images;
  try {
    const matrix = createQr(qr.print_url);
    images = qr.type === "couple"
      ? [{ name: "QR utuh (pratinjau)", svg: qrSvg(matrix, false, false), downloadable: false }, ...splitQr(matrix).map((part, i) => ({ name: i ? "Potongan B" : "Potongan A", svg: qrSvg(part, true), downloadable: true }))]
      : [{ name: "QR utuh", svg: qrSvg(matrix), downloadable: true }];
  } catch { return <p role="alert" className="text-red-700">URL publik terlalu panjang. Atur domain publik yang lebih pendek.</p>; }
  return <div>
    <div className="grid sm:grid-cols-2 gap-4">{images.map(({ name, svg, downloadable }) => <div className="border rounded-xl p-4" key={name}>
      <h3 className="font-semibold mb-3">{name}</h3>
      <img className="w-full max-w-[260px] bg-white" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)} alt={name} />
      {downloadable && <div className="flex gap-2 mt-4"><button className="btn secondary" onClick={() => downloadPng(svg, `scan-me-${qr.code}-${name}.png`).catch(() => toast.error("Gagal mengunduh PNG. Coba SVG."))}>Unduh PNG</button><button className="btn secondary" onClick={() => downloadSvg(svg, `scan-me-${qr.code}-${name}.svg`)}>Unduh SVG</button></div>}
    </div>)}</div>
    <p className="text-xs muted mt-4 break-all">Alamat QR: {qr.print_url}</p>
    {(!/^https:\/\//.test(qr.print_url) || /localhost|127\.0\.0\.1/.test(qr.print_url)) && <p className="text-xs text-red-700 mt-2">Untuk produk cetak, gunakan domain HTTPS publik yang permanen.</p>}
  </div>;
}

const nav = [["overview", "Dashboard"], ["generate", "Generate QR Code"], ["codes", "Kelola QR Code"], ["users", "Kelola Pengguna"]];
function Pagination({ page, total, onChange }) { return total > 1 && <div className="flex items-center justify-end gap-3 mt-5"><button className="btn secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Sebelumnya</button><span className="text-sm muted">{page} / {total}</span><button className="btn secondary" disabled={page >= total} onClick={() => onChange(page + 1)}>Berikutnya</button></div>; }

export default function Admin() {
  const [tab, setTab] = useState("overview"), [drawer, setDrawer] = useState(false);
  const [summary, setSummary] = useState(null), [codes, setCodes] = useState([]), [users, setUsers] = useState([]);
  const [codePage, setCodePage] = useState(1), [userPage, setUserPage] = useState(1), [codePages, setCodePages] = useState(1), [userPages, setUserPages] = useState(1);
  const [search, setSearch] = useState(""), [query, setQuery] = useState(""), [filterType, setFilterType] = useState(""), [ownership, setOwnership] = useState("");
  const [type, setType] = useState("regular"), [selected, setSelected] = useState(null), [editingUser, setEditingUser] = useState(null), [userName, setUserName] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const [s, c, u] = await Promise.all([
        api.get("/admin/summary"),
        api.get("/admin/codes", { params: { page: codePage, search: query, type: filterType, ownership } }),
        api.get("/admin/users", { params: { page: userPage, search: query } }),
      ]);
      setSummary(s.data); setCodes(c.data.data); setUsers(u.data.data); setCodePages(c.data.last_page); setUserPages(u.data.last_page); setError("");
    } catch (e) { setError(errorText(e)); }
  }, [codePage, userPage, query, filterType, ownership]);
  useEffect(() => { load(); }, [load]);
  async function generate() {
    if (busy) return;
    setBusy(true);
    try { const { data } = await api.post("/admin/codes", { type }); setSelected(data); toast.success("QR Code berhasil dibuat"); await load(); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  }
  async function toggle(q, field) {
    try { const { data } = await api.patch("/admin/codes/" + q.code, { [field]: !q[field] }); setSelected(data); toast.success("Pengaturan disimpan"); await load(); }
    catch (e) { toast.error(errorText(e)); }
  }
  async function saveUser(e) {
    e.preventDefault(); if (!userName.trim()) return;
    setBusy(true);
    try { await api.patch("/admin/users/" + editingUser.id, { name: userName.trim() }); setEditingUser(null); toast.success("Nama pelanggan diperbarui"); await load(); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  }
  function go(next) { setTab(next); setDrawer(false); setSelected(null); }
  return <div className="page admin-layout">
    <button className="btn secondary admin-menu-button" onClick={() => setDrawer(!drawer)} aria-expanded={drawer}>☰ Menu admin</button>
    {drawer && <button className="admin-drawer-backdrop" aria-label="Tutup menu admin" onClick={() => setDrawer(false)} />}
    <aside className={`admin-sidebar ${drawer ? "is-open" : ""}`}><p className="eyebrow mb-5">ADMIN SCAN ME</p><nav aria-label="Navigasi admin">{nav.map(([id, label]) => <button key={id} className={`admin-nav-item ${tab === id ? "is-active" : ""}`} onClick={() => go(id)}>{label}</button>)}</nav></aside>
    <main className="min-w-0"><div className="mb-7"><p className="eyebrow">ADMIN SCAN ME</p><h1 className="section-title mt-2">{nav.find(([id]) => id === tab)?.[1]}</h1></div>
    {error && <PageState kind="error" title="Data belum dapat dimuat">{error}</PageState>}
    {tab === "overview" && <><p className="muted mb-6">Ringkasan QR Code dan pelanggan saat ini.</p><div className="admin-stat-grid">{[["Total QR Code", summary?.total], ["Regular QR", summary?.regular], ["Couple QR", summary?.couple], ["Belum diklaim", summary?.unclaimed], ["Sudah diklaim", summary?.claimed], ["Pelanggan", summary?.customers]].map(([label, count]) => <div className="admin-stat" key={label}><span>{label}</span><strong>{count ?? "—"}</strong></div>)}</div><button className="btn mt-7" onClick={() => go("generate")}>Buat QR Code</button></>}
    {tab === "generate" && <div className="max-w-[780px]"><section className="card"><h2 className="text-xl font-semibold">Buat QR Code baru</h2><p className="muted text-sm mt-1 mb-5">Pilih jenis QR, lalu unduh hasil untuk dicetak.</p><div className="grid sm:grid-cols-2 gap-3"><button className={`choice-button ${type === "regular" ? "is-selected" : ""}`} onClick={() => setType("regular")}><strong>Regular QR</strong><span>Satu QR utuh.</span></button><button className={`choice-button ${type === "couple" ? "is-selected" : ""}`} onClick={() => setType("couple")}><strong>Couple QR</strong><span>Dua potongan A dan B.</span></button></div><button className="btn mt-5" disabled={busy} onClick={generate}>{busy ? "Membuat..." : "Generate QR Code"}</button></section>{selected && <section className="card mt-5"><h2 className="text-xl font-semibold mb-4">Pratinjau dan unduh</h2><QrPreview qr={selected} /></section>}</div>}
    {tab === "codes" && <section><form className="admin-filters" onSubmit={e => { e.preventDefault(); setCodePage(1); setQuery(search); }}><input className="input" aria-label="Cari kode atau pemilik" placeholder="Cari kode atau pemilik" value={search} onChange={e => setSearch(e.target.value)} /><select className="input" aria-label="Filter jenis QR" value={filterType} onChange={e => { setCodePage(1); setFilterType(e.target.value); }}><option value="">Semua jenis</option><option value="regular">Regular</option><option value="couple">Couple</option></select><select className="input" aria-label="Filter kepemilikan" value={ownership} onChange={e => { setCodePage(1); setOwnership(e.target.value); }}><option value="">Semua status</option><option value="claimed">Sudah diklaim</option><option value="unclaimed">Belum diklaim</option></select><button className="btn">Cari</button></form>{codes.length ? <div className="space-y-3">{codes.map(q => <article className="card admin-code-row" key={q.id}><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong>{q.page?.title || (q.type === "couple" ? "Couple QR" : "Regular QR")}</strong><StatusBadge published={q.page?.is_published} active={q.is_active} /></div><p className="text-sm muted mt-2">{q.type === "couple" ? "Couple" : "Regular"} · {q.owner ? q.owner.name : "Belum diklaim"}</p><p className="text-xs muted break-all mt-1">{q.code}</p></div><button className="btn secondary" onClick={() => setSelected(q)}>Detail & unduh</button></article>)}</div> : <PageState title="Tidak ada QR Code">Coba ubah pencarian atau filter.</PageState>}<Pagination page={codePage} total={codePages} onChange={setCodePage} /></section>}
    {tab === "users" && <section><form className="admin-filters" onSubmit={e => { e.preventDefault(); setUserPage(1); setQuery(search); }}><input className="input" aria-label="Cari pelanggan" placeholder="Cari nama atau email" value={search} onChange={e => setSearch(e.target.value)} /><button className="btn">Cari</button></form>{users.length ? <div className="space-y-3">{users.map(u => <article className="card admin-code-row" key={u.id}><div className="min-w-0"><strong>{u.name}</strong><p className="text-sm muted break-all">{u.email}</p><p className="text-sm muted mt-1">{u.qr_codes_count} QR Code</p></div><button className="btn secondary" onClick={() => { setEditingUser(u); setUserName(u.name); }}>Ubah nama</button></article>)}</div> : <PageState title="Tidak ada pelanggan">Coba ubah pencarian.</PageState>}<Pagination page={userPage} total={userPages} onChange={setUserPage} /></section>}
    </main>
    <Dialog open={!!selected && tab === "codes"} title="Detail QR Code" onClose={() => setSelected(null)}>{selected && <><div className="flex flex-wrap gap-2 mb-5"><Link className="btn" to={`/admin/${selected.code}`}>Kelola konten</Link></div><div className="flex flex-wrap gap-4 text-sm mb-5"><label className="flex items-center gap-2"><input type="checkbox" checked={!!selected.is_active} onChange={() => toggle(selected, "is_active")} /> QR aktif</label><label className="flex items-center gap-2"><input type="checkbox" checked={!!selected.claim_enabled} onChange={() => toggle(selected, "claim_enabled")} /> Aktivasi diizinkan</label></div><QrPreview qr={selected} /></>}</Dialog>
    <Dialog open={!!editingUser} title="Ubah nama pelanggan" onClose={() => setEditingUser(null)}><form onSubmit={saveUser}><label className="label">Nama<input className="input" required value={userName} onChange={e => setUserName(e.target.value)} /></label><button className="btn" disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</button></form></Dialog>
  </div>;
}
