import { useId, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { lockPageScroll } from '../utils/lockPageScroll';

export default function CreatorsModal({ onClose, children }) {
  const titleId = useId();

  useOverlayBack(true, onClose);
  useLayoutEffect(() => lockPageScroll(), []);

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-full min-h-0 w-full max-w-md flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-2 shadow-2xl animate-fade-in-up dark:border-transparent dark:bg-[#1e1e1e] md:p-4"
        style={{ animationDuration: '150ms' }}
        onClick={event => event.stopPropagation()}
        onKeyDown={event => { if (event.key === 'Escape') onClose(); }}
      >
        <header className="mb-3 flex shrink-0 items-center justify-between px-2">
          <h3 id={titleId} className="text-base font-bold text-gray-900 dark:text-white">Creadores</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar creadores"
            className="rounded-lg p-1 text-gray-600 transition-colors hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-700"
          >
            <X size={18} />
          </button>
        </header>

        <div role="region" aria-label="Lista de creadores" tabIndex={0}
          className="min-h-0 flex-auto space-y-2 overflow-y-auto overflow-x-hidden overscroll-contain px-2">
          {children}
        </div>
      </section>
    </div>,
    document.body
  );
}
