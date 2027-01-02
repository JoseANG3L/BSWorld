import { useRef } from 'react';
import { ImagePlus } from 'lucide-react';
import clsx from 'clsx';
import { CONTENT_IMAGE_ACCEPT } from '../services/contentImages';

export default function ImageFilePicker({ label, onPick, multiple = false, iconOnly = false, description }) {
  const inputRef = useRef(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={CONTENT_IMAGE_ACCEPT}
        multiple={multiple}
        onCancel={event => event.stopPropagation()}
        onChange={event => {
          const { files } = event.currentTarget;
          if (files.length) onPick(files);
          event.currentTarget.value = '';
        }}
        hidden
      />
      <button
        type="button"
        aria-label={label}
        title={iconOnly ? label : undefined}
        onClick={() => inputRef.current?.click()}
        className={clsx(
          'inline-flex items-center gap-2 rounded-xl text-sm font-semibold text-primary-700 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:text-primary-300',
          iconOnly ? 'h-10 w-10 shrink-0 justify-center hover:bg-primary-50 dark:hover:bg-primary-500/15'
            : 'min-h-11 border border-primary-200 bg-primary-50/70 px-3 hover:border-primary-400 hover:bg-primary-100 dark:border-primary-500/30 dark:bg-primary-500/10 dark:hover:bg-primary-500/20',
          description && 'w-full justify-start gap-3 border-dashed py-2 text-left',
        )}
      >
        <span className={clsx('shrink-0', description && 'flex h-9 w-9 items-center justify-center rounded-lg bg-primary-100 dark:bg-primary-500/20')}>
          <ImagePlus size={description ? 20 : 17} aria-hidden="true" />
        </span>
        {!iconOnly && (
          <span className="min-w-0">
            {label}
            {description && <span className="block text-xs font-normal text-gray-600 dark:text-gray-300">{description}</span>}
          </span>
        )}
      </button>
    </>
  );
}
