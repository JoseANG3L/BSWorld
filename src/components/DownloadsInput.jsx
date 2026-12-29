import React, { useState, useRef, useId, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { ChevronDown, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { DOWNLOAD_LABELS, DEFAULT_DOWNLOAD_LABEL, CUSTOM_DOWNLOAD_LABEL } from '../config/downloadLabels';
import { downloadOptions } from '../utils/downloadProviders';

function revealOption(menu, option) {
  if (!option) return;
  const { top, bottom } = option.getBoundingClientRect();
  const menuBounds = menu.getBoundingClientRect();
  if (top < menuBounds.top) menu.scrollTop += top - menuBounds.top;
  else if (bottom > menuBounds.bottom) menu.scrollTop += bottom - menuBounds.bottom;
}

const DownloadsInput = ({ 
  downloads,
  onChange,
  presets = DOWNLOAD_LABELS,
  defaultPreset = DEFAULT_DOWNLOAD_LABEL,
  customLabel = CUSTOM_DOWNLOAD_LABEL,
  customPlaceholder = 'Mi URL personalizada',
  inlineOptions = false,
  withBorder = true
}) => {
  const [internalDownloads, setInternalDownloads] = useState([
    { presetLabel: defaultPreset, label: defaultPreset, url: '' }
  ]);

  const [openDropdown, setOpenDropdown] = useState(null);
  const [urlErrors, setUrlErrors] = useState({});
  const menuRef = useRef(null);
  const menuId = useId();

  const activeDownloads = Array.isArray(downloads) ? downloads : internalDownloads;
  const options = downloadOptions(activeDownloads);

  const isValidUrl = (url) => {
    if (!url) return true;
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const updateDownloads = (newDownloads) => {
    setInternalDownloads(newDownloads);
    if (onChange) {
      onChange(newDownloads);
    }
  };

  const handleAddDownload = () => {
    const preset = defaultPreset || presets[0] || DEFAULT_DOWNLOAD_LABEL;
    const newEntry = { id: uuidv4(), presetLabel: preset, label: preset, url: '', count: 0 };
    updateDownloads([...activeDownloads, newEntry]);
  };

  const handleDownloadChange = (index, field, value) => {
    const newDownloads = activeDownloads.map((item, i) => {
      if (i !== index) return item;

      const updatedItem = { ...item };

      if (field === 'presetLabel') {
        updatedItem.presetLabel = value;
        if (value !== customLabel) {
          updatedItem.label = value;
        } else {
          const label = item.label ?? item.nombre ?? '';
          updatedItem.label = item.presetLabel !== customLabel && presets.includes(label) ? '' : label;
        }
      } else if (field === 'label') {
        updatedItem.label = value;
        updatedItem.presetLabel = customLabel;
      } else if (field === 'url') {
        if (value.trim() !== item.url?.trim()) delete updatedItem.variant;
        updatedItem.url = value;
      } else if (field === 'variant') {
        updatedItem.variant = value;
      }

      return updatedItem;
    });

    if (field === 'url') {
      setUrlErrors(prev => ({
        ...prev,
        [index]: !isValidUrl(value)
      }));
    }

    updateDownloads(newDownloads);
  };

  const handleRemoveDownload = (index) => {
    setOpenDropdown(null);
    const filtered = activeDownloads.filter((_, i) => i !== index);
    updateDownloads(filtered);
  };

  const toggleDropdown = (index, anchor) => {
    setOpenDropdown(previous => previous?.index === index ? null : { index, anchor });
  };

  useLayoutEffect(() => {
    if (!openDropdown) return;
    const { anchor } = openDropdown;
    const menu = menuRef.current;
    const viewport = window.visualViewport;
    const scrollContainer = anchor.closest('.overflow-y-auto');
    const positionMenu = () => {
      const rect = anchor.getBoundingClientRect();
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleBottom = visibleTop + (viewport?.height ?? window.innerHeight);
      const visibleLeft = viewport?.offsetLeft ?? 0;
      const visibleRight = visibleLeft + (viewport?.width ?? window.innerWidth);
      const scrollBounds = scrollContainer?.getBoundingClientRect();
      if (!anchor.isConnected || rect.bottom <= Math.max(visibleTop, scrollBounds?.top ?? visibleTop)
        || rect.top >= Math.min(visibleBottom, scrollBounds?.bottom ?? visibleBottom)) {
        setOpenDropdown(null);
        return;
      }

      const gap = 4;
      const maxHeight = 224;
      const desiredHeight = Math.min(maxHeight, menu.scrollHeight + 2);
      const below = visibleBottom - rect.bottom - gap * 2;
      const above = rect.top - visibleTop - gap * 2;
      const opensBelow = below >= desiredHeight || below >= above;
      const width = Math.min(rect.width, visibleRight - visibleLeft - gap * 2);

      menu.style.width = `${width}px`;
      menu.style.maxHeight = `${Math.max(0, Math.min(maxHeight, opensBelow ? below : above))}px`;
      menu.style.left = `${Math.max(visibleLeft + gap, Math.min(rect.left, visibleRight - gap - width))}px`;
      menu.style.top = `${opensBelow ? rect.bottom + gap : rect.top - gap - menu.offsetHeight}px`;
    };

    const closeOutside = event => {
      if (!anchor.contains(event.target) && !menu.contains(event.target)) setOpenDropdown(null);
    };
    const repositionOnScroll = event => {
      if (!menu.contains(event.target)) positionMenu();
    };

    positionMenu();
    const selected = menu.querySelector('[aria-selected="true"]') ?? menu.querySelector('[role="option"]');
    selected?.focus({ preventScroll: true });
    revealOption(menu, selected);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('scroll', repositionOnScroll, true);
    window.addEventListener('resize', positionMenu);
    viewport?.addEventListener('resize', positionMenu);
    viewport?.addEventListener('scroll', positionMenu);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('scroll', repositionOnScroll, true);
      window.removeEventListener('resize', positionMenu);
      viewport?.removeEventListener('resize', positionMenu);
      viewport?.removeEventListener('scroll', positionMenu);
    };
  }, [openDropdown]);

  const closeDropdown = () => {
    openDropdown?.anchor.focus({ preventScroll: true });
    setOpenDropdown(null);
  };

  const handleMenuKey = event => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
      }
      closeDropdown();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const options = Array.from(menuRef.current.querySelectorAll('[role="option"]'));
    const current = options.indexOf(event.target);
    const step = event.key === 'ArrowUp' ? -1 : 1;
    let next = (current + step + options.length) % options.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = options.length - 1;
    options[next].focus({ preventScroll: true });
    revealOption(menuRef.current, options[next]);
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Descargas</label>
        <button
          type="button"
          onClick={handleAddDownload}
          className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
        >
          + Agregar
        </button>
      </div>
      
      <div className={inlineOptions ? 'divide-y divide-gray-300 dark:divide-gray-700' : 'space-y-3 md:space-y-2'}>
        {activeDownloads.map((download, index) => {
          const currentLabel = download.label ?? download.nombre ?? '';
          const currentPreset = download.presetLabel === customLabel || presets.includes(download.presetLabel)
            ? download.presetLabel
            : presets.includes(currentLabel) ? currentLabel : customLabel;
          const isCustom = currentPreset === customLabel;
          const isOpen = openDropdown?.index === index;
          const { needsVariant, suggestion, displayLabel } = options[index];
          const duplicate = needsVariant && options.some((other, i) =>
            i !== index && other.displayLabel === displayLabel);
          
          return (
            <div key={download.id || `download-item-${index}`} className={clsx(
              inlineOptions ? 'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1.5 py-3 first:pt-0 last:pb-0' : 'grid grid-cols-1 items-center gap-1',
              isCustom ? 'md:grid-cols-[10rem_10rem_minmax(0,1fr)_auto]' : 'md:grid-cols-[10rem_minmax(0,1fr)_auto]'
            )}>
              {/* Selector de preset */}
              <div className={clsx('relative w-full md:min-w-40 md:max-w-40', inlineOptions && 'col-span-2 md:col-span-1')}>
                <button
                  type="button"
                  aria-label={`Etiqueta de descarga ${index + 1}: ${currentPreset}`}
                  onClick={event => toggleDropdown(index, event.currentTarget)}
                  aria-haspopup="listbox"
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? menuId : undefined}
                  className={clsx("relative w-full pl-3 pr-8 py-2 text-sm bg-white dark:bg-[#222529] border border-gray-300 rounded-xl outline-none appearance-none cursor-pointer transition-all font-medium text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 text-left", withBorder ? "dark:border-gray-700" : "dark:border-transparent")}
                >
                  <span className="truncate block">
                    {currentPreset}
                  </span>
                  <ChevronDown
                    size={14}
                    className={clsx(
                      'pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 transition-transform duration-200',
                      isOpen && 'rotate-180'
                    )}
                  />
                </button>
                
                {isOpen && createPortal(
                  <div ref={menuRef} id={menuId} role="listbox" aria-label={`Etiqueta de descarga ${index + 1}`}
                    onKeyDown={handleMenuKey}
                    className="fixed z-[100000] max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-gray-300 bg-white p-1 shadow-xl dark:border-0 dark:bg-[#1D1F23]">
                    <div className="flex flex-col gap-0.5">
                      {[...presets, customLabel].map((preset) => {
                        const isSelected = preset === customLabel ? isCustom : (currentPreset === preset && !isCustom);
                        return (
                          <button
                            key={preset}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            tabIndex={-1}
                            onClick={() => {
                              handleDownloadChange(index, 'presetLabel', preset);
                              closeDropdown();
                            }}
                            className={clsx(
                              "w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-primary-500",
                              isSelected
                                ? "text-gray-800 dark:text-white bg-gray-200 dark:bg-gray-700 font-semibold"
                                : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                            )}
                          >
                            {preset}
                          </button>
                        );
                      })}
                    </div>
                  </div>,
                  openDropdown.anchor.closest('dialog') || document.body
                )}
              </div>

              {/* Label editable (solo si es Personalizado) */}
              {isCustom && (
                <input
                  type="text"
                  value={currentLabel}
                  aria-label={`Etiqueta personalizada ${index + 1}`}
                  onChange={(e) => handleDownloadChange(index, 'label', e.target.value)}
                  placeholder={customPlaceholder}
                  className={clsx("min-w-0 w-full px-3 py-2 text-sm bg-white dark:bg-[#222529] transition-all duration-300 border border-gray-300 rounded-xl outline-none dark:text-white shadow-sm", inlineOptions && 'col-span-2 md:col-span-1', withBorder ? "dark:border-gray-700" : "dark:border-transparent")}
                />
              )}

              {/* URL */}
              <input
                type="url"
                value={download.url || ''}
                onChange={(e) => handleDownloadChange(index, 'url', e.target.value)}
                placeholder="URL de descarga"
                aria-label={`URL de descarga ${index + 1}`}
                aria-invalid={Boolean(urlErrors[index])}
                className={clsx(
                  "w-full px-4 py-2 text-sm bg-white dark:bg-[#222529] transition-all duration-300 border rounded-xl outline-none dark:text-white shadow-sm",
                  inlineOptions && 'min-w-0',
                  urlErrors[index] ? "border-red-500 dark:border-red-500" : withBorder ? "border-gray-300 dark:border-gray-700" : "border-gray-300 dark:border-transparent"
                )}
              />

              {/* Botón eliminar */}
              <button
                type="button"
                onClick={() => handleRemoveDownload(index)}
                aria-label={`Eliminar descarga ${index + 1}`}
                className={clsx('flex items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 shadow-sm transition-colors hover:bg-red-100 dark:border-red-900 dark:bg-red-900/20 dark:text-red-700 dark:hover:bg-red-900/40', inlineOptions ? 'h-10 w-10 shrink-0' : 'w-full p-2.5 md:w-auto')}
              >
                <Trash2 size={16} />
              </button>
              {needsVariant && (
                <label className="col-span-full flex flex-wrap items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                  Variante
                  <input
                    type="text"
                    value={download.variant || ''}
                    aria-label={`Variante de descarga ${index + 1}`}
                    placeholder={suggestion ? `Automática · ${suggestion}` : 'Android, Windows, Español…'}
                    onChange={event => handleDownloadChange(index, 'variant', event.target.value)}
                    className={clsx('min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-primary-500 dark:bg-[#222529] dark:text-white', withBorder ? 'dark:border-gray-700' : 'dark:border-transparent')}
                  />
                  {duplicate && (
                    <span className="w-full text-amber-700 dark:text-amber-400">
                      Otra descarga tiene la misma etiqueta. Indica qué distingue a este archivo.
                    </span>
                  )}
                </label>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DownloadsInput;
