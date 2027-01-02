import { clsx } from 'clsx';
import { Placeholder, PlaceholderGroup } from './Placeholder';
import { cardLayout } from './cardLayout';

const skeletonClass = 'placeholder-glow text-gray-300 dark:text-gray-600';

export const CardSkeleton = () => (
  <div className={clsx(skeletonClass, cardLayout.root)} aria-hidden="true">
    <Placeholder className={cardLayout.cover} />
    <div className={cardLayout.body}>
      <div className={cardLayout.identity}>
        <div className={cardLayout.title}>
          <Placeholder className="h-4 w-3/4 rounded" />
          <Placeholder className="ml-auto h-4 w-3 rounded" />
        </div>
        <div className={cardLayout.author}>
          <Placeholder className="h-full w-5 rounded-full md:w-6" />
          <Placeholder className="h-2.5 w-1/3 rounded" />
        </div>
      </div>
      <div className={clsx(cardLayout.metrics, 'gap-2.5')}>
        {[0, 1, 2].map(index => <Placeholder key={index} className="h-2.5 w-8 rounded" />)}
      </div>
      <Placeholder className={clsx(cardLayout.downloads, 'w-full rounded-lg')} />
    </div>
  </div>
);

const CreatorSkeleton = () => (
  <div className={clsx(skeletonClass, 'flex items-center gap-3 rounded-xl border border-gray-300 bg-transparent p-3 dark:border-gray-800')} aria-hidden="true">
    <Placeholder className="h-12 w-12 shrink-0 rounded-full" />
    <Placeholder className="h-3.5 w-24 rounded" />
  </div>
);

export const CardSkeletonItems = ({ users = false, count }) => {
  const CardShape = users ? CreatorSkeleton : CardSkeleton;
  return Array.from({ length: count }, (_, index) => <CardShape key={index} />);
};

export const CardGridSkeleton = ({ className, users = false, count }) => {
  const label = users ? 'Cargando usuarios' : 'Cargando contenido';
  if (count == null) {
    return (
      <PlaceholderGroup className="flex h-5 items-center" label={label}>
        <Placeholder className="h-3 w-28 rounded" />
      </PlaceholderGroup>
    );
  }
  if (count === 0) return null;

  return (
    <PlaceholderGroup className={className} label={label}>
      <CardSkeletonItems users={users} count={count} />
    </PlaceholderGroup>
  );
};

export const PostSkeleton = ({ reply = false }) => (
  <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-gray-300 bg-transparent p-3 dark:border-transparent dark:bg-dark-surface md:p-4">
    <div className="flex items-center gap-2.5">
      <Placeholder className="h-9 w-9 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Placeholder className="h-3 w-1/3 rounded" />
        <Placeholder className="h-2.5 w-1/4 rounded" />
      </div>
      {!reply && <Placeholder className="h-6 w-16 rounded-full" />}
    </div>
    <div className="flex flex-1 gap-3">
      <div className="flex flex-1 flex-col gap-2.5">
        {!reply && <Placeholder className="h-5 w-2/3 rounded" />}
        <Placeholder className="h-3 w-full rounded" />
        <Placeholder className="h-3 w-5/6 rounded" />
      </div>
      {!reply && <Placeholder className="aspect-square w-1/4 max-w-24 shrink-0 rounded-xl" />}
    </div>
    <div className="flex items-center gap-4 border-t border-gray-100 py-2.5 dark:border-white/10">
      {!reply && <Placeholder className="h-4 w-9 rounded-full" />}
      <Placeholder className="h-4 w-10 rounded-full" />
      <Placeholder className="h-4 w-24 rounded-full" />
    </div>
  </div>
);
