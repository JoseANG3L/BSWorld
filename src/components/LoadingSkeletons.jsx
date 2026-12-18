import { clsx } from 'clsx';
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { lockPageScroll } from '../utils/lockPageScroll';
import { Placeholder, PlaceholderGroup } from './Placeholder';

const FormFields = () => (
  <div className="grid gap-4 sm:grid-cols-2">
    {[0, 1, 2, 3].map(index => (
      <div key={index} className="flex flex-col gap-2">
        <Placeholder className="h-3 w-24 rounded" />
        <Placeholder className="h-10 w-full rounded-xl" />
      </div>
    ))}
    <Placeholder className="h-24 w-full rounded-xl sm:col-span-2" />
    <Placeholder className="h-10 w-36 rounded-xl" />
  </div>
);

export const ListSkeleton = ({ label, count = 3, thumbnails = false, className }) => (
  <PlaceholderGroup label={label} className={clsx('flex flex-col gap-3', className)}>
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="flex items-start gap-3">
        <Placeholder className={thumbnails ? 'aspect-video h-16 shrink-0 rounded-lg' : 'h-9 w-9 shrink-0 rounded-full'} />
        <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
          <Placeholder className="h-3 w-2/3 max-w-44 rounded" />
          <Placeholder className="h-2.5 w-4/5 rounded" />
          <Placeholder className="h-2 w-1/3 rounded" />
        </div>
      </div>
    ))}
  </PlaceholderGroup>
);

export const ModalSkeleton = ({ topLayer = false, onClose }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!topLayer) return;
    const dialog = ref.current;
    const unlockScroll = lockPageScroll();
    dialog.showModal();
    return () => {
      dialog.close();
      unlockScroll();
    };
  }, [topLayer]);
  useOverlayBack(topLayer, onClose);

  const Container = topLayer ? 'dialog' : 'div';
  return createPortal(
    <Container ref={ref} className={clsx("fixed inset-0 z-[9999] grid place-items-center bg-black/60 p-4", topLayer && "m-0 h-dvh w-full max-h-none max-w-none border-0")}
      onCancel={topLayer ? event => { event.preventDefault(); onClose?.(); } : undefined}>
      <PlaceholderGroup label="Cargando formulario" className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-4 dark:bg-[#1e1e1e] sm:p-6">
        <Placeholder className="h-6 w-40 rounded" />
        <FormFields />
      </PlaceholderGroup>
    </Container>,
    document.body
  );
};

export const PageSkeleton = ({ variant = 'catalog', fullscreen = false, label }) => (
  <PlaceholderGroup
    label={label}
    className={clsx('mx-auto w-full space-y-4 p-2 md:p-4', fullscreen && 'min-h-screen', variant === 'detail' && 'max-w-7xl')}
  >
    {variant === 'detail' ? (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,35%)]">
        <div className="flex flex-col gap-4">
          <Placeholder className="aspect-video w-full rounded-xl" />
          <Placeholder className="h-6 w-3/5 rounded" />
          <Placeholder className="h-3.5 w-1/3 rounded" />
          <Placeholder className="h-3.5 w-full rounded" />
          <Placeholder className="h-3.5 w-4/5 rounded" />
        </div>
        <div className="hidden flex-col gap-4 lg:flex">
          <Placeholder className="h-10 w-full rounded-xl" />
          <Placeholder className="h-12 w-full rounded-xl" />
          <Placeholder className="h-24 w-full rounded-xl" />
        </div>
      </div>
    ) : (
      <>
        {variant === 'profile' ? (
          <div className="flex items-center gap-4 p-2">
            <Placeholder className="h-14 w-14 shrink-0 rounded-full md:h-32 md:w-32" />
            <div className="flex w-full max-w-sm flex-col gap-3">
              <Placeholder className="h-6 w-2/3 rounded" />
              <Placeholder className="h-3 w-1/2 rounded" />
              <Placeholder className="h-3 w-full rounded" />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Placeholder className="h-9 w-9 shrink-0 rounded-xl" />
            <Placeholder className="h-5 w-32 rounded" />
            <Placeholder className="ml-auto h-10 w-1/3 rounded-xl" />
          </div>
        )}
        {variant === 'form' ? <FormFields /> : variant === 'table' ? (
          <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {[0, 1, 2, 3, 4].map(index => (
              <div key={index} className="grid grid-cols-[3rem_minmax(0,1fr)_3rem] items-center gap-3 p-3 sm:grid-cols-[4rem_minmax(0,1fr)_6rem_6rem]">
                <Placeholder className="aspect-video w-full rounded" />
                <Placeholder className="h-3.5 w-3/4 max-w-44 rounded" />
                <Placeholder className="h-3 w-full rounded" />
                <Placeholder className="!hidden h-3 w-full rounded sm:!inline-block" />
              </div>
            ))}
          </div>
        ) : null}
      </>
    )}
  </PlaceholderGroup>
);
