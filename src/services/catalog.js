import { supabase } from './supabaseClient';
import { getTotalDownloads } from '../utils/downloadCount';
import { getModGameVersions, sortModGameVersions } from '../config/modGameVersions';

export const PAGE_SIZE = 12;
export const CARD_COLUMNS = 'id,titulo,imagen,descargas,creadores,tags,aporte,vistas,likes_count,tipo,creado,estado,visibilidad,parent_id';
const TTL = 120_000;
const pages = new Map();
const totals = new Map();
let generation = 0;
export const catalogStamp = () => ({ version: generation, expires: Date.now() + TTL });
export const isCatalogVersionCurrent = stamp => stamp?.version === generation;
export const isCatalogCurrent = stamp => isCatalogVersionCurrent(stamp) && stamp.expires > Date.now();
let legacyRows;
let viewMissingUntil = 0;
let versionViewMissingUntil = 0;
let versionOptionsCache;
let versionOptionsRequest;

export function clearCatalogPages() {
  generation++;
  pages.clear();
  totals.clear();
  legacyRows = undefined;
  versionOptionsCache = undefined;
  versionOptionsRequest = undefined;
}

function publicContentQuery(columns, options) {
  return supabase.from('content').select(columns, options)
    .eq('estado', 'aceptado').eq('visibilidad', 'publico').is('parent_id', null);
}

export function isMissingView(error) {
  return error?.code === 'PGRST205' || error?.code === '42P01';
}

export function getCatalogVersionOptions() {
  if (versionOptionsCache?.expires > Date.now()) return Promise.resolve(versionOptionsCache.versions);
  if (versionOptionsRequest) return versionOptionsRequest;
  const version = generation;
  const request = (async () => {
    const { data, error } = await supabase.from('public_mod_version_options').select('version');
    if (error && !isMissingView(error)) throw error;
    let values;
    if (error) {
      versionViewMissingUntil = Date.now() + TTL;
      const rows = await readPublicRows('descargas');
      values = rows.flatMap(item => getModGameVersions(item.descargas));
    } else values = data.map(item => item.version);
    const versions = sortModGameVersions(values);
    if (version === generation) versionOptionsCache = { versions, expires: Date.now() + TTL };
    return versions;
  })().finally(() => {
    if (versionOptionsRequest === request) versionOptionsRequest = undefined;
  });
  versionOptionsRequest = request;
  return request;
}

// Compatibilidad con instalaciones que todavía no han aplicado la migración.
export async function readPublicRows(columns, signal) {
  const rows = [];
  const size = 250;
  let total;
  do {
    const offset = rows.length;
    let query = publicContentQuery(columns, offset ? undefined : { count: 'exact' })
      .order('id').range(offset, offset + size - 1);
    if (signal) query = query.abortSignal(signal);
    const { data, count, error } = await query;
    if (error?.code === 'PGRST103' && offset) break;
    if (error) throw error;
    if (!offset) total = count;
    rows.push(...data);
    if (!data.length || (total == null && data.length < size)) break;
  } while (total == null || rows.length < total);
  return rows;
}

function searchTerms(text) {
  return [...new Set(text.trim().toLowerCase().split(/\s+/).filter(Boolean))];
}

export function literalPattern(terms) {
  return terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
}

function filteredCatalogQuery({ users, search, refine, title, types, versions }, useView, columns, options) {
  let query = users
    ? supabase.from('users').select(columns, options)
    : useView ? supabase.from(versions.length ? 'public_mod_version_catalog' : 'public_mod_catalog').select(columns, options)
      : publicContentQuery(columns, options);
  if (types.length) query = query.in(users ? 'role' : 'tipo', types);
  if (!users && versions.length) query = query.overlaps('game_versions', versions);
  if (title) query = query.filter(users ? 'username' : 'titulo', 'imatch', literalPattern([title]));
  for (const words of new Set([search, refine].filter(Boolean))) {
    const pattern = literalPattern(searchTerms(words));
    if (users) {
      const quoted = JSON.stringify(pattern);
      query = query.or('username.imatch.' + quoted + ',descripcion.imatch.' + quoted);
    } else {
      query = query.filter('search_text', 'imatch', pattern);
    }
  }
  return query;
}

async function readCatalogCount(filters, useView, signal) {
  let query = filteredCatalogQuery(filters, useView, 'id', { count: 'exact', head: true });
  if (signal) query = query.abortSignal(signal);
  const { count, error } = await query;
  return error ? null : count;
}

