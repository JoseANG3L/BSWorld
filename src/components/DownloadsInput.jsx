import React, { useState, useRef, useEffect } from 'react';
import { clsx } from 'clsx';
import { ChevronDown, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { DOWNLOAD_LABELS, DEFAULT_DOWNLOAD_LABEL, CUSTOM_DOWNLOAD_LABEL } from '../config/downloadLabels';

const DownloadsInput = ({ 
  downloads,
  onChange,
  presets = DOWNLOAD_LABELS,
  defaultPreset = DEFAULT_DOWNLOAD_LABEL,
  customLabel = CUSTOM_DOWNLOAD_LABEL,
  customPlaceholder = 'Mi URL personalizada',
  withBorder = true
}) => {
  const [internalDownloads, setInternalDownloads] = useState([
    { presetLabel: defaultPreset, label: defaultPreset, url: '' }
  ]);

  const [openDropdowns, setOpenDropdowns] = useState({});
  const [urlErrors, setUrlErrors] = useState({});
  const versionDropdownRefs = useRef([]);

  const activeDownloads = Array.isArray(downloads) ? downloads : internalDownloads;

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
        updatedItem.url = value;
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
    const filtered = activeDownloads.filter((_, i) => i !== index);
    updateDownloads(filtered);
  };

  const toggleDropdown = (index) => {
    setOpenDropdowns(prev => ({
      ...prev,
      [`version-${index}`]: !prev[`version-${index}`]
    }));
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      versionDropdownRefs.current.forEach((ref, index) => {
        if (ref && !ref.contains(event.target)) {
          setOpenDropdowns(prev => ({ ...prev, [`version-${index}`]: false }));
        }
      });
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
      
      <div className="space-y-3 md:space-y-2">
        {activeDownloads.map((download, index) => {
          const currentLabel = download.label ?? download.nombre ?? '';
          const currentPreset = download.presetLabel === customLabel || presets.includes(download.presetLabel)
            ? download.presetLabel
            : presets.includes(currentLabel) ? currentLabel : customLabel;
          const isCustom = currentPreset === customLabel;
          
          return (
            <div key={`download-item-${index}`} className="flex flex-col md:flex-row items-center gap-1">
              {/* Selector de preset */}
              <div className="relative w-full md:min-w-40 md:max-w-40" ref={(el) => versionDropdownRefs.current[index] = el}>
                <button
                  type="button"
                  onClick={() => toggleDropdown(index)}
                  aria-expanded={Boolean(openDropdowns[`version-${index}`])}
                  className={clsx("w-full pl-3 pr-8 py-2 text-sm bg-white dark:bg-[#1D1F23] border border-gray-300 rounded-xl outline-none appearance-none cursor-pointer transition-all font-medium text-gray-700 dark:text-gray-200 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 text-left", withBorder ? "dark:border-gray-700" : "dark:border-transparent")}
                >
                  <span className="truncate block">
                    {currentPreset}
                  </span>
                </button>
                <ChevronDown 
                  size={14} 
                  className={clsx(
                    "absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform duration-200",
                    openDropdowns[`version-${index}`] && "rotate-180"
                  )} 
                />
                
                {openDropdowns[`version-${index}`] && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-0 rounded-xl shadow-lg z-50 p-1">
                    <div className="flex flex-col gap-0.5">
                      {[...presets, customLabel].map((preset) => {
                        const isSelected = preset === customLabel ? isCustom : (currentPreset === preset && !isCustom);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              handleDownloadChange(index, 'presetLabel', preset);
                              setOpenDropdowns(prev => ({ ...prev, [`version-${index}`]: false }));
                            }}
                            className={clsx(
                              "w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors",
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
                  </div>
                )}
              </div>

              {/* Label editable (solo si es Personalizado) */}
              {isCustom && (
                <input
                  type="text"
                  value={currentLabel}
                  onChange={(e) => handleDownloadChange(index, 'label', e.target.value)}
                  placeholder={customPlaceholder}
                  className={clsx("w-full md:min-w-42 md:max-w-42 px-3 py-2 text-sm bg-white dark:bg-[#1D1F23] transition-all duration-300 border border-gray-300 rounded-xl outline-none dark:text-white shadow-sm", withBorder ? "dark:border-gray-700" : "dark:border-transparent")}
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
                  "w-full px-4 py-2 text-sm bg-white dark:bg-[#1D1F23] transition-all duration-300 border rounded-xl outline-none dark:text-white shadow-sm",
                  urlErrors[index] ? "border-red-500 dark:border-red-500" : withBorder ? "border-gray-300 dark:border-gray-700" : "border-gray-300 dark:border-transparent"
                )}
              />

              {/* Botón eliminar */}
              <button
                type="button"
                onClick={() => handleRemoveDownload(index)}
                aria-label={`Eliminar descarga ${index + 1}`}
                className="w-full md:w-auto flex items-center justify-center p-2.5 text-red-600 bg-red-50 hover:bg-red-100 dark:text-red-700 dark:bg-red-900/20 dark:hover:bg-red-900/40 border border-red-200 dark:border-red-900 rounded-lg shadow-sm transition-colors"
              >
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DownloadsInput;
