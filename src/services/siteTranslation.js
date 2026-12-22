import { observeLiveTranslation } from './liveTranslation.js';

const WIDGET_ID = 'bsworld-language-translator';
const STORAGE_KEY = 'bsworld-language';
const CALLBACK = 'bsworldTranslationReady';
const listeners = new Set();
let widget;
let translatorRequest;
let stopLiveTranslation;

function savedLanguage() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

let state = { language: savedLanguage() || 'es', status: 'idle', languages: [] };

function browserLanguages() {
  return navigator.languages?.length ? navigator.languages : [navigator.language || 'es'];
}

export function preferredBrowserLanguage(languages, preferences = browserLanguages()) {
  const available = new Map(languages.map(({ code }) => [code.toLowerCase(), code]));
  const aliases = { he: 'iw', iw: 'he', fil: 'tl', tl: 'fil', nb: 'no', nn: 'no', jv: 'jw', jw: 'jv', id: 'in', in: 'id' };
  for (const preference of preferences) {
    const locale = preference.toLowerCase();
    const base = locale.split('-')[0];
    if (base === 'es') return 'es';
    const chinese = base === 'zh' ? (/hant|tw|hk|mo/.test(locale) ? 'zh-tw' : 'zh-cn') : undefined;
    const match = available.get(locale) || available.get(chinese) || available.get(base) || available.get(aliases[base]);
    if (match) return match;
  }
  return 'es';
}

export const getTranslationState = () => state;
export function subscribeTranslation(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function updateState(changes) {
  state = { ...state, ...changes };
  listeners.forEach(listener => listener());
}

function rememberLanguage(language) {
  try { localStorage.setItem(STORAGE_KEY, language); } catch { /* Storage is optional. */ }
}

function refreshObserver() {
  stopLiveTranslation?.();
  stopLiveTranslation = state.language !== 'es' && state.status === 'ready'
    ? observeLiveTranslation(state.language) : undefined;
}

function getWidget() {
  if (widget) return widget;
  widget = document.createElement('div');
  widget.id = WIDGET_ID;
  widget.className = 'language-translator notranslate';
  widget.translate = false;
  widget.hidden = true;
  widget.addEventListener('change', event => {
    if (!event.target.matches('select')) return;
    const language = event.target.value || state.language;
    if (language === state.language) return;
    if (language === 'es') { restoreSpanish(); return; }
    updateState({ language });
    refreshObserver();
  });
  document.body.appendChild(widget);
  return widget;
}

function waitForLanguages() {
  return new Promise((resolve, reject) => {
    const element = getWidget();
    const observer = new MutationObserver(read);
    const timer = setTimeout(() => {
      observer.disconnect();
      reject(new Error('No se pudieron cargar los idiomas.'));
    }, 15_000);

    function read() {
      const select = element.querySelector('select.goog-te-combo');
      const languages = Array.from(select?.options ?? [])
        .filter(option => option.value && !option.disabled)
        .map(option => ({ code: option.value, label: option.text.trim() }));
      if (!languages.length) return;
      clearTimeout(timer);
      observer.disconnect();
      resolve(languages);
    }

    observer.observe(element, { childList: true, subtree: true });
    read();
  });
}

// Keep the native widget and its observer alive even on routes without a header.
export function attachTranslationWidget(host) {
  const element = getWidget();
  host.appendChild(element);
  element.hidden = false;
  return () => {
    if (element.parentElement !== host) return;
    element.hidden = true;
    document.body.appendChild(element);
  };
}

function loadTranslator() {
  if (window.google?.translate?.TranslateElement) return Promise.resolve(window.google.translate.TranslateElement);
  if (translatorRequest) return translatorRequest;

  translatorRequest = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => failed(), 15_000);
    const cleanup = () => {
      clearTimeout(timer);
      delete window[CALLBACK];
      script.onerror = null;
    };
    function failed() {
      cleanup();
      script.remove();
      translatorRequest = undefined;
      reject(new Error('No se pudo cargar el traductor.'));
    }
    window[CALLBACK] = () => {
      const Translator = window.google?.translate?.TranslateElement;
      if (!Translator) return failed();
      cleanup();
      resolve(Translator);
    };
    script.src = `https://translate.google.com/translate_a/element.js?cb=${CALLBACK}`;
    script.async = true;
    script.onerror = failed;
    document.head.appendChild(script);
  });
  return translatorRequest;
}

export function requestTranslation() {
  if (state.status === 'ready' || state.status === 'loading') return;
  getWidget();
  const saved = savedLanguage();
  if (!saved || saved === 'es') clearTranslationCookie();
  updateState({ status: 'loading' });
  loadTranslator().then(async Translator => {
    new Translator({ pageLanguage: 'es', autoDisplay: false, layout: Translator.InlineLayout.HORIZONTAL }, WIDGET_ID);
    document.documentElement.classList.add('bsworld-translator');
    const languages = await waitForLanguages();
    updateState({ status: 'ready', languages });
    const preferred = savedLanguage() || preferredBrowserLanguage(languages);
    const previous = state.language;
    const select = widget.querySelector('select.goog-te-combo');
    if (preferred !== 'es' && languages.some(option => option.code === preferred)) {
      // Selecting the native option also works when the previous cookie is missing.
      select.value = preferred;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (state.language === previous) refreshObserver();
  }).catch(() => updateState({ status: 'error' }));
}

export function selectTranslationLanguage(language) {
  if (language === state.language) {
    rememberLanguage(language);
    return;
  }
  if (language === 'es') {
    restoreSpanish();
    return;
  }
  const select = widget?.querySelector('select.goog-te-combo');
  if (!select || !state.languages.some(option => option.code === language)) return;
  rememberLanguage(language);
  select.value = language;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export function restoreSavedTranslation() {
  const saved = savedLanguage();
  if (saved ? saved !== 'es' : !/^es(?:-|$)/i.test(browserLanguages()[0])) requestTranslation();
}

function clearTranslationCookie() {
  document.cookie = 'googtrans=; Path=/; Max-Age=0';
  const { hostname } = window.location;
  if (hostname.includes('.')) document.cookie = `googtrans=; Path=/; Domain=.${hostname}; Max-Age=0`;
}

export function restoreSpanish() {
  rememberLanguage('es');
  clearTranslationCookie();
  window.location.reload();
}
