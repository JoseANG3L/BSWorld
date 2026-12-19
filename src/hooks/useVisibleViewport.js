import { useEffect, useState } from 'react';

export function useVisibleViewport(enabled = true) {
  const [visibleViewport, setVisibleViewport] = useState(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;

    const updateViewport = () => {
      setVisibleViewport({
        height: viewport.height,
        top: viewport.offsetTop,
        width: viewport.width,
        left: viewport.offsetLeft
      });
    };

    updateViewport();
    viewport.addEventListener('resize', updateViewport);
    viewport.addEventListener('scroll', updateViewport);

    return () => {
      viewport.removeEventListener('resize', updateViewport);
      viewport.removeEventListener('scroll', updateViewport);
    };
  }, [enabled]);

  return enabled ? visibleViewport : null;
}
