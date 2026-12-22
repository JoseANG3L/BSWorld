import React, { useState, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, Info, AlertCircle, Trophy, ChevronRight } from 'lucide-react';
import { clsx } from 'clsx';
import { ToastContext } from '../hooks/useToast';

const ICONS = {
  success: { Icon: CheckCircle, ring: 'text-green-400' },
  info: { Icon: Info, ring: 'text-blue-400' },
  error: { Icon: AlertCircle, ring: 'text-red-400' },
  achievement: { Icon: Trophy, ring: 'text-amber-400' },
};

/**
 * Avisos flotantes que aparecen y se desvanecen solos.
 * Uso: const { showToast } = useToast(); showToast('Sesión iniciada');
 */
export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [toastRoot, setToastRoot] = useState(() => document.body);
  const hasToasts = toasts.length > 0;

  useLayoutEffect(() => {
    if (!hasToasts) return;

    // Native modal dialogs are above the document and make its other elements inert.
    // Keep the notices in the active dialog while it is open, then return them to the page.
    const updateRoot = () => {
      const modal = Array.from(document.querySelectorAll('dialog[open]')).at(-1);
      setToastRoot(modal || document.body);
    };
    updateRoot();
    const observer = new MutationObserver(updateRoot);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
  }, [hasToasts]);

  const dismissToast = useCallback(id => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success', { onClick, actionLabel } = {}) => {
    const id = Date.now() + Math.random();
    const duration = onClick ? 8500 : 5000;
    setToasts(prev => {
      const next = [...prev, { id, message, type, onClick, actionLabel, duration, leaving: false }];
      if (next.length <= 3) return next;
      const oldestPassive = next.findIndex(toast => !toast.onClick);
      return next.filter((_, index) => index !== (oldestPassive >= 0 ? oldestPassive : 0));
    });
    setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    }, duration - 500);
    setTimeout(() => dismissToast(id), duration);
    return id;
  }, [dismissToast]);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {createPortal(<div aria-live="polite" className="fixed bottom-16 lg:bottom-8 left-1/2 -translate-x-1/2 z-[100010] flex flex-col gap-2 items-center pointer-events-none px-4 w-full sm:w-auto">
        {toasts.map((t) => {
          const { Icon, ring } = ICONS[t.type] || ICONS.success;
          const ToastElement = t.onClick ? 'button' : 'div';
          return (
            <ToastElement
              key={t.id}
              {...(t.onClick ? { type: 'button', onClick: () => { dismissToast(t.id); t.onClick(); } } : {})}
              className={clsx(
                'relative flex items-center gap-2.5 pl-3 pr-5 py-3 rounded-2xl shadow-2xl border backdrop-blur-md overflow-hidden',
                'bg-gray-900/90 dark:bg-[#1e1e1e]/95 border-gray-700/50 text-white',
                'transition-all duration-500 max-w-md',
                t.onClick && 'pointer-events-auto cursor-pointer text-left hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400',
                t.leaving ? 'opacity-0 translate-y-3 scale-95' : 'opacity-100 translate-y-0 scale-100 toast-enter'
              )}
            >
              <Icon size={20} className={clsx('shrink-0 toast-icon-pop', ring)} />
              <span className="min-w-0 text-sm font-semibold">{t.message}</span>
              {t.actionLabel && <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-300">{t.actionLabel}<ChevronRight size={14} aria-hidden="true" /></span>}
              {!t.leaving && (
                <span className="absolute bottom-0 left-0 h-0.5 w-full bg-white/10">
                  <span className="block h-full rounded-full bg-gradient-to-r from-primary-500 to-primary-400 toast-progress" style={{ animationDuration: `${t.duration - 500}ms` }} />
                </span>
              )}
            </ToastElement>
          );
        })}
      </div>, toastRoot)}
    </ToastContext.Provider>
  );
};

export default ToastProvider;
