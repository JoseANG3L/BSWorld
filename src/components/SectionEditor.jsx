import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Save, Trash2, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { useVisibleViewport } from '../hooks/useVisibleViewport';
import { lockPageScroll } from '../utils/lockPageScroll';
import { InlinePlaceholder } from './Placeholder';
import UnsavedChangesDialog from './UnsavedChangesDialog';

const PANEL_CLASS = 'overflow-hidden rounded-2xl border border-gray-300 bg-transparent dark:border-transparent dark:bg-[#1e1e1e]';
const ROW_DIVIDERS = 'divide-y divide-gray-100 dark:divide-white/10';

export function SummaryPanel({ title, children }) {
  return (
    <section className={PANEL_CLASS} aria-label={title}>
      {title && (
        <h2 className="border-b border-gray-300 px-3 py-2.5 text-sm font-bold text-gray-800 dark:border-transparent dark:bg-white/[0.025] dark:text-gray-100 sm:px-4">
          {title}
        </h2>
      )}
      <div className={ROW_DIVIDERS}>{children}</div>
    </section>
  );
}

export function SummaryRow({ field, label, onEdit, wide = false, children, actionText = 'Cambiar', danger = false }) {

  return (
    <div className={clsx('grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 px-3 py-3 sm:px-4', wide ? 'items-start' : 'items-center')}>
      <div className={clsx('min-w-0', !wide && 'grid items-center gap-x-4 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)]')}>
        <h3 className="text-sm font-semibold leading-5 text-gray-800 dark:text-gray-200">{label}</h3>
        {!wide && <div className="min-w-0 text-sm text-gray-600 [overflow-wrap:anywhere] dark:text-gray-300">{children}</div>}
      </div>
      {onEdit && (
        <button
          type="button"
          onClick={() => onEdit(field)}
          aria-label={actionText + ' ' + label.toLowerCase()}
          aria-haspopup="dialog"
          className={clsx("inline-flex min-h-9 min-w-[5rem] shrink-0 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2", danger ? "border-red-200 text-red-600 hover:bg-red-50 focus-visible:outline-red-500 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-500/10" : "border-gray-300 text-primary-600 hover:border-primary-200 hover:bg-primary-50 focus-visible:outline-primary-500 dark:border-transparent dark:text-primary-400 dark:hover:border-primary-500/30 dark:hover:bg-primary-500/10")}
        >
          {actionText}
        </button>
      )}
      {wide && <div className="col-span-2 min-w-0 text-sm text-gray-600 [overflow-wrap:anywhere] dark:text-gray-300">{children}</div>}
    </div>
  );
}

export function EditSectionDialog({ title, wide, saving, hasChanges, hasUnsavedChanges = hasChanges, error, onClose, onSubmit, children, footerNote, confirmText = 'Guardar cambios', savingText = 'Guardando...', confirmIcon, showConfirm = true, cancelText = 'Cancelar', danger = false, noValidate = true }) {
  const dialogRef = useRef(null);
  const scrollAreaRef = useRef(null);
  const titleId = useId();
  const visibleViewport = useVisibleViewport();
  const viewportHeight = visibleViewport?.height;
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const ConfirmIcon = confirmIcon ?? (danger ? Trash2 : Save);

  const requestClose = () => {
    if (saving) return;
    if (hasUnsavedChanges && !danger) setConfirmDiscard(true);
    else onClose();
  };

  useOverlayBack(true, requestClose);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    const unlock = lockPageScroll();
    dialog.showModal();
    return () => {
      dialog.close();
      unlock();
      trigger?.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const activeField = document.activeElement;
    if (viewportHeight && scrollAreaRef.current?.contains(activeField) && activeField.matches('input, textarea, select')) {
      activeField.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [viewportHeight]);

  const editorDialog = createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={event => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        requestClose();
      }}
      onClick={event => { if (event.target === event.currentTarget) requestClose(); }}
      className="fixed left-0 top-0 m-0 flex h-dvh w-full max-h-none max-w-none items-center justify-center overflow-hidden border-0 bg-transparent p-3 text-gray-900 backdrop:bg-black/60 backdrop:backdrop-blur-sm dark:text-white sm:p-4"
      style={visibleViewport ?? undefined}
    >
      <form
        noValidate={noValidate}
        onSubmit={onSubmit}
        aria-busy={saving}
        className={clsx(
          'edit-content-form flex max-h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-transparent dark:bg-dark-bg',
          wide ? 'max-w-3xl' : 'max-w-lg'
        )}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-transparent">
          <h2 id={titleId} className="text-base font-bold">{title}</h2>
          <button
            type="button"
            disabled={saving}
            onClick={requestClose}
            aria-label="Cerrar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/10"
          >
            <X size={19} />
          </button>
        </header>
        <div ref={scrollAreaRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain scroll-py-4 p-4">
          <fieldset disabled={saving} className="min-w-0 space-y-3">
            {children}
          </fieldset>
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm font-medium text-red-700 dark:bg-red-500/10 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-gray-100 px-4 py-3 dark:border-transparent">
          {footerNote && <div className="min-w-0 basis-full">{footerNote}</div>}
          <button
            type="button"
            disabled={saving}
            onClick={requestClose}
            className="inline-flex min-h-10 min-w-fit flex-1 items-center justify-center whitespace-nowrap rounded-xl border border-gray-200 px-3 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-transparent dark:text-gray-300 dark:hover:bg-white/5 sm:flex-none sm:px-4"
          >
            {cancelText}
          </button>
          {showConfirm && <button
            type="submit"
            disabled={saving || !hasChanges}
            className={clsx("inline-flex min-h-10 min-w-fit flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-4", danger ? "bg-red-600 enabled:hover:bg-red-700" : "whitespace-nowrap bg-primary-600 enabled:hover:bg-primary-700")}
          >
            {saving ? <InlinePlaceholder size={14} /> : <ConfirmIcon size={15} />}
            {saving ? savingText : confirmText}
          </button>}
        </footer>
      </form>
    </dialog>,
    document.body
  );

  return (
    <>
      {editorDialog}
      {confirmDiscard && (
        <UnsavedChangesDialog
          onContinue={() => setConfirmDiscard(false)}
          onDiscard={() => {
            setConfirmDiscard(false);
            onClose();
          }}
        />
      )}
    </>
  );
}
