// Cada lectura libera sus temporizadores y eventos al reanudarse o cancelarse.
function waitForRetry(delay, signal) {
  const { window, document, navigator } = globalThis;
  return new Promise(resolve => {
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      window?.removeEventListener('online', resume);
      document?.removeEventListener('visibilitychange', resume);
      resolve();
    }
    function resume() {
      if (!document?.hidden && navigator?.onLine !== false) finish();
    }
    const timer = setTimeout(resume, delay);
    signal.addEventListener('abort', finish);
    window?.addEventListener('online', resume);
    document?.addEventListener('visibilitychange', resume);
  });
}

export async function retryServerRead(read, signal, onFailure) {
  let delay = 1000;
  while (!signal.aborted) {
    try {
      return await read();
    } catch {
      if (signal.aborted) return;
      onFailure();
      await waitForRetry(delay, signal);
      delay = Math.min(delay * 2, 60_000);
    }
  }
}
