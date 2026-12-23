const avatars = new Map();
let observer;
let reducedMotion;

function notify(element, entry) {
  const reduced = reducedMotion.matches;
  const active = entry.intersecting && !document.hidden && !reduced;
  element.dataset.frameVisible = String(active);
  for (const listener of entry.listeners) listener(active, reduced);
}

function updateAll() {
  for (const [element, entry] of avatars) notify(element, entry);
}

function startObserving() {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion.addEventListener('change', updateAll);
  document.addEventListener('visibilitychange', updateAll);

  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(entries => {
      for (const observation of entries) {
        const entry = avatars.get(observation.target);
        if (!entry) continue;
        entry.intersecting = observation.isIntersecting;
        notify(observation.target, entry);
      }
    }, { rootMargin: '40px' });
  }
}

// Both animation engines share the same visibility and reduced-motion state.
export function watchAvatarAnimation(element, listener) {
  if (!avatars.size) startObserving();
  let entry = avatars.get(element);

  if (!entry) {
    entry = { intersecting: !observer, listeners: new Set() };
    avatars.set(element, entry);
    observer?.observe(element);
  }

  entry.listeners.add(listener);
  notify(element, entry);

  return () => {
    entry.listeners.delete(listener);
    if (entry.listeners.size) return;

    observer?.unobserve(element);
    avatars.delete(element);
    delete element.dataset.frameVisible;

    if (!avatars.size) {
      observer?.disconnect();
      observer = undefined;
      reducedMotion.removeEventListener('change', updateAll);
      document.removeEventListener('visibilitychange', updateAll);
      reducedMotion = undefined;
    }
  };
}
