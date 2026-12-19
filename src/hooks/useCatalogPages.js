import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { PAGE_SIZE, catalogStamp, getCatalogPage, isCatalogCurrent, isCatalogVersionCurrent } from '../services/catalog';
import { VisitContext } from './useVisitState';

const EMPTY = { items: [], total: 0, nextOffset: 0, loading: true, error: false, placeholderCount: null };

export function useCatalogPages(options, slot = 'catalog', pageSize = PAGE_SIZE, { keepPreviousData = false } = {}) {
  const visit = useContext(VisitContext);
  const signature = JSON.stringify(options);
  const [restoredVisit] = useState(() => {
    const saved = visit?.get(slot);
    return Boolean(saved?.signature === signature && (saved?.pageSize ?? PAGE_SIZE) === pageSize &&
      (keepPreviousData || isCatalogVersionCurrent(saved?.stamp)));
  });
  const [state, setState] = useState(() => restoredVisit ? visit.get(slot).state : EMPTY);
  const active = useRef(null);
  const request = useCallback(async (session) => {
    if (!session || session.busy) return;
    session.busy = true;
    const offset = session.offset;
    const expectedItems = Math.max(session.pageSize, session.restoreCount);
    const placeholderCount = session.knownTotal == null ? null : Math.min(session.knownTotal, expectedItems);
    const keepVisible = session.keepVisible;
    if (!keepVisible) {
      setState(prev => offset
        ? { ...prev, loading: true, error: false }
        : { ...EMPTY, placeholderCount });
    }
    let pending = true;
    const onTotal = offset === 0 && !keepVisible ? total => {
      if (!pending || active.current !== session || session.offset !== 0) return;
      setState(prev => ({ ...prev, placeholderCount: Math.min(total, expectedItems) }));
    } : undefined;
    try {
      let next;
      do {
        const page = await getCatalogPage({
          ...session.options,
          offset: session.offset,
          pageSize: session.pageSize,
          signal: session.controller.signal,
          onTotal
        });
        if (active.current !== session) return;
        const seen = new Set(session.items.map(item => item.id));
        session.items = [...session.items, ...page.items.filter(item => !seen.has(item.id))];
        session.offset += page.items.length;
        next = { items: session.items, total: page.total, nextOffset: session.offset, loading: false, error: false };
        if (!page.items.length || session.offset >= page.total) break;
      } while (session.offset < session.restoreCount);
      visit?.set(slot, { signature: session.signature, pageSize: session.pageSize, stamp: session.stamp, state: next });
      setState(next);
    } catch {
      if (active.current === session && !keepVisible) setState(prev => ({ ...prev, loading: false, error: true }));
    } finally {
      pending = false;
      session.busy = false;
      session.keepVisible = false;
    }
  }, [visit, slot]);

  useEffect(() => {
    if (!options) return;
    const saved = visit?.get(slot);
    const previous = saved?.signature === signature ? saved : null;
    const previousPageSize = previous?.pageSize ?? PAGE_SIZE;
    const current = isCatalogCurrent(previous?.stamp);
    const samePageSize = Boolean(previous && previousPageSize === pageSize);
    const valid = keepPreviousData ? current : isCatalogVersionCurrent(previous?.stamp);
    const restored = samePageSize && valid ? previous.state : null;
    // Las tarjetas de una visita anterior pueden seguir visibles durante la actualización.
    const keepVisible = !restored && keepPreviousData && samePageSize;
    const loadedPages = Math.ceil((previous?.state.nextOffset ?? 0) / previousPageSize);
    const session = {
      options,
      signature,
      pageSize,
      stamp: restored ? previous.stamp : catalogStamp(),
      offset: restored?.nextOffset ?? 0,
      items: restored?.items ?? [],
      restoreCount: loadedPages * pageSize,
      knownTotal: current ? previous.state.total : null,
      keepVisible,
      busy: false,
      controller: new AbortController()
    };
    active.current = session;
    if (restored) setState(restored);
    else {
      if (keepVisible) setState(previous.state);
      request(session);
    }
    return () => {
      active.current = null;
      session.controller.abort();
    };
  }, [options, pageSize, request, visit, slot, signature, keepPreviousData]);

  return { ...state, restored: restoredVisit, loadMore: () => request(active.current) };
}
