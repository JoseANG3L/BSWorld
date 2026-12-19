import { useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Save, Trash2, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { useVisibleViewport } from '../hooks/useVisibleViewport';
import { lockPageScroll } from '../utils/lockPageScroll';

export default function UnsavedChangesDialog({ onContinue, onDiscard, onSaveDraft }) {
  const dialogRef = useRef(null);
  const continueRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const visibleViewport = useVisibleViewport();
  const canSaveDraft = Boolean(onSaveDraft);

  useOverlayBack(true, onContinue);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    const unlockScroll = lockPageScroll();
    dialog.showModal();
    continueRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      unlockScroll();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={event => { event.preventDefault(); onContinue(); }}
      onClick={event => { if (event.target === event.currentTarget) onContinue(); }}
      className="fixed left-0 top-0 m-0 flex h-dvh w-full max-h-none max-w-none items-center justify-center overflow-hidden border-0 bg-transparent p-3 text-gray-900 backdrop:bg-black/60 backdrop:backdrop-blur-sm dark:text-white sm:p-4"
      style={visibleViewport ?? undefined}
    >
      <div className="relative max-h-full w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-transparent dark:bg-dark-bg">
        <div className="flex items-start gap-3 p-4 sm:p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400">
            <AlertTriangle size={23} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-bold text-gray-900 dark:text-white">Cambios sin guardar</h2>
            <p id={descriptionId} className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
              {canSaveDraft
                ? 'Puedes guardar tus avances como borrador, seguir editando o descartar los cambios.'
                : 'Si cierras este apartado, perderás los cambios que todavía no has guardado.'}
            </p>
          </div>
          <button type="button" onClick={onContinue} aria-label="Cerrar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/10">
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-2 border-t border-gray-100 p-4 dark:border-transparent sm:p-5">
          {canSaveDraft && (
            <button type="button" onClick={onSaveDraft}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500">
              <Save size={16} aria-hidden="true" /> Guardar como borrador
            </button>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button type="button" ref={continueRef} onClick={onContinue}
              className={clsx(
                'min-h-11 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500',
                canSaveDraft
                  ? 'border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-transparent dark:bg-[#1D1F23] dark:text-gray-200 dark:hover:bg-[#292b30]'
                  : 'bg-primary-600 text-white hover:bg-primary-700'
              )}>
              Seguir editando
            </button>
            <button type="button" onClick={onDiscard}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-950/40">
              <Trash2 size={16} aria-hidden="true" /> {canSaveDraft ? 'Salir sin guardar' : 'Descartar cambios'}
            </button>
          </div>
        </div>
      </div>
    </dialog>,
    document.body
  );
}
