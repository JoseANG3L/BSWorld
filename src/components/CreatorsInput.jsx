import React, { useState, useEffect, useRef } from 'react';
import { clsx } from 'clsx';
import { Plus, X } from 'lucide-react';
import { getUserByUsername, searchUsers } from '../services/api';
import AvatarRenderer from './AvatarRenderer';
import { Placeholder, PlaceholderGroup } from './Placeholder';

const suggestionRowClass = 'flex w-full items-center gap-2 rounded-lg p-2';

const CreatorsInput = ({ 
  creators = [], 
  onChange, 
  error = false,
  placeholder = "Buscar usuario...",
  allowExternal = true,
  showAddButton = false,
  inlineSuggestions = false,
  withBorder = true
}) => {
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isAddingCreator, setIsAddingCreator] = useState(false);
  const searchRef = useRef(null);
  const suggestionsRef = useRef(null);
  const creatorLookupRef = useRef(null);

  useEffect(() => () => {
    creatorLookupRef.current = null;
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (input.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSearching(false);
      return;
    }
    let active = true;
    setIsSearching(true);
    setShowSuggestions(true);
    const timerId = setTimeout(async () => {
      try {
        const results = await searchUsers(input);
        if (active) setSuggestions(results.filter(u => !creators.some(c => c.uid === u.uid)));
      } catch (err) {
        if (active) setSuggestions([]);
        console.error(err);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 500);
    return () => {
      active = false;
      clearTimeout(timerId);
    };
  }, [input, creators]);

  useEffect(() => {
    if (inlineSuggestions && showSuggestions) {
      suggestionsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [inlineSuggestions, showSuggestions, isSearching, suggestions.length]);

  const handleSearch = (e) => setInput(e.target.value);

  const addUserCreator = (user) => {
    onChange([...creators, user]);
    setInput('');
    setShowSuggestions(false);
  };

  const addTextCreator = async () => {
    if (!input.trim() || creatorLookupRef.current) return;
    const name = input.trim();
    const matchesName = creator => creator?.nombre?.toLowerCase() === name.toLowerCase();
    const lookup = {};
    creatorLookupRef.current = lookup;
    setIsAddingCreator(true);

    try {
      const profile = suggestions.find(matchesName) || await getUserByUsername(name);
      if (creatorLookupRef.current !== lookup) return;

      const registeredCreator = matchesName(profile) ? {
        nombre: profile.nombre,
        imagen: profile.imagen,
        uid: profile.uid
      } : null;

      if (!registeredCreator && !allowExternal) return;

      const creator = registeredCreator || { nombre: name, imagen: null, uid: null };
      const existingIndex = creators.findIndex(matchesName);
      if (existingIndex === -1) {
        onChange([...creators, creator]);
      } else if (registeredCreator && !creators[existingIndex].uid) {
        onChange(creators.map((item, index) => index === existingIndex ? registeredCreator : item));
      }
      setInput('');
      setShowSuggestions(false);
    } catch (error) {
      console.error('Error buscando el perfil del creador:', error);
    } finally {
      if (creatorLookupRef.current === lookup) {
        creatorLookupRef.current = null;
        setIsAddingCreator(false);
      }
    }
  };

  const handleCreatorKey = e => {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault();
      addTextCreator();
    }
    if (e.key === 'Backspace' && !input && creators.length > 0) {
      e.preventDefault();
      const lastCreator = creators[creators.length - 1];
      setInput(lastCreator.nombre);
      removeCreator(creators.length - 1);
    }
  };

  const removeCreator = (index) => {
    const newCreators = [...creators];
    newCreators.splice(index, 1);
    onChange(newCreators);
  };

  return (
    <div ref={searchRef} className="relative">
      <div className={clsx(
        "field-group creators-field p-2 rounded-2xl border flex flex-wrap gap-2 shadow-sm items-center bg-white dark:bg-[#222529]",
        error ? "border-red-500 dark:border-red-500" : withBorder ? "border-gray-300 dark:border-gray-700" : "border-gray-300 dark:border-transparent"
      )}>
        {creators.map((creator, idx) => (
          <div key={idx} className="flex max-w-full items-center gap-1.5 bg-gray-100 dark:bg-gray-700 shadow-sm border border-gray-300 dark:border-transparent pl-1.5 pr-2 py-1 rounded-xl group">
            <a
              href={`/u/${creator.nombre}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-w-0 items-center gap-1.5 hover:opacity-80 transition-opacity"
            >
              <div className="w-6 h-6 shrink-0 rounded-full">
                <AvatarRenderer avatar={creator.imagen} name={creator.nombre} />
              </div>
              <span className="truncate text-sm font-bold text-gray-800 dark:text-gray-200">{creator.nombre}</span>
            </a>
            <button 
              type="button" 
              disabled={isAddingCreator}
              aria-label={`Quitar a ${creator.nombre}`}
              onClick={(e) => { e.stopPropagation(); removeCreator(idx); }} 
              className="text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 p-0.5"
            >
              <X size={14} />
            </button>
          </div>
        ))}
        <input 
          type="text" 
          value={input} 
          aria-label={placeholder}
          aria-invalid={Boolean(error)}
          aria-busy={isAddingCreator}
          readOnly={isAddingCreator}
          onChange={handleSearch} 
          onKeyDown={handleCreatorKey}
          placeholder={placeholder} 
          className={clsx('flex-1 bg-transparent outline-none text-sm dark:text-white px-2 py-1', showAddButton && 'min-w-0 basis-28')}
        />
        {showAddButton && input.trim() && (
          <button type="button" onClick={addTextCreator} disabled={isAddingCreator} aria-label={`Añadir a ${input.trim()}`}
            className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-lg px-1 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-500/10">
            <Plus size={15} aria-hidden="true" /> Añadir
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-center md:text-left text-xs text-red-500 font-semibold mt-2">El nombre del creador es obligatorio.</p>}

      {showSuggestions && input.length > 1 && (!showAddButton || isSearching || isAddingCreator || suggestions.length > 0) && (
        <div ref={suggestionsRef} className={clsx('mt-2 max-h-48 overflow-y-auto overflow-x-hidden rounded-xl border border-gray-300 bg-white p-1 dark:border-0 dark:bg-[#1D1F23]', !inlineSuggestions && 'absolute left-0 right-0 top-full z-50 shadow-lg')}>
          {isSearching || isAddingCreator ? (
            <PlaceholderGroup label="Buscando creadores" className={suggestionRowClass}>
              <Placeholder className="h-6 w-6 shrink-0 rounded-full" />
              <Placeholder className="h-3.5 w-28 max-w-[60%] rounded" />
            </PlaceholderGroup>
          ) : suggestions.length > 0 ? (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {suggestions.map((u) => (
                <li key={u.uid}>
                  <button 
                    type="button" 
                    onClick={() => addUserCreator(u)} 
                    className={clsx(suggestionRowClass, 'hover:bg-gray-100 dark:hover:bg-gray-700 text-left transition-colors')}
                  >
                    <div className="w-6 h-6 shrink-0 rounded-full">
                      <AvatarRenderer avatar={u.imagen} name={u.nombre} />
                    </div>
                    <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{u.nombre || u.username}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (allowExternal && !showAddButton && (
            <div className="p-3 text-center text-xs text-gray-400">
              Presiona <b>Enter</b> para agregarlo como creador externo.
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CreatorsInput;
