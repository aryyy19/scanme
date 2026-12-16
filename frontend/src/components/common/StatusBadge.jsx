export default function StatusBadge({ published, active = true, claimed }) {
  let label = published ? "Terbit" : "Draf";
  let tone = published ? "success" : "neutral";
  if (!active) { label = "Nonaktif"; tone = "danger"; }
  else if (claimed === false) { label = "Belum diklaim"; tone = "neutral"; }
  return <span className={`status-badge status-badge--${tone}`}>{label}</span>;
}
