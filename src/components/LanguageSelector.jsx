import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Languages } from 'lucide-react';
import { clsx } from 'clsx';
import { InlinePlaceholder } from './Placeholder';
import { attachTranslationWidget, getTranslationState, requestTranslation, restoreSpanish, subscribeTranslation } from '../services/siteTranslation';

export default function LanguageSelector({ onOpenChange }) {
  const { language, status } = useSyncExternalStore(subscribeTranslation, getTranslationState);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const widgetRef = useRef(null);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = event => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    const host = widgetRef.current;
    const detach = attachTranslationWidget(host);
    const handleChange = event => {
      if (event.target.matches('select')) setOpen(false);
    };
    host.addEventListener('change', handleChange);
    return () => {
      host.removeEventListener('change', handleChange);
      detach();
    };
  }, []);

  const toggle = () => {
    setOpen(previous => !previous);
    requestTranslation();
  };

  return (
    <div ref={containerRef} className="relative shrink-0 notranslate" translate="no">
      <button type="button" onClick={toggle} aria-label="Cambiar idioma" title="Cambiar idioma" aria-expanded={open} aria-haspopup="dialog"
        className={clsx(
          'flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 lg:rounded-full lg:border lg:border-gray-300 lg:bg-white lg:text-gray-500 lg:shadow-sm dark:lg:border-gray-700 dark:lg:bg-[#252525] lg:hover:bg-primary-50 lg:hover:text-primary-600 dark:lg:hover:bg-primary-900/20 dark:lg:hover:text-primary-400',
          language !== 'es' && '!text-primary-600 dark:!text-primary-400'
        )}>
        <Languages size={22} strokeWidth={2} className="lg:h-[18px] lg:w-[18px]" aria-hidden="true" />
      </button>
      <div role="dialog" aria-label="Seleccionar idioma" className={clsx(
        'absolute right-0 top-full z-50 mt-2 w-[min(17rem,calc(100vw-1rem))] rounded-xl border border-gray-200 bg-white p-3 shadow-xl dark:border-gray-700 dark:bg-[#1e1e1e]',
        !open && 'hidden'
      )}>
        <p className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Idioma / Language</p>
        {(status === 'idle' || status === 'loading') && <p className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400"><InlinePlaceholder size={15} /> Cargando idiomas…</p>}
        {status === 'error' && <button type="button" onClick={requestTranslation} className="text-sm font-medium text-primary-600 dark:text-primary-400">Reintentar / Retry</button>}
        <div ref={widgetRef} />
        {language !== 'es' && (
          <button type="button" onClick={restoreSpanish} className="mt-3 w-full rounded-lg bg-gray-100 px-3 py-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-200 dark:bg-[#252525] dark:text-gray-200 dark:hover:bg-gray-700">
            Español (original)
          </button>
        )}
      </div>
    </div>
  );
}
