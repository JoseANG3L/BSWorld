import { useSyncExternalStore } from 'react';
import { catalogLayouts } from '../config/breakpoints';

const ROWS_PER_PAGE = 2;
const [baseLayout, ...responsiveLayouts] = catalogLayouts;
const catalogQueries = typeof window === 'undefined' ? [] : responsiveLayouts
  .map(({ minWidth, columns }) => ({
    columns,
    query: window.matchMedia(`(min-width: ${minWidth})`)
  })).reverse();

function subscribe(callback) {
  for (const { query } of catalogQueries) query.addEventListener('change', callback);
  return () => {
    for (const { query } of catalogQueries) query.removeEventListener('change', callback);
  };
}

function getPageSize() {
  const layout = catalogQueries.find(({ query }) => query.matches) ?? baseLayout;
  return layout.columns * ROWS_PER_PAGE;
}

const getDefaultPageSize = () => baseLayout.columns * ROWS_PER_PAGE;

export function useCatalogPageSize() {
  return useSyncExternalStore(subscribe, getPageSize, getDefaultPageSize);
}
