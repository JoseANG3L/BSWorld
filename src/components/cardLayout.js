import { catalogLayouts } from '../config/breakpoints';

export const cardLayout = {
  root: 'flex h-full flex-col',
  cover: 'relative aspect-video w-full shrink-0 overflow-hidden rounded-xl',
  body: 'flex flex-1 flex-col gap-2 px-0.5 py-1',
  identity: 'flex min-w-0 flex-col gap-1',
  title: 'flex h-7 min-w-0 items-center gap-1',
  author: 'flex h-5 min-w-0 items-center gap-1.5 md:h-6',
  metrics: 'flex h-4 w-full items-center',
  downloads: 'relative h-[42px] shrink-0 lg:h-9'
};

export const catalogCardGrid = ['grid gap-3 md:gap-4', ...catalogLayouts.map(({ gridClass }) => gridClass)].join(' ');
export const profileCardGrid = 'grid grid-cols-1 gap-2 pb-4 md:grid-cols-2 md:gap-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5';

export const catalogCardSizes = [...catalogLayouts].reverse().map(({ minWidth, columns }) =>
  `${minWidth ? `(min-width: ${minWidth}) ` : ''}${100 / columns}vw`
).join(', ');

export const profileCardSizes = '(min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 1024px) 33.33vw, (min-width: 768px) 50vw, 100vw';