async function legacyContentPage({ search, refine, title, types, versions, sort, offset, pageSize, signal }) {
  const version = generation;
  let rows = legacyRows?.rows;
  if (!rows || Date.now() >= legacyRows.expires) {
    rows = await readPublicRows(CARD_COLUMNS + ',descripcion', signal);
    if (version === generation) legacyRows = { rows, expires: Date.now() + TTL };
  }
  const termGroups = [search, refine].filter(Boolean).map(searchTerms);
  const matches = rows.filter(item => {
    if (types.length && !types.includes(item.tipo)) return false;
    if (versions.length && !getModGameVersions(item.descargas).some(version => versions.includes(version))) return false;
    if (title && !String(item.titulo || '').toLowerCase().includes(title.toLowerCase())) return false;
    if (!termGroups.length) return true;
    const creators = [item.creadores].flat().map(c => typeof c === 'string' ? c : c?.nombre || c?.username);
    const text = [item.titulo, item.descripcion, ...[item.tags].flat(), ...creators].join(' ').toLowerCase();
    return termGroups.every(terms => terms.some(term => text.includes(term)));
  });
  const compare = (a, b) => {
    switch (sort) {
      case 'mas_descargas': return getTotalDownloads(b.descargas) - getTotalDownloads(a.descargas);
      case 'mas_vistas': return (b.vistas || 0) - (a.vistas || 0);
      case 'mas_likes': return (b.likes_count || 0) - (a.likes_count || 0);
      case 'az': return String(a.titulo || '').localeCompare(b.titulo || '');
      case 'za': return String(b.titulo || '').localeCompare(a.titulo || '');
      case 'antiguos': return new Date(a.creado) - new Date(b.creado);
      default: return new Date(b.creado) - new Date(a.creado);
    }
  };
  matches.sort((a, b) => compare(a, b) || String(a.id).localeCompare(String(b.id)));
  return { items: matches.slice(offset, offset + pageSize), total: matches.length };
}

// search busca palabras en todo el registro. title filtra por el título en las categorías.
export async function getCatalogPage({ users = false, search = '', refine = '', title = '',
  types = [], versions = [], sort = 'recientes', offset = 0, pageSize = PAGE_SIZE, signal, onTotal } = {}) {
  const key = JSON.stringify([users, search, refine, title, types, [...versions].sort(), sort, offset, pageSize]);
  const cached = pages.get(key);
  if (cached && cached.expires > Date.now()) return cached.page;
  const version = generation;
  const useView = !users && Boolean(search || refine || versions.length || sort === 'mas_descargas');
  let page;
  if (!useView || Date.now() >= (versions.length ? versionViewMissingUntil : viewMissingUntil)) {
    const filters = { users, search, refine, title, types, versions };
    const columns = users ? 'id,username,avatar,role,createdat' : CARD_COLUMNS;
    const totalKey = JSON.stringify([users, search, refine, title, [...types].sort(), [...versions].sort()]);
    const savedTotal = totals.get(totalKey);
    const knownTotal = savedTotal?.expires > Date.now() ? savedTotal.total : null;
    // Solo se calcula un total exacto por filtro; se reutiliza al cambiar de página.
    let countRequest;
    if (knownTotal != null) {
      if (!signal?.aborted) onTotal?.(knownTotal);
    } else if (onTotal && offset === 0) {
      countRequest = readCatalogCount(filters, useView, signal).then(total => {
        if (total != null && !signal?.aborted) onTotal(total);
        return total;
      }).catch(() => null);
    }
    let query = filteredCatalogQuery(filters, useView, columns,
      knownTotal == null && !countRequest ? { count: 'exact' } : undefined);
    const orderColumn = { az: users ? 'username' : 'titulo', za: users ? 'username' : 'titulo',
      mas_descargas: 'download_count', mas_vistas: 'vistas', mas_likes: 'likes_count' }[sort]
      || (users ? 'createdat' : 'creado');
    query = query.order(orderColumn, { ascending: sort === 'az' || sort === 'antiguos', nullsFirst: false })
      .order('id').range(offset, offset + pageSize - 1);
    if (signal) query = query.abortSignal(signal);
    const { data, count, error } = await query;
    if (!error) {
      let total = knownTotal ?? count ?? await countRequest;
      if (total == null) total = await readCatalogCount(filters, useView, signal);
      if (total == null) throw new Error('No se pudo obtener el total del catálogo.');
      if (data.length < pageSize) total = offset + data.length;
      else total = Math.max(total, offset + data.length);
      if (version === generation && !signal?.aborted && (knownTotal == null || total !== knownTotal)) {
        if (totals.size >= 40) totals.delete(totals.keys().next().value);
        totals.set(totalKey, { total, expires: Date.now() + TTL });
      }
      page = { items: data, total };
    }
    else if (offset && error.code === 'PGRST103') page = { items: [], total: offset };
    else if (useView && isMissingView(error)) {
      if (versions.length) versionViewMissingUntil = Date.now() + TTL;
      else viewMissingUntil = Date.now() + TTL;
    }
    else throw error;
  }
  if (!page) page = await legacyContentPage({ search, refine, title, types, versions, sort, offset, pageSize, signal });
  if (version === generation && !signal?.aborted) {
    if (pages.size >= 40) pages.delete(pages.keys().next().value);
    pages.set(key, { page, expires: Date.now() + TTL });
  }
  return page;
}
