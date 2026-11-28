import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';

/**
 * Full-screen photo viewer for report photos. Click a photo in the issue drawer to open it.
 * Esc or a click on the dark backdrop closes it, ← / → (or the side buttons) page through the issue's
 * photos, and a click on the photo zooms in 2.5× around that point (click again to zoom out).
 * Rendered into <body> so it sits above the drawer and the Leaflet map.
 */
export function Lightbox({ photos, index, onIndex, onClose, alt = 'İhbar fotoğrafı' }: {
  photos: string[];
  index: number;
  onIndex(i: number): void;
  onClose(): void;
  alt?: string;
}) {
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const many = photos.length > 1;
  const go = (step: number) => {
    setZoom(null);
    onIndex((index + step + photos.length) % photos.length);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (many && e.key === 'ArrowRight') go(1);
      else if (many && e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, many, onClose]);

  const src = photos[index];
  if (!src) return null;

  const control = 'grid h-11 w-11 place-items-center rounded-full bg-white/90 text-ink shadow-md hover:bg-white';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/85 p-6"
      onClick={onClose}
    >
      <div className="pointer-events-none absolute left-5 right-5 top-5 flex items-center justify-between">
        <span className="rounded-full bg-white/90 px-3 py-1.5 text-[13px] font-medium text-ink tabular">
          {many ? `${index + 1} / ${photos.length}` : ' '}
        </span>
        <div className="pointer-events-auto flex gap-2">
          <button
            type="button"
            className={control}
            onClick={(e) => {
              e.stopPropagation();
              setZoom((z) => (z ? null : { x: 50, y: 50 }));
            }}
            aria-label={zoom ? 'Uzaklaştır' : 'Yakınlaştır'}
            title={zoom ? 'Uzaklaştır' : 'Yakınlaştır'}
          >
            {zoom ? <ZoomOut size={19} /> : <ZoomIn size={19} />}
          </button>
          <button type="button" className={control} onClick={onClose} aria-label="Kapat" title="Kapat (Esc)">
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <img
          key={src}
          src={src}
          alt={alt}
          // Fills the screen (object-contain), so a small photo is shown large too.
          className={`block h-[calc(100vh-7rem)] w-[calc(100vw-10rem)] select-none object-contain transition-transform duration-200 ${zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
          style={zoom ? { transform: 'scale(2.5)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          onClick={(e) => {
            if (zoom) return setZoom(null);
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          draggable={false}
        />
      </div>

      {many && (
        <>
          <button
            type="button"
            className={`${control} absolute left-5 top-1/2 -translate-y-1/2`}
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            aria-label="Önceki fotoğraf"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            type="button"
            className={`${control} absolute right-5 top-1/2 -translate-y-1/2`}
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            aria-label="Sonraki fotoğraf"
          >
            <ChevronRight size={22} />
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}
