import { useEffect, useLayoutEffect, useRef } from 'react';

const LOAD_DISTANCE = 32;

export default function InfiniteScrollTrigger({ enabled, onLoadMore, rootRef, cursor }) {
  const markerRef = useRef(null);
  const loadRef = useRef(onLoadMore);

  useLayoutEffect(() => { loadRef.current = onLoadMore; }, [onLoadMore]);

  useEffect(() => {
    if (!enabled || !markerRef.current) return;
    const marker = markerRef.current;
    const root = rootRef?.current ?? null;
    if (rootRef && !root) return;

    let active = true;
    const load = () => {
      if (!active) return;
      active = false;
      loadRef.current();
    };

    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect();
          load();
        }
      }, { root, rootMargin: `0px 0px ${LOAD_DISTANCE}px 0px` });
      observer.observe(marker);
      return () => { active = false; observer.disconnect(); };
    }

    const check = () => {
      const markerRect = marker.getBoundingClientRect();
      const bounds = root?.getBoundingClientRect();
      if (markerRect.bottom >= (bounds?.top ?? 0) && markerRect.top <= (bounds?.bottom ?? window.innerHeight) + LOAD_DISTANCE) load();
    };
    const scrollTarget = root ?? window;
    scrollTarget.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    check();
    return () => {
      active = false;
      scrollTarget.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [enabled, rootRef, cursor]);

  return enabled ? <div ref={markerRef} aria-hidden="true" className="h-px w-full shrink-0" /> : null;
}
