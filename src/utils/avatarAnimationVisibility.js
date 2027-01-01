const avatars = new Map();
const REST_MS = 1300;
const PLAY_MS = 5000;
export const FRAME_FADE_MS = 750;
let observer;

const phases = {
  idle: { duration: REST_MS, next: 'playing' },
  playing: { duration: PLAY_MS - FRAME_FADE_MS, next: 'fading' },
  fading: { duration: FRAME_FADE_MS, next: 'idle' },
};

// The portrait and both particle layers share the profile's timer.
function setPhase(element, entry, phase) {
  clearTimeout(entry.timer);
  entry.phase = phase;
  if (phase === 'playing' || phase === 'fading') element.dataset.framePhase = phase;
  else delete element.dataset.framePhase;

  for (const listener of entry.listeners) listener(phase);
  if (phase === 'off' || !entry.listeners.size) return;
  const { duration, next } = phases[phase];
  entry.timer = setTimeout(() => setPhase(element, entry, next), duration);
}

function updateVisibility(element, entry) {
  const visible = entry.intersecting && !document.hidden;
  if (visible === (entry.phase !== 'off')) return;
  setPhase(element, entry, visible ? 'idle' : 'off');
}

function updateAll() {
  for (const [element, entry] of avatars) updateVisibility(element, entry);
}

function startObserving() {
  document.addEventListener('visibilitychange', updateAll);
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        const entry = avatars.get(target);
        if (!entry) continue;
        entry.intersecting = isIntersecting;
        updateVisibility(target, entry);
      }
    });
  }
}

export function watchAvatarAnimation(element, listener) {
  if (element.dataset.frameAnimated === undefined) return () => {};
  if (!avatars.size) startObserving();
  let entry = avatars.get(element);
  if (!entry) {
    entry = { intersecting: !observer, listeners: new Set(), phase: 'off' };
    avatars.set(element, entry);
    observer?.observe(element);
  }

  entry.listeners.add(listener);
  listener(entry.phase);
  updateVisibility(element, entry);

  return () => {
    entry.listeners.delete(listener);
    if (entry.listeners.size) return;

    clearTimeout(entry.timer);
    delete element.dataset.framePhase;
    observer?.unobserve(element);
    avatars.delete(element);

    if (!avatars.size) {
      observer?.disconnect();
      observer = undefined;
      document.removeEventListener('visibilitychange', updateAll);
    }
  };
}
