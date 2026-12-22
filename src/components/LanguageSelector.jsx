import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Check, Languages, Search, X } from 'lucide-react';
import { clsx } from 'clsx';
import { InlinePlaceholder } from './Placeholder';
import { attachTranslationWidget, getTranslationState, requestTranslation, selectTranslationLanguage, subscribeTranslation } from '../services/siteTranslation';

const POPULAR_LANGUAGES = ['es', 'en', 'pt', 'fr', 'de', 'it', 'ru', 'zh-cn', 'ja', 'ar', 'hi'];

function normalizeSearch(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

function getLanguageName(code, locale) {
  try {
    return new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' }).of(code) || '';
  } catch {
    return '';
  }
}

function languageOptions(languages) {
  const withSpanish = languages.some(option => option.code === 'es')
    ? languages : [{ code: 'es', label: 'Español' }, ...languages];
  return withSpanish.map(option => {
    const nativeName = getLanguageName(option.code, option.code);
    const englishName = getLanguageName(option.code, 'en');
    return {
      ...option,
      nativeName: normalizeSearch(nativeName) !== normalizeSearch(option.label) ? nativeName : '',
      search: normalizeSearch(`${option.label} ${nativeName} ${englishName} ${option.code}`),
    };
  });
}

function LanguageOption({ option, selected, onSelect }) {
  return (
    <button type="button" aria-pressed={selected} onClick={() => onSelect(option.code)} className={clsx(
      'flex w-full min-h-10 items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500',
      selected
        ? 'bg-primary-50 font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/5'
    )}>
      <span className="min-w-0 flex-1 break-words">
        <span className="block">{option.label}</span>
        {option.nativeName && <span className="block text-xs font-normal text-gray-500 dark:text-gray-400" lang={option.code} dir="auto">{option.nativeName}</span>}
      </span>
      {selected && <Check size={17} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />}
    </button>
  );
}

export default function LanguageSelector({ onOpenChange }) {
  const { language, status, languages } = useSyncExternalStore(subscribeTranslation, getTranslationState);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const widgetRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const options = useMemo(() => languageOptions(languages), [languages]);
  const search = normalizeSearch(query);
  const matching = options.filter(option => !search || option.search.includes(search));
  const popular = POPULAR_LANGUAGES.map(code => matching.find(option => option.code.toLowerCase() === code)).filter(Boolean);
  const other = matching.filter(option => !POPULAR_LANGUAGES.includes(option.code.toLowerCase()))
    .sort((first, second) => first.label.localeCompare(second.label, 'es', { sensitivity: 'base' }));

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia('(pointer: fine)').matches) searchRef.current?.focus({ preventScroll: true });
    const handlePointerDown = event => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => attachTranslationWidget(widgetRef.current), []);

  const toggle = () => {
    if (!open) setQuery('');
    setOpen(previous => !previous);
    requestTranslation();
  };

  const selectLanguage = code => {
    selectTranslationLanguage(code);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const updateQuery = value => {
    setQuery(value);
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  return (
    <div ref={containerRef} className="shrink-0 notranslate lg:relative" translate="no">
      <button ref={triggerRef} type="button" onClick={toggle} aria-label="Cambiar idioma" title="Cambiar idioma" aria-expanded={open} aria-haspopup="dialog" aria-controls="language-menu"
        className={clsx(
          'flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 lg:rounded-full lg:border lg:border-gray-300 lg:bg-white lg:text-gray-500 lg:shadow-sm dark:lg:border-gray-700 dark:lg:bg-[#252525] lg:hover:bg-primary-50 lg:hover:text-primary-600 dark:lg:hover:bg-primary-900/20 dark:lg:hover:text-primary-400',
          language !== 'es' && '!text-primary-600 dark:!text-primary-400'
        )}>
        <Languages size={22} strokeWidth={2} className="lg:h-[18px] lg:w-[18px]" aria-hidden="true" />
      </button>
      <div id="language-menu" role="dialog" aria-label="Seleccionar idioma" className={clsx(
        'absolute right-2 top-full z-50 mt-2 flex max-h-[min(31rem,calc(100dvh-4.5rem))] w-[min(20rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-2 shadow-xl dark:border-gray-700 dark:bg-[#1e1e1e] lg:right-0',
        !open && 'hidden'
      )}>
        <div className="relative mb-2 shrink-0">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input ref={searchRef} type="search" autoComplete="off" aria-label="Buscar idioma" placeholder="Buscar idioma / Search language" value={query}
            onChange={event => updateQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && status === 'ready' && search && matching.length) {
                event.preventDefault();
                selectLanguage((popular[0] || other[0]).code);
              }
            }}
            className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-9 text-sm text-gray-900 outline-none placeholder:text-gray-500 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 [&::-webkit-search-cancel-button]:hidden dark:border-gray-700 dark:bg-[#252525] dark:text-gray-100 dark:placeholder:text-gray-400" />
          {query && (
            <button type="button" aria-label="Limpiar búsqueda" onClick={() => { updateQuery(''); searchRef.current?.focus(); }} className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700">
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        <div ref={listRef} className="language-menu-list min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {open && status !== 'ready' && matching.filter(option => option.code === 'es').map(option => (
            <LanguageOption key={option.code} option={option} selected={language === 'es'} onSelect={selectLanguage} />
          ))}
          {(status === 'idle' || status === 'loading') && <p className="flex items-center gap-2 px-3 py-3 text-sm text-gray-500 dark:text-gray-400"><InlinePlaceholder size={15} /> Cargando idiomas…</p>}
          {status === 'error' && <button type="button" onClick={requestTranslation} className="w-full rounded-lg px-3 py-3 text-left text-sm font-medium text-primary-600 hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/10">Reintentar / Retry</button>}
          {status === 'ready' && open && (
            <>
              {popular.length > 0 && (
                <div role="group" aria-label="Idiomas populares">
                  <p className="px-3 pb-1 pt-0.5 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Populares</p>
                  {popular.map(option => <LanguageOption key={option.code} option={option} selected={option.code === language} onSelect={selectLanguage} />)}
                </div>
              )}
              {other.length > 0 && (
                <div role="group" aria-label="Todos los idiomas" className={clsx(popular.length > 0 && 'mt-2 border-t border-gray-100 pt-2 dark:border-gray-700')}>
                  <p className="px-3 pb-1 pt-0.5 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Todos los idiomas</p>
                  {other.map(option => <LanguageOption key={option.code} option={option} selected={option.code === language} onSelect={selectLanguage} />)}
                </div>
              )}
              {!matching.length && <p role="status" className="px-3 py-5 text-center text-sm text-gray-500 dark:text-gray-400">No se encontraron idiomas</p>}
            </>
          )}
        </div>
        <div ref={widgetRef} className="shrink-0 px-3 pt-2" />
      </div>
    </div>
  );
}
