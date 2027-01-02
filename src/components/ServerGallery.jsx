import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from 'lucide-react';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { lockPageScroll } from '../utils/lockPageScroll';
import PlaceholderImage from './PlaceholderImage';

const control = 'absolute grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

function ImageDialog({ children, onClose }) {
  const ref = useRef(null);
  useOverlayBack(true, onClose);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    const unlock = lockPageScroll();
    dialog.showModal();
    return () => {
      dialog.close();
      unlock();
      trigger?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog ref={ref} aria-label="Imágenes del servidor"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent p-0 backdrop:bg-black/95">
      <button type="button" onClick={onClose} aria-label="Cerrar imagen" className={`${control} right-3 top-3 z-10`}><X size={21} /></button>
      {children}
    </dialog>
  );
}

export default function ServerGallery({ images, name }) {
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState([]);
  const start = useRef(null);
  const available = images.filter(url => !failed.includes(url));
  const total = available.length;
  const current = index % (total || 1);
  const src = available[current];
  const move = delta => setIndex(position => (position + delta + total) % total);
  const handleKeys = event => {
    if (total < 2) return;
    if (event.key === 'ArrowRight') move(1);
    if (event.key === 'ArrowLeft') move(-1);
  };
  const touch = {
    onTouchStart: event => { start.current = event.touches.length === 1 ? event.touches[0] : null; },
    onTouchEnd: event => {
      if (!start.current || total < 2) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.current.clientX;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(end.clientY - start.current.clientY)) move(dx < 0 ? 1 : -1);
      start.current = null;
    }
  };

  if (!total) return (
    <p className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
      <ImageOff size={17} aria-hidden="true" /> Imágenes no disponibles
    </p>
  );
  const image = className => (
    <PlaceholderImage src={src} alt={`${name}, imagen ${current + 1} de ${total}`}
      decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(list => [...list, src])}
      className={className} />
  );
  const controls = total > 1 && (
    <>
      <button type="button" className={`${control} left-2 top-1/2 -translate-y-1/2`} aria-label="Imagen anterior" onClick={() => move(-1)}><ChevronLeft size={21} /></button>
      <button type="button" className={`${control} right-2 top-1/2 -translate-y-1/2`} aria-label="Imagen siguiente" onClick={() => move(1)}><ChevronRight size={21} /></button>
      <span aria-live="polite" className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-medium tabular-nums text-white">{current + 1} / {total}</span>
    </>
  );

  return (
    <section aria-label="Imágenes del servidor" className="relative aspect-video w-full overflow-hidden rounded-2xl bg-gray-100 dark:bg-[#252525]" onKeyDown={handleKeys}>
      <button type="button" aria-label="Ampliar imagen del servidor" aria-haspopup="dialog" onClick={() => setExpanded(true)}
        className="relative block h-full w-full cursor-zoom-in focus-visible:outline-offset-[-3px]" {...touch}>
        {image('h-full w-full object-cover')}
        <span className="absolute right-3 top-3 rounded-full bg-black/55 p-2 text-white"><Expand size={16} /></span>
      </button>
      {controls}
      {expanded && (
        <ImageDialog onClose={() => setExpanded(false)}>
          <div className="contents" {...touch}>{image('max-h-full max-w-full object-contain')}{controls}</div>
        </ImageDialog>
      )}
    </section>
  );
}
