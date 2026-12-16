import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errorText } from "../../utils/api";
import MemoryView from "../../components/common/MemoryView";
import PrivateMedia from "../../components/common/PrivateMedia";
import Dialog from "../../components/common/Dialog";
import StatusBadge from "../../components/common/StatusBadge";
export default function Editor({ admin = false }) {
  const { code } = useParams(),
    [params] = useSearchParams(),
    [qr, setQr] = useState(null),
    [error, setError] = useState(""),
    [preview, setPreview] = useState(params.has("preview")),
    [savedForm, setSavedForm] = useState(null),
    [composer, setComposer] = useState(false),
    [editing, setEditing] = useState(null),
    [deleteId, setDeleteId] = useState(null),
    [filePreview, setFilePreview] = useState(""),
    [coverFile, setCoverFile] = useState(null),
    [coverPreview, setCoverPreview] = useState(""),
    [coverBusy, setCoverBusy] = useState(false),
    [form, setForm] = useState({
      title: "",
      description: "",
      is_published: false,
    }),
    [item, setItem] = useState({
      type: "text",
      title: "",
      content: "",
      file: null,
    }),
    [busy, setBusy] = useState(false);
  const base = (admin ? "/admin/codes/" : "/my-codes/") + code;
  const load = useCallback(async () => {
    try {
      const { data } = await api.get(base);
      setQr(data);
      setForm({
        title: data.page?.title || "",
        description: data.page?.description || "",
        is_published: !!data.page?.is_published,
      });
      setSavedForm({ title: data.page?.title || "", description: data.page?.description || "", is_published: !!data.page?.is_published });
    } catch (e) {
      setError(errorText(e));
    }
  }, [base]);
  useEffect(() => {
    load();
  }, [load]);
  const dirty = savedForm && JSON.stringify(form) !== JSON.stringify(savedForm);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!item.file || item.type !== "image") { setFilePreview(""); return; }
    const url = URL.createObjectURL(item.file);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [item.file, item.type]);
  useEffect(() => {
    if (!coverFile) { setCoverPreview(""); return; }
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put(base + "/page", form);
      toast.success("Halaman disimpan");
      await load();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function cover() {
    if (!coverFile || coverBusy) return;
    setCoverBusy(true);
    const fd = new FormData();
    fd.append("file", coverFile);
    try {
      await api.post(base + "/cover", fd);
      toast.success("Sampul diunggah");
      setCoverFile(null);
      await load();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setCoverBusy(false);
    }
  }
  async function add(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      if (!editing) fd.append("type", item.type);
      fd.append("title", item.title);
      fd.append("content", item.content);
      if (item.file) fd.append("file", item.file);
      await api.post(base + "/contents" + (editing ? "/" + editing : ""), fd);
      setItem({ type: "text", title: "", content: "", file: null });
      setEditing(null);
      setComposer(false);
      e.target.reset();
      toast.success(editing ? "Konten diperbarui" : "Konten ditambahkan");
      await load();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove(id) {
    try {
      await api.delete(base + "/contents/" + id);
      setDeleteId(null);
      toast.success("Konten dihapus");
      await load();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  function edit(c) { setEditing(c.id); setItem({ type: c.type, title: c.title || "", content: c.content || "", file: null }); setComposer(true); document.getElementById("content-composer")?.scrollIntoView({ behavior: "smooth" }); }
  if (error) return <div className="page text-red-700">{error}</div>;
  if (!qr) return <div className="page">Memuat halaman...</div>;
  return (
    <div className="page">
      <Link
        to={admin ? "/admin" : "/dashboard"}
        className="text-[#425c4b] font-semibold"
      >
        ← Kembali ke dashboard
      </Link>
      <div className="flex flex-wrap justify-between gap-4 items-center my-7">
        <div>
          <span className="text-[#425c4b] font-semibold">
            {qr.type === "couple" ? "COUPLE QR" : "REGULAR QR"}
          </span>
          <h1 className="section-title mt-1">Kelola halaman</h1>
          <p className="muted mt-2 text-sm">
            Isi cerita, lihat pratinjau, lalu terbitkan saat sudah siap.
          </p>
        </div>
        <button className="btn secondary" onClick={() => setPreview(!preview)}>
          {preview ? "Kembali mengedit" : "Preview halaman"}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-6 text-sm"><StatusBadge published={qr.page?.is_published} active={qr.is_active} />{dirty && <span className="text-[#8a5c26] font-semibold">Ada perubahan yang belum disimpan</span>}</div>
      {preview ? (
        <div>
          <p className="text-sm muted mb-4">
            Pratinjau tampilan pengunjung. Simpan perubahan sebelum meninggalkan
            editor.
          </p>
          <MemoryView
            page={{
              ...(qr.page || {}),
              ...form,
              contents: qr.page?.contents || [],
            }}
          />
        </div>
      ) : (
        <div className="grid lg:grid-cols-[1fr_310px] gap-7">
          <div className="space-y-6">
            <form className="card" onSubmit={save}>
              <h2 className="text-xl font-semibold mb-1">
                Informasi halaman
              </h2>
              <p className="muted text-sm mb-5">
                Tuliskan hal pertama yang ingin dilihat pengunjung.
              </p>
              <label className="label">
                Judul
                <input
                  className="input"
                  placeholder="Contoh: Cerita kita"
                  maxLength={150}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label className="label">
                Deskripsi
                <textarea
                  className="input"
                  placeholder="Ceritakan momen ini secara singkat..."
                  maxLength={3000}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </label>
              <div className="rounded-xl bg-[#f3f6f1] p-4 mb-5">
                <label className="flex items-center gap-3 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) =>
                      setForm({ ...form, is_published: e.target.checked })
                    }
                  />
                  Tampilkan halaman kepada pemindai QR
                </label>
                <p className="muted text-sm mt-2">
                  Centang setelah konten siap, lalu tekan Simpan halaman. Jika
                  tidak dicentang, halaman tetap draf.
                </p>
              </div>
              <button className="btn" disabled={busy}>
                {busy ? "Menyimpan..." : "Simpan perubahan"}
              </button>
            </form>
            <section className="card" id="content-composer"><div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Tambah kenangan</h2><p className="muted text-sm mt-1">Foto, video, dokumen, tautan, atau cerita.</p></div><button className="btn secondary" onClick={() => { setComposer(!composer); setEditing(null); setItem({ type: "text", title: "", content: "", file: null }); }}>{composer ? "Tutup" : "+ Tambah"}</button></div>
            {composer && <form className="mt-5 border-t pt-5" onSubmit={add}>
              <label className="label">
                Jenis konten
                <select
                  className="input"
                  value={item.type}
                  disabled={!!editing}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      type: e.target.value,
                      file: null,
                      content: "",
                    })
                  }
                >
                  <option value="text">Teks</option>
                  <option value="image">Foto</option>
                  <option value="video">Video</option>
                  <option value="document">Dokumen PDF</option>
                  <option value="link">Link</option>
                </select>
              </label>
              <label className="label">
                Judul (opsional)
                <input
                  className="input"
                  placeholder={
                    item.type === "link"
                      ? "Nama tautan"
                      : item.type === "text"
                        ? "Judul cerita"
                        : "Nama foto atau dokumen"
                  }
                  value={item.title}
                  onChange={(e) => setItem({ ...item, title: e.target.value })}
                />
              </label>
              {["image", "video", "document"].includes(item.type) ? (
                <label className="label">
                  File
                  <input
                    className="input"
                    type="file"
                    required={!editing}
                    accept={
                      item.type === "image"
                        ? "image/jpeg,image/png,image/webp"
                        : item.type === "video"
                          ? "video/mp4,video/webm"
                          : "application/pdf"
                    }
                    onChange={(e) =>
                      setItem({ ...item, file: e.target.files?.[0] })
                    }
                  />
                  {filePreview && <img className="mt-3 rounded-xl max-h-48 object-contain" src={filePreview} alt="Pratinjau foto yang dipilih" />}
                  <span className="block muted text-xs mt-2">
                    Foto JPG/PNG/WebP, video MP4/WebM, atau dokumen PDF.
                    Maksimal 10 MB per file.
                  </span>
                </label>
              ) : (
                <label className="label">
                  {item.type === "link" ? "URL" : "Teks"}
                  <textarea
                    className="input"
                    required
                    value={item.content}
                    onChange={(e) =>
                      setItem({ ...item, content: e.target.value })
                    }
                  />
                </label>
              )}
              <button className="btn" disabled={busy}>
                {busy ? "Menyimpan..." : editing ? "Simpan konten" : "Tambah konten"}
              </button>
            </form>}</section>
            <div className="card">
              <h2 className="text-xl font-semibold mb-1">
                Konten tersimpan
              </h2>
              <p className="muted text-sm mb-4">
                Periksa daftar ini sebelum menerbitkan halaman.
              </p>
              {qr.page?.contents?.length ? (
                <div className="space-y-3">
                  {qr.page.contents.map((c) => (
                    <div
                      className="flex items-center justify-between gap-3 border-b pb-3"
                      key={c.id}
                    >
                      <div className="min-w-0">
                        <b className="capitalize">{c.type}</b>
                        <p className="text-sm muted truncate">
                          {c.title || c.content || "File"}
                        </p>
                      </div>
                      <button
                        className="btn danger !min-h-9 !px-3"
                        onClick={() => setDeleteId(c.id)}
                      >
                        Hapus
                      </button>
                      <button className="btn secondary !min-h-9 !px-3" onClick={() => edit(c)}>Ubah</button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">Belum ada konten.</p>
              )}
            </div>
          </div>
          <aside className="space-y-5">
            <div className="card">
              <h2 className="text-xl font-semibold">Foto sampul</h2>
              <p className="muted text-sm mt-2">
                Gambar mendatar akan terlihat paling rapi. Foto utuh tetap
                ditampilkan tanpa dipotong. Maksimal 10 MB.
              </p>
              {qr.page?.cover_image && (
                <div className="memory-cover-frame !min-h-0 mt-4">
                  <PrivateMedia
                    path={
                      "/cover/" +
                      qr.page.id +
                      "?v=" +
                      encodeURIComponent(qr.page.updated_at || "")
                    }
                    type="image"
                    title="Sampul saat ini"
                    variant="cover"
                  />
                </div>
              )}
              {coverPreview && <img className="w-full max-h-52 object-contain rounded-xl mt-4" src={coverPreview} alt="Pratinjau sampul baru" />}
              <label className="btn secondary mt-4">
                Pilih foto sampul
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                />
              </label>
              {coverFile && <button type="button" className="btn mt-3" disabled={coverBusy} onClick={cover}>{coverBusy ? "Mengunggah..." : "Unggah sampul"}</button>}
            </div>
            <div className="card">
              <h2 className="text-xl font-semibold">Link halaman</h2>
              <p className="muted text-sm mt-2">
                Alamat ini tetap sama meskipun isi halaman berubah.
              </p>
              <p className="text-sm break-all mt-2">
                {location.origin + "/m/" + code}
              </p>
              <Link
                className="text-[#425c4b] font-semibold text-sm mt-3 inline-block"
                to={"/m/" + code}
              >
                Buka halaman →
              </Link>
            </div>
          </aside>
        </div>
      )}
      <Dialog open={!!deleteId} title="Hapus konten?" onClose={() => setDeleteId(null)} actions={<><button className="btn secondary" onClick={() => setDeleteId(null)}>Batal</button><button className="btn danger" onClick={() => remove(deleteId)}>Hapus konten</button></>}><p>Konten yang dihapus tidak dapat dikembalikan.</p></Dialog>
    </div>
  );
}
