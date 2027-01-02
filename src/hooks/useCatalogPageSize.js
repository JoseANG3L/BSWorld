import { useSyncExternalStore } from 'react';
import { catalogLayouts } from '../config/breakpoints';

const ROWS_PER_PAGE = 2;
const PLACEHOLDER_ROWS = 3;
const MOBILE_PLACEHOLDERS = 5;
const screens = Object.fromEntries(catalogLayouts.map(({ screen, minWidth }) => [screen, minWidth]));

// Los listados comparten los puntos de corte del catálogo, pero no siempre el ancho de las tarjetas.
const columnsByLayout = {
  collection: columns => columns >= 4 ? columns - 1 : columns,
  wide: columns => columns - 1,
  profile: columns => Math.min(5, columns - 1),
  members: columns => Math.min(6, columns),
  achievements: columns => columns >= 6 ? 4 : columns >= 4 ? 3 : 2,
  picker: columns => columns === 4 ? 1 : 2,
  list: () => 1,
};

function gridQueries([base, ...layouts]) {
  const queries = typeof window === 'undefined' ? [] : layouts.map(layout => ({
    ...layout, query: window.matchMedia(`(min-width: ${layout.minWidth})`),
  })).reverse();

  function subscribe(callback) {
    for (const { query } of queries) query.addEventListener('change', callback);
    return () => {
      for (const { query } of queries) query.removeEventListener('change', callback);
    };
  }

  const current = () => queries.find(({ query }) => query.matches) ?? base;
  return { subscribe, current, initial: () => base, tablet: queries.find(({ minWidth }) => minWidth === screens.md)?.query };
}

const catalog = gridQueries(catalogLayouts);
const frames = gridQueries([
  { columns: 2 }, { minWidth: screens.sm, columns: 3 }, { minWidth: screens.md, columns: 4 },
  { minWidth: screens.lg, columns: 5 }, { minWidth: '1150px', columns: 6 }, { minWidth: '1400px', columns: 7 },
  { minWidth: screens['2xl'], columns: 8 }, { minWidth: screens['3xl'], columns: 10 },
]);

export function useGridLayout(name = 'catalog') {
  const grid = name === 'frames' ? frames : catalog;
  const layout = useSyncExternalStore(grid.subscribe, grid.current, grid.initial);
  const mobile = !grid.tablet?.matches;
  const columns = Math.max(1, columnsByLayout[name]?.(layout.columns) ?? layout.columns);
  const placeholderCount = mobile ? MOBILE_PLACEHOLDERS : columns * PLACEHOLDER_ROWS;
  return { mobile, desktop: layout.minWidth >= screens.lg, columns, placeholderCount };
}

export function useGridPlaceholderCount(name) {
  return useGridLayout(name).placeholderCount;
}

export function useCatalogLayout(mobilePageSize, layout = 'catalog') {
  const { columns, mobile, placeholderCount } = useGridLayout(layout);
  const pageSize = mobilePageSize != null && mobile ? mobilePageSize : columns * ROWS_PER_PAGE;
  return { pageSize, placeholderCount };
}

export function useCatalogPageSize(mobilePageSize) {
  return useCatalogLayout(mobilePageSize).pageSize;
}
