import { getBombSquadVersion, isBombSquadVersion } from '../config/bombSquadVersions.js';

// Public listings supplied by BombSquad Community's public-parties API.
const SERVERS_URL = 'https://mods.69420555.xyz/public-parties';
export const SERVER_REFRESH_INTERVAL = 60_000;
const REQUEST_TIMEOUT = 12_000;
const VERSION_LOOKUP_URL = '/.netlify/functions/bombsquad-versions';
const VERSION_RETRY_INTERVAL = 5 * 60_000;
const VERSION_BATCH_SIZE = 10;

let cachedSnapshot = null;
let pendingRequest = null;
const resolvedVersions = new Map();
const versionAttempts = new Map();
const snapshotListeners = new Set();

const LANGUAGES = {
  English: 'Inglés',
  Spanish: 'Español',
  SpanishLatinAmer: 'Español (Latinoamérica)',
  Chinese: 'Chino',
  ChineseSimplifie: 'Chino simplificado',
  Russian: 'Ruso',
  French: 'Francés',
  Portuguese: 'Portugués',
  German: 'Alemán',
  Italian: 'Italiano',
  Japanese: 'Japonés',
  Korean: 'Coreano'
};

function cleanText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\p{Cc}\p{Co}\u202a-\u202e\u2066-\u2069]/gu, '').trim();
}

function countValue(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.trunc(number) : 0;
}

export function getServerVersion(build) {
  return getBombSquadVersion(build) ?? resolvedVersions.get(build) ?? null;
}

async function fetchVersionBatch(builds) {
  try {
    const response = await fetch(`${VERSION_LOOKUP_URL}?builds=${builds.join(',')}`, {
      signal: AbortSignal.timeout(20_000), headers: { Accept: 'application/json' }
    });
    if (!response.ok) return;
    const { versions } = await response.json();
    for (const build of builds) {
      if (isBombSquadVersion(versions?.[build])) resolvedVersions.set(build, versions[build]);
    }
  } catch {
    // The server list remains usable while the official version sources are unavailable.
  }
}

async function resolveMissingVersions(servers) {
  const now = Date.now();
  const builds = [...new Set(servers.filter(server => !server.version && server.build != null).map(server => server.build))]
    .filter(build => (versionAttempts.get(build) ?? 0) <= now).sort((a, b) => a - b);
  if (!builds.length) return;

  const requests = [];
  for (let index = 0; index < builds.length; index += VERSION_BATCH_SIZE) {
    const batch = builds.slice(index, index + VERSION_BATCH_SIZE);
    for (const build of batch) versionAttempts.set(build, now + VERSION_RETRY_INTERVAL);
    requests.push(fetchVersionBatch(batch));
  }
  await Promise.all(requests);

  if (!cachedSnapshot) return;
  let changed = false;
  const updatedServers = cachedSnapshot.servers.map(server => {
    const version = getServerVersion(server.build);
    if (version === server.version) return server;
    changed = true;
    return { ...server, version };
  });
  if (changed) {
    cachedSnapshot = { ...cachedSnapshot, servers: updatedServers };
    for (const listener of snapshotListeners) listener(cachedSnapshot);
  }
}

export function serverAddress(host, port) {
  return `${host.includes(':') && !host.startsWith('[') ? `[${host}]` : host}:${port}`;
}

function normalizeServer(party) {
  if (!party || typeof party !== 'object') return null;
  const host = cleanText(party.a);
  const port = Number(party.p);
  if (!host || !/^[\w.:[\]-]+$/.test(host) || !Number.isInteger(port) || port < 1 || port > 65535) return null;

  const players = countValue(party.s);
  const capacity = countValue(party.sm);
  const buildNumber = Number(party.b);
  const build = Number.isInteger(buildNumber) && buildNumber > 0 ? buildNumber : null;
  const language = cleanText(party.l);
  const address = serverAddress(host, port);
  return {
    id: address,
    name: cleanText(party.n) || 'Servidor sin nombre',
    host,
    port,
    address,
    players,
    capacity: capacity || null,
    build,
    version: getServerVersion(build),
    language: LANGUAGES[language] || language || 'Sin especificar',
    publicLink: cleanText(party.sa),
    queueEnabled: party.qe === true,
    queueId: cleanText(party.q),
    status: capacity && players >= capacity ? 'full' : players > 0 ? 'active' : 'empty'
  };
}

export function getCachedServers() {
  return cachedSnapshot;
}

export function subscribeToServerVersions(listener) {
  snapshotListeners.add(listener);
  return () => snapshotListeners.delete(listener);
}

async function requestServers() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const response = await fetch(SERVERS_URL, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`El servicio de servidores respondió con ${response.status}.`);
    const data = await response.json();
    if (!Array.isArray(data.parties)) throw new Error('La lista de servidores no es válida.');
    const parties = new Map();
    for (const party of data.parties) {
      const server = normalizeServer(party);
      if (server && !parties.has(server.id)) parties.set(server.id, server);
    }
    if (data.parties.length && !parties.size) throw new Error('No se pudo interpretar la lista de servidores.');
    const fetchedAt = Date.now();
    const sourceTime = Date.parse(data.cachedAt);
    cachedSnapshot = {
      servers: [...parties.values()],
      fetchedAt,
      updatedAt: Number.isFinite(sourceTime) ? sourceTime : fetchedAt
    };
    resolveMissingVersions(cachedSnapshot.servers);
    return cachedSnapshot;
  } finally {
    clearTimeout(timer);
  }
}

export function getPublicServers({ force = false } = {}) {
  if (pendingRequest) return pendingRequest;
  if (!force && cachedSnapshot && Date.now() - cachedSnapshot.fetchedAt < SERVER_REFRESH_INTERVAL) {
    return Promise.resolve(cachedSnapshot);
  }
  pendingRequest = requestServers().finally(() => { pendingRequest = null; });
  return pendingRequest;
}
