import { createElement, Fragment, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal, MoreVertical } from 'lucide-react';
import { clsx } from 'clsx';
import { useOverlayBack } from '../hooks/useOverlayBack';
import { cardLayout, cardOptionsIconSize } from './cardLayout';

export default function CardActionsMenu({ label, actions, variant = 'default', horizontal = false }) {
  const [anchor, setAnchor] = useState(null);
  const menuRef = useRef(null);
  const startAtEnd = useRef(false);
  const menuId = useId();
  const catalog = variant === 'catalog';

  const dismiss = () => {
    anchor?.focus({ preventScroll: true });
    setAnchor(null);
  };
  useOverlayBack(Boolean(anchor), dismiss);

  useLayoutEffect(() => {
    if (!anchor) return;
    const menu = menuRef.current;
    const profileTabs = anchor.closest('#profile-content-panel')?.previousElementSibling;
    const stickyTabs = profileTabs?.hasAttribute('data-profile-tabs') ? profileTabs : null;
    const positionMenu = () => {
      const rect = anchor.getBoundingClientRect();
      const tabsBottom = stickyTabs?.getBoundingClientRect().bottom ?? 0;
      if (stickyTabs && (rect.bottom <= tabsBottom || rect.top >= window.innerHeight)) {
        setAnchor(null);
        return;
      }
      const marginTop = stickyTabs ? Math.max(4, tabsBottom + 4) : 4;
      const top = rect.bottom + 6;
      const menuTop = top + menu.offsetHeight <= window.innerHeight ? top : rect.top - menu.offsetHeight - 6;
      menu.style.top = `${Math.max(marginTop, menuTop)}px`;
      const right = catalog ? rect.right - 4 : rect.right;
      menu.style.left = `${Math.max(4, Math.min(right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 4))}px`;
    };
    const closeOutside = (event) => {
      if (!menu.contains(event.target) && !anchor.contains(event.target)) setAnchor(null);
    };
    positionMenu();
    (startAtEnd.current ? menu.lastElementChild : menu.firstElementChild).focus({ preventScroll: true });
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('scroll', positionMenu, true);
    window.addEventListener('resize', positionMenu);
    stickyTabs?.addEventListener('transitionend', positionMenu);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('scroll', positionMenu, true);
      window.removeEventListener('resize', positionMenu);
      stickyTabs?.removeEventListener('transitionend', positionMenu);
    };
  }, [anchor, catalog]);

  const handleMenuKey = (event) => {
    if (event.key === 'Tab') {
      dismiss();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(menuRef.current.querySelectorAll('[role="menuitem"]'));
    const offset = event.key === 'ArrowUp' ? -1 : 1;
    let target = (items.indexOf(event.target) + offset + items.length) % items.length;
    if (event.key === 'Home') target = 0;
    if (event.key === 'End') target = items.length - 1;
    items[target].focus();
  };

  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => { startAtEnd.current = false; setAnchor(anchor ? null : event.currentTarget); }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          startAtEnd.current = event.key === 'ArrowUp';
          setAnchor(event.currentTarget);
        }}
        className={catalog ? clsx(cardLayout.optionsTrigger, 'shrink-0', horizontal && '!mr-0') : 'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 focus-visible:outline-primary-500 aria-expanded:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 dark:aria-expanded:bg-gray-800'}>
        {createElement(horizontal ? MoreHorizontal : MoreVertical, { size: catalog ? cardOptionsIconSize : 18, 'aria-hidden': true })}
      </button>
      {anchor && createPortal(
        <div ref={menuRef} id={menuId} role="menu" aria-label={label} onKeyDown={handleMenuKey}
          className={clsx('fixed z-[70]', catalog ? cardLayout.optionsMenu : 'w-max min-w-44 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl dark:border-0 dark:bg-[#1e1e1e]')}
          style={catalog ? { animationDuration: '200ms' } : undefined}>
          {actions.map(({ label: text, icon, onSelect, destructive }, index) => (
            <Fragment key={text}>
              {index > 0 && destructive && <div role="separator" className="my-0.5 h-px bg-gray-100 dark:bg-gray-800" />}
              <button type="button" role="menuitem" tabIndex={-1} onClick={() => { dismiss(); onSelect(); }}
                className={clsx(
                  catalog ? cardLayout.optionsMenuItem : 'flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium transition-colors',
                  destructive
                    ? clsx(cardLayout.optionsMenuDanger, 'focus-visible:bg-red-50 dark:focus-visible:bg-red-950/30')
                    : clsx(cardLayout.optionsMenuNormal, 'focus-visible:bg-gray-100 dark:focus-visible:bg-gray-700/60')
                )}>
                {createElement(icon, { size: 16, className: 'shrink-0', 'aria-hidden': true })}
                {text}
              </button>
            </Fragment>
          ))}
        </div>,
        anchor.closest('dialog') || document.body
      )}
    </>
  );
}
