import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api, errorText } from "../../utils/api";
import { decodeJoined, rectify } from "../../utils/qr";

export default function Scanner() {
  const video = useRef(null),
    stream = useRef(null),
    navigate = useNavigate();
  const [first, setFirst] = useState(null),
    [photo, setPhoto] = useState(null),
    [points, setPoints] = useState([]);
  const [cameraError, setCameraError] = useState(""),
    [scanError, setScanError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Browser ini tidak mendukung akses kamera. Unggah foto potongan QR.",
      );
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      })
      .then((s) => {
        if (!active) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(() =>
        setCameraError(
          "Kamera tidak tersedia atau izin ditolak. Unggah foto potongan QR sebagai alternatif.",
        ),
      );
    return () => {
      active = false;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  function takePhoto() {
    if (!video.current?.videoWidth) return toast.error("Kamera belum siap.");
    const canvas = document.createElement("canvas");
    canvas.width = video.current.videoWidth;
    canvas.height = video.current.videoHeight;
    canvas.getContext("2d").drawImage(video.current, 0, 0);
    setPhoto(canvas.toDataURL("image/png"));
    setPoints([]);
  }
  function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/"))
      return toast.error("Pilih file gambar.");
    setPhoto(URL.createObjectURL(file));
    setPoints([]);
  }
  function mark(e) {
    if (points.length >= 4) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width,
      y = (e.clientY - box.top) / box.height;
    setPoints([...points, { x, y }]);
  }
  async function process(useFull = false) {
    setBusy(true);
    setScanError("");
    try {
      const img = new Image();
      img.src = photo;
      await img.decode();
      const p = useFull
        ? [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 1, y: 1 },
            { x: 0, y: 1 },
          ]
        : points;
      if (p.length !== 4)
        throw new Error("Tandai keempat sudut bingkai potongan QR.");
      const grid = rectify(
        img,
        p.map((q) => ({ x: q.x * (img.width - 1), y: q.y * (img.height - 1) })),
        57,
        first ? 28 : 29,
      );
      if (!first) {
        setFirst(grid);
        setPhoto(null);
        setPoints([]);
        toast.success("Potongan pertama tersimpan. Pindai potongan kedua.");
      } else {
        const result = decodeJoined(first, grid);
        if (!result)
          throw new Error(
            "Kedua potongan belum dapat digabung. Pastikan urutan A lalu B dan sudutnya tepat.",
          );
        const url = new URL(result);
        const secret = url.pathname.match(/^\/s\/([A-Za-z0-9]{48})$/)?.[1];
        if (!secret)
          throw new Error("QR hasil gabungan bukan Couple QR Scan Me.");
        const { data } = await api.post("/couple/unlock", { secret });
        sessionStorage.setItem("scanme_couple_access", data.access_token);
        toast.success("QR berhasil digabung!");
        navigate("/m/" + data.code);
      }
    } catch (e) {
      setScanError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page max-w-[760px]">
      <div className="mb-7">
        <span className="eyebrow">SCAN COUPLE QR</span>
        <h1 className="section-title mt-2">{busy ? "Memvalidasi QR..." : first ? "Sekarang pindai potongan B" : "Mulai dari potongan A"}</h1>
        <p className="muted mt-2">
          Siapkan kedua potongan QR. Pindai berurutan agar kenangan dapat dibuka.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 mb-5 text-sm">
        {["1 · Bagian A", "2 · Bagian B", "3 · Gabung & validasi"].map(
          (t, i) => (
            <span
              key={t}
              className={
                "rounded-full px-3 py-2 " +
                ((busy ? i === 2 : first ? i === 1 : i === 0)
                  ? "bg-[#425c4b] text-white"
                  : "bg-[#e7ebe5] text-[#425c4b]")
              }
            >
              {t}
            </span>
          ),
        )}
      </div>
      {first && <div className="rounded-xl border border-[#b8d3b9] bg-[#edf4ec] px-4 py-3 mb-5 text-sm text-[#355440]" role="status">Potongan A berhasil disimpan. Lanjutkan dengan potongan B.</div>}
      {scanError && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 mb-5 text-sm text-red-800" role="alert">{scanError} <button className="underline font-semibold ml-2" onClick={() => { setPhoto(null); setPoints([]); setScanError(""); }}>Ambil ulang potongan ini</button></div>}
      <div className="card">
        <h2 className="font-semibold text-xl mb-4">
          {first ? "Pindai bagian B" : "Pindai bagian A"}
        </h2>
        <p className="muted text-sm mb-4">
          Pastikan seluruh bingkai hitam potongan terlihat dan foto tidak buram.
        </p>
        {!photo ? (
          <>
            <div className="relative bg-[#17221b] rounded-xl overflow-hidden aspect-[4/3] flex items-center justify-center">
              <video
                ref={(el) => {
                  video.current = el;
                  if (el && stream.current) el.srcObject = stream.current;
                }}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain"
              />
              <div className="pointer-events-none absolute inset-[15%] border-2 border-dashed border-white/80 rounded-lg" />
            </div>
            {cameraError && (
              <p className="text-sm text-red-700 mt-3">{cameraError}</p>
            )}
            <div className="flex flex-wrap gap-3 mt-5">
              <button className="btn" onClick={takePhoto}>
                Ambil foto
              </button>
              <label className="btn secondary">
                Unggah gambar
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={upload}
                />
              </label>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm muted mb-3">
              Periksa foto, lalu ketuk empat sudut bingkai hitam: kiri atas,
              kanan atas, kanan bawah, kiri bawah. Jika gambar berasal dari file
              QR yang diunduh, Anda dapat memilih “Gunakan seluruh gambar”.
            </p>
            <div
              className="relative inline-block max-w-full cursor-crosshair"
              onClick={mark}
            >
              <img
                src={photo}
                className="max-w-full max-h-[65vh] rounded-lg"
                alt="Potongan QR yang akan diproses"
              />
              {points.map((p, i) => (
                <span
                  key={i}
                  className="absolute w-5 h-5 rounded-full bg-[#425c4b] text-white text-xs flex items-center justify-center -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                >
                  {i + 1}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-5">
              <button
                className="btn"
                disabled={busy || points.length !== 4}
                onClick={() => process(false)}
              >
                {busy ? "Memproses..." : first ? "Gabungkan & buka kenangan" : "Simpan potongan A"}
              </button>
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => process(true)}
              >
                Gunakan seluruh gambar
              </button>
              <button
                className="btn secondary"
                onClick={() => {
                  setPhoto(null);
                  setPoints([]);
                }}
              >
                Ambil ulang
              </button>
            </div>
          </>
        )}
      </div>
      {first && (
        <button
          className="mt-5 text-[#425c4b] font-semibold"
          onClick={() => {
            setFirst(null);
            setPhoto(null);
            setPoints([]);
          }}
        >
          Mulai dari awal
        </button>
      )}
      <Link to="/" className="text-[#425c4b] font-semibold text-sm mt-6 inline-block">← Kembali ke beranda</Link>
      <p className="muted text-sm mt-8">
        Untuk hasil terbaik, beri cahaya merata, jaga gambar tetap tajam, dan
        isi bingkai kamera dengan potongan QR. Potongan yang difoto atau disalin
        dapat digunakan orang lain; Couple QR bukan bukti kepemilikan fisik.
      </p>
    </div>
  );
}
