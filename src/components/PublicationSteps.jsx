import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { clsx } from 'clsx';

export default function PublicationSteps({ steps, currentStep, onChange, canNavigate, errors = {}, disabled = false }) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const CurrentIcon = steps[currentStep].icon;

  useEffect(() => {
    if (!open) return;
    const dismiss = event => {
      if (!dropdownRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  const choose = index => {
    setOpen(false);
    onChange(index);
  };
  const locked = index => disabled || (index > currentStep && !canNavigate(index));

  return (
    <nav aria-label="Pasos de publicación">
      <div className="relative mb-2 w-full sm:hidden" ref={dropdownRef}
        onKeyDown={event => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            triggerRef.current?.focus();
          }
        }}>
        <button type="button" ref={triggerRef} disabled={disabled} aria-expanded={open}
          onClick={() => setOpen(value => !value)}
          className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-gray-300 bg-white py-2.5 pl-3 pr-8 text-left text-sm font-medium text-gray-700 outline-none transition-all focus:border-primary-500 focus:ring-1 focus:ring-primary-500 disabled:opacity-50 dark:border-transparent dark:bg-[#1D1F23] dark:text-gray-200">
          <CurrentIcon size={18} className="shrink-0 text-primary-600 dark:text-primary-400" strokeWidth={2.5} aria-hidden="true" />
          <span className="block truncate font-bold">{currentStep + 1}. {steps[currentStep].label}</span>
          <ChevronDown size={16} aria-hidden="true" className={clsx('pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-transform duration-200', open && 'rotate-180')} />
        </button>
        {open && !disabled && (
          <div className="custom-scrollbar absolute left-0 right-0 top-full z-50 mt-1 max-h-[50vh] overflow-y-auto rounded-xl border border-gray-300 bg-white p-1 shadow-lg dark:border-0 dark:bg-[#1D1F23]">
            <div className="flex flex-col gap-0.5">
              {steps.map((step, index) => {
                const Icon = step.icon;
                const active = index === currentStep;
                const isLocked = locked(index);
                return (
                  <button key={step.id} type="button" disabled={isLocked} aria-current={active ? 'step' : undefined}
                    onClick={() => choose(index)} className={clsx(
                      'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                      active ? 'bg-gray-200 font-semibold text-gray-800 dark:bg-gray-700 dark:text-white'
                        : isLocked ? 'cursor-not-allowed text-gray-400 opacity-50 dark:text-gray-600'
                          : errors[step.id] ? 'text-red-500 hover:bg-gray-100 dark:hover:bg-gray-700'
                            : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700'
                    )}>
                    <span className="flex items-center gap-2.5"><Icon size={16} strokeWidth={active ? 2.5 : 2} aria-hidden="true" /><span>{`${index + 1}. ${step.label}`}</span></span>
                    {isLocked && <Lock size={14} className="text-gray-400 dark:text-gray-600" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="scrollbar-hide hidden w-full overflow-x-auto sm:flex">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const active = currentStep === index;
          const isLocked = locked(index);
          return (
            <button key={step.id} type="button" disabled={isLocked} aria-current={active ? 'step' : undefined}
              onClick={() => choose(index)} className={clsx(
                'flex flex-1 flex-col items-center justify-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition-all',
                active ? 'border-primary-500 font-semibold text-primary-600 dark:text-primary-400'
                  : errors[step.id] ? 'border-red-500 text-red-500'
                    : isLocked ? 'cursor-not-allowed border-transparent text-gray-400 opacity-50 dark:text-gray-600'
                      : 'cursor-pointer border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
              )}>
              <Icon size={20} strokeWidth={active ? 2 : 1.5} aria-hidden="true" />{step.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
