import { useLayoutEffect, useState } from 'react';
import { catalogLayouts } from '../config/breakpoints';

const desktopMinWidth = catalogLayouts.find(({ screen }) => screen === 'lg').minWidth;
const scrollThreshold = 12;
const nearTop = 24;

function readScrollPosition() {
  const viewport = document.scrollingElement ?? document.documentElement;
  return Math.max(0, Math.min(window.scrollY, viewport.scrollHeight - viewport.clientHeight));
}

export function useHideOnScroll(routeKey, pinned) {
  const [hiddenRoute, setHiddenRoute] = useState(null);

  useLayoutEffect(() => {
    const desktop = window.matchMedia(`(min-width: ${desktopMinWidth})`);
    let previousY = readScrollPosition();
    let distance = 0;

    const reset = () => {
      previousY = readScrollPosition();
      distance = 0;
      setHiddenRoute(null);
    };
    const handleScroll = () => {
      if (desktop.matches) return;
      const y = readScrollPosition();
      const delta = y - previousY;
      previousY = y;

      if (delta === 0) return;

      if (y <= nearTop) {
        distance = 0;
        setHiddenRoute(null);
        return;
      }
      distance = Math.sign(delta) === Math.sign(distance) ? distance + delta : delta;
      if (Math.abs(distance) < scrollThreshold) return;
      cancelAnimationFrame(frame);
      setHiddenRoute(distance > 0 ? routeKey : null);
      distance = 0;
    };

    const frame = requestAnimationFrame(reset);
    if (!pinned) window.addEventListener('scroll', handleScroll, { passive: true });
    desktop.addEventListener('change', reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', handleScroll);
      desktop.removeEventListener('change', reset);
    };
  }, [pinned, routeKey]);

  return !pinned && hiddenRoute === routeKey;
}
