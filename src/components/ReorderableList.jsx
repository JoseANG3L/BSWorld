import { useId, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { motion as Motion, MotionConfig, Reorder, useDragControls } from 'motion/react';
import { clsx } from 'clsx';

function ReorderableItem({ value, name, position, count, instructionsId, onMove, children }) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const row = useRef(null);

  const handleKey = event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const up = event.key === 'ArrowUp';
    const target = position + (up ? -1 : 1);
    if (target < 1 || target > count) return;
    const neighbor = up ? row.current.previousElementSibling : row.current.nextElementSibling;
    neighbor?.scrollIntoView({ block: 'nearest' });
    onMove(position - 1, target - 1);
  };

  return (
    <Reorder.Item
      ref={row}
      value={value}
      aria-label={name || `Elemento ${position} de ${count}`}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      className={clsx(
        'relative flex min-w-0 items-center gap-2 py-2.5',
        dragging && 'rounded-lg bg-white shadow-lg ring-1 ring-primary-300 dark:bg-[#222529] dark:ring-primary-500/50',
      )}
    >
      {count > 1 && (
        <button
          type="button"
          aria-label={name ? `Mover ${name}, posición ${position} de ${count}` : `Mover elemento ${position} de ${count}`}
          aria-describedby={instructionsId}
          title="Arrastra para cambiar de posición"
          onPointerDown={event => controls.start(event)}
          onKeyDown={handleKey}
          className="flex h-11 w-9 shrink-0 touch-none cursor-grab select-none items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 active:cursor-grabbing dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <GripVertical size={20} aria-hidden="true" />
        </button>
      )}
      {children}
    </Reorder.Item>
  );
}

export default function ReorderableList({ values, onReorder, label, getKey, getName, scrollClassName, children }) {
  const instructionsId = useId();
  const [announcement, setAnnouncement] = useState('');

  const moveItem = (from, to) => {
    const next = [...values];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onReorder(next);
    setAnnouncement(`${getName?.(item) || 'Elemento'} movido a la posición ${to + 1} de ${values.length}.`);
  };

  const list = (
    <Reorder.Group as="ol" axis="y" values={values} onReorder={onReorder} aria-label={label}
      className="divide-y divide-gray-300 dark:divide-gray-700">
      {values.map((value, index) => (
        <ReorderableItem key={getKey ? getKey(value) : value} value={value} name={getName?.(value)}
          position={index + 1} count={values.length} instructionsId={instructionsId} onMove={moveItem}>
          {children(value, index)}
        </ReorderableItem>
      ))}
    </Reorder.Group>
  );

  return (
    <MotionConfig reducedMotion="user">
      {values.length > 1 && (
        <p id={instructionsId} className="mb-1 text-xs text-gray-500 dark:text-gray-400">
          Arrastra el icono para ordenar.<span className="sr-only"> Con el teclado, usa las flechas arriba y abajo.</span>
        </p>
      )}
      <p role="status" className="sr-only">{announcement}</p>
      {scrollClassName ? (
        <Motion.div layoutScroll tabIndex={0} className={scrollClassName}>{list}</Motion.div>
      ) : list}
    </MotionConfig>
  );
}
