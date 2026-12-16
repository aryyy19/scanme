import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import jsQR from "jsqr";
export default function RegularScanner() {
  const video = useRef(null),
    navigate = useNavigate(),
    [error, setError] = useState(""),
    [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Browser ini tidak mendukung akses kamera. Gunakan kamera bawaan untuk memindai QR.");
      return;
    }
    let active = true,
      stream,
      timer;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } } })
      .then((s) => {
        if (!active) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        video.current.srcObject = s;
        const canvas = document.createElement("canvas");
        timer = setInterval(() => {
          const v = video.current;
          if (!v?.videoWidth) return;
          canvas.width = v.videoWidth;
          canvas.height = v.videoHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(v, 0, 0);
          const result = jsQR(
            ctx.getImageData(0, 0, canvas.width, canvas.height).data,
            canvas.width,
            canvas.height,
          );
          if (result) {
            try {
              const url = new URL(result.data);
              const code = url.pathname.match(/^\/m\/([A-Za-z0-9]{32})$/)?.[1];
              if (code) {
                clearInterval(timer);
                navigate("/m/" + code);
              }
            } catch {}
          }
        }, 350);
      })
      .catch(() => setError("Kamera tidak tersedia atau izin ditolak."));
    return () => {
      active = false;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [enabled, navigate]);
  return (
    <div className="card">
      <h2 className="text-xl font-semibold">Aktifkan Regular QR</h2>
      <p className="muted text-sm mt-2">
        Arahkan kamera ke QR pada gantungan kunci. Setelah terbaca, konfirmasi
        kepemilikan di halaman QR.
      </p>
      {enabled && (
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          className="w-full max-h-[380px] object-contain bg-[#17221b] rounded-xl mt-4"
        />
      )}
      {error && <p className="text-red-700 mt-3">{error}</p>}
      <button className="btn mt-4" onClick={() => setEnabled(!enabled)}>
        {enabled ? "Tutup kamera" : "Buka kamera"}
      </button>
    </div>
  );
}
