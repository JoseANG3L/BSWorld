import { useSyncExternalStore } from 'react';
import { catalogLayouts } from '../config/breakpoints';

const ROWS_PER_PAGE = 2;
const [baseLayout, ...responsiveLayouts] = catalogLayouts;
const catalogQueries = typeof window === 'undefined' ? [] : responsiveLayouts
  .map(({ screen, minWidth, columns }) => ({
    screen,
    columns,
    query: window.matchMedia(`(min-width: ${minWidth})`)
  })).reverse();
const tabletQuery = catalogQueries.find(({ screen }) => screen === 'md')?.query;

function subscribe(callback) {
  for (const { query } of catalogQueries) query.addEventListener('change', callback);
  return () => {
    for (const { query } of catalogQueries) query.removeEventListener('change', callback);
  };
}

function getPageSize(mobilePageSize) {
  if (mobilePageSize != null && !tabletQuery?.matches) return mobilePageSize;
  const layout = catalogQueries.find(({ query }) => query.matches) ?? baseLayout;
  return layout.columns * ROWS_PER_PAGE;
}

export function useCatalogPageSize(mobilePageSize) {
  return useSyncExternalStore(
    subscribe,
    () => getPageSize(mobilePageSize),
    () => mobilePageSize ?? baseLayout.columns * ROWS_PER_PAGE
  );
}
