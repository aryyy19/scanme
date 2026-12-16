import { Link } from "react-router-dom";
import { ArrowRight, Heart, ScanLine } from "lucide-react";

export default function Landing() {
  return <div className="page landing-page">
    <section className="landing-hero" aria-labelledby="hero-title">
      <div className="landing-hero-copy">
        <span className="eyebrow">SCAN. CONNECT. REMEMBER.</span>
        <h1 id="hero-title">Kenangan dalam satu genggaman.</h1>
        <p>Simpan, bagikan, dan hidupkan kembali kenangan melalui gantungan kunci QR Code Anda.</p>
        <div className="landing-actions">
          <Link className="btn" to="/scan-couple"><ScanLine size={18} aria-hidden="true" /> Scan Couple QR</Link>
          <Link className="btn secondary" to="/dashboard?activate=1">Aktivasi QR Saya <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="landing-visual" aria-hidden="true">
        <div className="visual-orbit visual-orbit--one" /><div className="visual-orbit visual-orbit--two" />
        <div className="visual-keychain visual-keychain--back"><span className="visual-ring" /><div className="visual-tag"><Heart size={32} strokeWidth={1.5} /><small>Kenangan bersama</small></div></div>
        <div className="visual-keychain visual-keychain--front"><span className="visual-ring" /><div className="visual-tag"><ScanLine size={42} strokeWidth={1.4} /><strong>Scan Me</strong></div></div>
      </div>
    </section>

    <section className="landing-types" aria-label="Jenis QR Code">
      <div><span className="landing-type-icon"><ScanLine size={21} /></span><div><h2>Regular QR</h2><p>Satu QR untuk membuka halaman kenangan Anda.</p></div></div>
      <div><span className="landing-type-icon"><Heart size={21} /></span><div><h2>Couple QR</h2><p>Dua potongan yang disatukan untuk membuka satu kenangan bersama.</p></div></div>
    </section>

    <section id="cara-penggunaan" className="landing-how" aria-labelledby="how-title">
      <div className="section-head"><div><span className="eyebrow">MUDAH DIGUNAKAN</span><h2 id="how-title">Tiga langkah untuk berbagi cerita.</h2></div></div>
      <ol className="landing-steps">
        <li><span>01</span><h3>Scan QR Code</h3><p>Gunakan kamera ponsel untuk Regular QR, atau scanner Scan Me untuk Couple QR.</p></li>
        <li><span>02</span><h3>Tambahkan kenangan</h3><p>Isi halaman dengan foto, cerita, video, dan tautan yang berarti.</p></li>
        <li><span>03</span><h3>Bagikan kenangan</h3><p>Terbitkan halaman. QR yang sudah dicetak tetap dapat digunakan.</p></li>
      </ol>
    </section>
  </div>;
}
