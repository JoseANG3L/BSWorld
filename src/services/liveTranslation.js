const LIVE_TEXT = '[data-live-text]';
const ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'alt'];
const SOURCE_ATTRIBUTES = ATTRIBUTES.map(attribute => `data-live-${attribute}`);
const LIVE_ATTRIBUTES = SOURCE_ATTRIBUTES.map(attribute => `[${attribute}]`).join(',');
const EXCLUDED = '[translate="no"], .notranslate, code, pre, textarea, select';
const changedAttributes = new WeakMap();

export function translationAttribute(name, value) {
  return { [name]: value, [`data-live-${name}`]: value };
}

function untranslatedText(element) {
  const node = element.firstChild;
  if (element.childNodes.length !== 1 || node?.nodeType !== Node.TEXT_NODE || element.closest(EXCLUDED)) return null;
  return node.data;
}

function untranslatedAttribute(element, attribute) {
  if (element.closest(EXCLUDED)) return null;
  const original = element.getAttribute(`data-live-${attribute}`);
  const changed = changedAttributes.get(element)?.has(attribute);
  return changed || element.getAttribute(attribute) === original ? original : null;
}

function readSource(element, attribute) {
  return attribute ? untranslatedAttribute(element, attribute) : untranslatedText(element);
}

function shouldTranslate(text) {
  return text && /\p{L}/u.test(text) && !/^(?:https?:\/\/|[^\s@]+@[^\s@]+\.[^\s@]+$)/i.test(text.trim());
}

// TranslateElement can skip a new text node inside an already translated block.
// Give these nodes their own fresh translation target, outside the React tree.
export function observeLiveTranslation(language) {
  const staging = document.createElement('div');
  staging.setAttribute('aria-hidden', 'true');
  Object.assign(staging.style, {
    position: 'fixed', top: '0', left: '0', width: '100%', height: '100vh',
    overflow: 'hidden', opacity: '0', pointerEvents: 'none', userSelect: 'none',
  });
  document.body.appendChild(staging);

  const pending = new Map();
  const seen = new WeakSet();
  const requests = new Map();
  const cache = new Map();
  const appliedText = new WeakMap();
  const appliedAttributes = new WeakMap();
  let timer;
  let stopped = false;

  const apply = ({ element, attribute }, original, translated) => {
    if (!element.isConnected || readSource(element, attribute) !== original) return;
    if (attribute) {
      if (element.getAttribute(attribute) === translated) return;
      let attributes = appliedAttributes.get(element);
      if (!attributes) appliedAttributes.set(element, attributes = new Map());
      attributes.set(attribute, translated);
      element.setAttribute(attribute, translated);
      return;
    }
    if (original === translated) return;
    appliedText.set(element, original);
    element.setAttribute('translate', 'no');
    element.lang = language;
    element.firstChild.data = translated;
  };

  function finish(original, request, translated) {
    clearTimeout(request.timeout);
    request.element.remove();
    requests.delete(original);
    if (translated === undefined) return;
    if (cache.size >= 1000) cache.delete(cache.keys().next().value);
    cache.set(original, translated);
    request.targets.forEach(target => apply(target, original, translated));
  }

  const stageObserver = new MutationObserver(() => {
    for (const [original, request] of requests) {
      const translated = request.element.textContent;
      if (translated.trim() && (translated !== original || request.element.querySelector('font'))) finish(original, request, translated);
    }
  });
  stageObserver.observe(staging, { childList: true, characterData: true, subtree: true });

  function flush() {
    for (const [element, attributes] of pending) {
      if (!element.isConnected) continue;
      for (const attribute of attributes) {
        const original = readSource(element, attribute);
        if (!shouldTranslate(original)) continue;
        const destination = { element, attribute };
        if (cache.has(original)) {
          apply(destination, original, cache.get(original));
          continue;
        }
        let request = requests.get(original);
        if (!request) {
          const target = document.createElement('div');
          Object.assign(target.style, { position: 'absolute', top: '0', left: '0', maxWidth: '100%' });
          target.textContent = original;
          request = { element: target, targets: [] };
          requests.set(original, request);
          staging.appendChild(target);
          request.timeout = setTimeout(() => finish(original, request), 8000);
        }
        request.targets.push(destination);
      }
    }
    pending.clear();
  }

  function collect(element, attribute = null) {
    if (!attribute) {
      if (seen.has(element)) return;
      seen.add(element);
    }
    let attributes = pending.get(element);
    if (!attributes) pending.set(element, attributes = new Set());
    attributes.add(attribute);
  }

  function collectTree(element) {
    if (element.closest(EXCLUDED) || staging.contains(element)) return;
    if (element.matches(LIVE_TEXT)) collect(element);
    element.querySelectorAll(LIVE_TEXT).forEach(child => collect(child));
    const collectAttributes = candidate => ATTRIBUTES.forEach(attribute => {
      if (candidate.hasAttribute(`data-live-${attribute}`)) collect(candidate, attribute);
    });
    if (element.matches(LIVE_ATTRIBUTES)) collectAttributes(element);
    element.querySelectorAll(LIVE_ATTRIBUTES).forEach(collectAttributes);
  }

  function schedule() {
    if (pending.size && !timer) timer = setTimeout(() => { timer = undefined; flush(); }, 650);
  }

  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') {
        const attribute = record.attributeName.slice('data-live-'.length);
        let attributes = changedAttributes.get(record.target);
        if (!attributes) changedAttributes.set(record.target, attributes = new Set());
        attributes.add(attribute);
        collect(record.target, attribute);
        continue;
      }
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) collectTree(node);
      }
    }
    schedule();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributeFilter: SOURCE_ATTRIBUTES });
  collectTree(document.body);
  schedule();

  return () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    stageObserver.disconnect();
    clearTimeout(timer);
    requests.forEach(request => clearTimeout(request.timeout));
    staging.remove();
    document.querySelectorAll(LIVE_TEXT).forEach(element => {
      const original = appliedText.get(element);
      if (original === undefined) return;
      element.removeAttribute('translate');
      element.removeAttribute('lang');
      if (element.firstChild?.nodeType === Node.TEXT_NODE) element.firstChild.data = original;
    });
    document.querySelectorAll(LIVE_ATTRIBUTES).forEach(element => {
      appliedAttributes.get(element)?.forEach((translated, attribute) => {
        if (element.getAttribute(attribute) !== translated) return;
        const original = element.getAttribute(`data-live-${attribute}`);
        if (original === null) element.removeAttribute(attribute);
        else element.setAttribute(attribute, original);
      });
    });
  };
}
