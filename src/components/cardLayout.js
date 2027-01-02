import { catalogLayouts } from '../config/breakpoints';

export const cardLayout = {
  root: 'flex h-full flex-col',
  cover: 'relative aspect-video w-full shrink-0 overflow-hidden rounded-xl',
  body: 'flex flex-1 flex-col gap-2 px-0.5 py-1',
  identity: 'flex min-w-0 flex-col gap-1',
  title: 'flex h-7 min-w-0 items-center gap-1',
  optionsTrigger: 'flex cursor-pointer list-none rounded-lg px-1 py-1 -mr-1 text-gray-500 transition-colors hover:text-gray-800 dark:text-gray-400 dark:hover:text-white [&::-webkit-details-marker]:hidden',
  optionsMenu: 'w-52 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl animate-fade-in-up sm:w-56 sm:border-gray-300 sm:py-2 dark:border-0 dark:bg-[#1e1e1e]',
  optionsMenuItem: 'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium transition-colors sm:px-4 sm:py-2',
  optionsMenuNormal: 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700/60',
  optionsMenuDanger: 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30',
  author: 'flex h-5 min-w-0 items-center gap-1.5 md:h-6',
  metrics: 'flex h-4 w-full items-center',
  downloads: 'relative h-[42px] shrink-0 lg:h-9'
};

export const cardOptionsIconSize = 20;

export const catalogCardGrid = ['grid gap-3 md:gap-4', ...catalogLayouts.map(({ gridClass }) => gridClass)].join(' ');
export const collectionModGrid = 'grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 md:gap-4 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6';
export const collectionFilterGrid = 'md:grid md:grid-cols-[1fr_1fr_1.25fr] 2xl:flex';
export const profileCardGrid = 'grid grid-cols-1 gap-2 pb-4 md:grid-cols-2 md:gap-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5';

export const catalogCardSizes = [...catalogLayouts].reverse().map(({ minWidth, columns }) =>
  `${minWidth ? `(min-width: ${minWidth}) ` : ''}${100 / columns}vw`
).join(', ');

export const profileCardSizes = '(min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 1024px) 33.33vw, (min-width: 768px) 50vw, 100vw';

