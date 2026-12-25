const refreshInterval = 15_000;

// PayPal puede devolver el dinero mucho después de que el comprador vuelva a la tienda.
export function watchPointUpdates(load, { immediate = true } = {}) {
  let request;

  async function refresh() {
    if (request || document.hidden || !navigator.onLine) return;
    request = new AbortController();
    try {
      await load(request.signal);
    } finally {
      request = null;
    }
  }

  function onVisibilityChange() {
    if (!document.hidden) refresh();
  }

  if (immediate) refresh();
  const timer = setInterval(refresh, refreshInterval);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('focus', refresh);
  window.addEventListener('online', refresh);
  return () => {
    clearInterval(timer);
    request?.abort();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('focus', refresh);
    window.removeEventListener('online', refresh);
  };
}
