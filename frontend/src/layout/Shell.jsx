import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, ScanLine, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Shell({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" }));
  }, [location.pathname, location.hash]);

  async function signOut() {
    await logout();
    navigate("/");
  }

  const links = [
    { label: "Beranda", to: "/" },
    { label: "Cara penggunaan", to: "/#cara-penggunaan" },
    { label: "Scan QR", to: "/scan-couple" },
    user ? { label: "Dashboard", to: user.role === "admin" ? "/admin" : "/dashboard" } : { label: "Masuk", to: "/login" },
  ];
  const navigation = links.map(({ label, to }) => <Link key={label} to={to} className={location.pathname + location.hash === to ? "active" : ""} onClick={() => setMenuOpen(false)}>{label}</Link>);

  return <div className="min-h-screen flex flex-col">
    <header className="app-header">
      <div className="app-header-inner">
        <Link className="brand" to="/" aria-label="Scan Me, kembali ke beranda"><span className="brand-symbol"><ScanLine size={18} aria-hidden="true" /></span><span>Scan Me</span></Link>
        <nav className="app-nav hidden md:flex" aria-label="Navigasi utama">{navigation}{user && <button type="button" className="text-[#66746a] hover:text-[#425c4b]" onClick={signOut}>Keluar</button>}</nav>
        <button type="button" className="icon-button md:hidden" aria-expanded={menuOpen} aria-controls="mobile-navigation" aria-label={menuOpen ? "Tutup menu" : "Buka menu"} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {menuOpen && <nav id="mobile-navigation" className="mobile-nav md:hidden" aria-label="Navigasi ponsel">{navigation}{user && <button type="button" onClick={signOut}>Keluar</button>}</nav>}
    </header>
    <main className="flex-1">{children}</main>
    <footer className="site-footer"><div className="site-footer-inner"><span>© Scan Me · Scan. Connect. Remember.</span><nav className="site-footer-links" aria-label="Navigasi footer"><Link to="/">Beranda</Link><Link to="/scan-couple">Scan QR</Link></nav></div></footer>
  </div>;
}
