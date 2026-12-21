import { observeLiveTranslation } from './liveTranslation';

const WIDGET_ID = 'bsworld-language-translator';
const STORAGE_KEY = 'bsworld-language';
const CALLBACK = 'bsworldTranslationReady';
const listeners = new Set();
let widget;
let translatorRequest;
let stopLiveTranslation;

function savedLanguage() {
  try { return localStorage.getItem(STORAGE_KEY) || 'es'; } catch { return 'es'; }
}

let state = { language: savedLanguage(), status: 'idle' };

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
    rememberLanguage(language);
    updateState({ language });
    refreshObserver();
  });
  document.body.appendChild(widget);
  return widget;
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
  updateState({ status: 'loading' });
  loadTranslator().then(Translator => {
    new Translator({ pageLanguage: 'es', autoDisplay: false, layout: Translator.InlineLayout.HORIZONTAL }, WIDGET_ID);
    document.documentElement.classList.add('bsworld-translator');
    updateState({ status: 'ready' });
    refreshObserver();
  }).catch(() => updateState({ status: 'error' }));
}

export function restoreSavedTranslation() {
  if (state.language !== 'es') requestTranslation();
}

export function restoreSpanish() {
  rememberLanguage('es');
  document.cookie = 'googtrans=; Path=/; Max-Age=0';
  const { hostname } = window.location;
  if (hostname.includes('.')) document.cookie = `googtrans=; Path=/; Domain=.${hostname}; Max-Age=0`;
  window.location.reload();
}
