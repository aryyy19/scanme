import { useEffect, useRef, useState } from "react";
import { Download, FileText } from "lucide-react";
import { api } from "../../utils/api";

// Media stays in private Laravel storage; the API checks access before returning it.
export default function PrivateMedia({
  path,
  type,
  title,
  variant = "gallery",
  onOpen,
}) {
  const [state, setState] = useState({ url: "", error: false });
  const [visible, setVisible] = useState(variant === "cover");
  const container = useRef(null);

  useEffect(() => {
    if (visible) return;
    if (!window.IntersectionObserver) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: "250px" });
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    let objectUrl = "";
    api
      .get(path, { responseType: "blob" })
      .then(({ data }) => {
        objectUrl = URL.createObjectURL(data);
        if (active) setState({ url: objectUrl, error: false });
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => {
        if (active) setState({ url: "", error: true });
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, visible]);

  let content;
  if (state.error) content = <p className="media-feedback">Media tidak dapat dimuat.</p>;
  else if (!state.url) content = <div className="media-placeholder" role="status">Memuat media...</div>;

  else if (type === "image") {
    content = onOpen ? <button className="media-open" onClick={onOpen} aria-label={`Perbesar ${title || "foto"}`}>
      <img
        src={state.url}
        alt={title || "Foto kenangan"}
        loading={variant === "cover" ? "eager" : "lazy"}
        decoding="async"
        className="memory-media-image"
      />
    </button> : <img src={state.url} alt={title || "Foto kenangan"} loading={variant === "cover" ? "eager" : "lazy"} decoding="async" className="memory-media-image" />;
  }
  else if (type === "video") {
    content = (
      <video
        src={state.url}
        controls
        playsInline
        preload="metadata"
        className="memory-media-video"
        aria-label={title || "Video kenangan"}
      />
    );
  }
  else content = (
    <a
      className="memory-file-link"
      href={state.url}
      download={title || "dokumen"}
    >
      <FileText size={22} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{title || "Dokumen"}</span>
      <Download size={19} aria-hidden="true" />
    </a>
  );
  return <div ref={container} className="private-media">{content}</div>;
}
