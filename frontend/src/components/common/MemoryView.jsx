import {
  ArrowUpRight,
  FileText,
  Image as ImageIcon,
  Link2,
  Play,
} from "lucide-react";
import PrivateMedia from "./PrivateMedia";
import Dialog from "./Dialog";

function SectionHeading({ icon: Icon, title, count }) {
  return (
    <div className="memory-section-heading">
      <span className="memory-section-icon">
        <Icon size={18} aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      {count > 1 && <span className="memory-count">{count}</span>}
    </div>
  );
}

export default function MemoryView({ page }) {
  const [openPhoto, setOpenPhoto] = useState(null);
  const contents = page.contents || [];
  const items = (type) => contents.filter((content) => content.type === type);
  const photos = items("image");
  const videos = items("video");
  const texts = items("text");
  const links = items("link");
  const documents = items("document");

  return (
    <article className="memory-page">
      {page.cover_image && (
        <div className="memory-cover-frame">
          <PrivateMedia
            path={`/cover/${page.id}?v=${encodeURIComponent(page.updated_at || "")}`}
            type="image"
            title="Foto sampul kenangan"
            variant="cover"
          />
        </div>
      )}

      <header className="memory-intro">
        <p className="memory-eyebrow">SCAN ME · HALAMAN KENANGAN</p>
        {page.title && <h1>{page.title}</h1>}
        {page.description && (
          <p className="memory-description">{page.description}</p>
        )}
      </header>

      {photos.length > 0 && (
        <section className="memory-section">
          <SectionHeading
            icon={ImageIcon}
            title="Galeri foto"
            count={photos.length}
          />
          <div className="memory-gallery">
            {photos.map((photo) => (
              <figure className="memory-photo-card" key={photo.id}>
                <div className="memory-photo-frame">
                  <PrivateMedia
                    path={`/media/${photo.id}`}
                    type="image"
                    title={photo.title}
                    onOpen={() => setOpenPhoto(photo)}
                  />
                </div>
                {photo.title && <figcaption>{photo.title}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {videos.length > 0 && (
        <section className="memory-section">
          <SectionHeading icon={Play} title="Video" count={videos.length} />
          <div className="memory-stack">
            {videos.map((video) => (
              <figure className="memory-video-card" key={video.id}>
                <div className="memory-video-frame">
                  <PrivateMedia
                    path={`/media/${video.id}`}
                    type="video"
                    title={video.title}
                  />
                </div>
                {video.title && <figcaption>{video.title}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {texts.length > 0 && (
        <section className="memory-section">
          <SectionHeading icon={FileText} title="Cerita" count={texts.length} />
          <div className="memory-stack">
            {texts.map((entry) => (
              <div className="memory-text-card" key={entry.id}>
                {entry.title && <h3>{entry.title}</h3>}
                <p>{entry.content}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {links.length > 0 && (
        <section className="memory-section">
          <SectionHeading icon={Link2} title="Tautan" count={links.length} />
          <div className="memory-stack">
            {links.map((link) => (
              <a
                className="memory-external-link"
                href={link.content}
                target="_blank"
                rel="noopener noreferrer"
                key={link.id}
              >
                <span className="min-w-0">
                  <strong>{link.title || "Buka tautan"}</strong>
                  <small>{link.content}</small>
                </span>
                <ArrowUpRight size={20} aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>
      )}

      {documents.length > 0 && (
        <section className="memory-section">
          <SectionHeading
            icon={FileText}
            title="Dokumen"
            count={documents.length}
          />
          <div className="memory-stack">
            {documents.map((document) => (
              <PrivateMedia
                path={`/media/${document.id}`}
                type="document"
                title={document.title}
                key={document.id}
              />
            ))}
          </div>
        </section>
      )}
      <Dialog open={!!openPhoto} title={openPhoto?.title || "Foto kenangan"} onClose={() => setOpenPhoto(null)}>{openPhoto && <PrivateMedia path={`/media/${openPhoto.id}`} type="image" title={openPhoto.title} variant="cover" />}</Dialog>
    </article>
  );
}
import { useState } from "react";
