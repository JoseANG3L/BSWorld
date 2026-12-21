import { getBombSquadVersion, isBombSquadVersion } from '../../src/config/bombSquadVersions.js';

const RAW_REPO = 'https://raw.githubusercontent.com/efroemling/ballistica';
const CONFIG_PATH = 'pconfig/projectconfig.json';
const HISTORY_URL = 'https://api.github.com/repos/efroemling/ballistica/commits';
const CACHE_DURATION = 5 * 60_000;
const MAX_HISTORY_PAGES = 4;
const MAX_BUILDS = 10;

let sources = null;

async function fetchSource(url, format) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: format === 'json' ? 'application/json' : 'text/plain', 'User-Agent': 'BSWorld' }
    });
    if (!response.ok) return null;
    return format === 'json' ? await response.json() : await response.text();
  } catch {
    return null;
  }
}

function readBuild(config) {
  const build = config?.engine_build_number;
  const version = config?.version;
  return Number.isSafeInteger(build) && build > 0 && isBombSquadVersion(version) ? { build, version } : null;
}

async function loadReleaseVersions() {
  const changelog = await fetchSource(`${RAW_REPO}/main/CHANGELOG.md`, 'text');
  const versions = new Map();
  for (const match of (changelog ?? '').matchAll(/^#{2,}\s+(\S+)\s+\((?:build\s+)?(\d+)(?:[,\s)]|$)/gm)) {
    const [, version, build] = match;
    if (isBombSquadVersion(version)) versions.set(Number(build), version);
  }
  return versions;
}

function getSources() {
  if (!sources || sources.expiresAt <= Date.now()) {
    sources = {
      expiresAt: Date.now() + CACHE_DURATION,
      releases: loadReleaseVersions(),
      latest: fetchSource(`${RAW_REPO}/main/${CONFIG_PATH}`, 'json').then(readBuild),
      historyPages: new Map(),
      configs: new Map()
    };
  }
  return sources;
}

function getHistoryPage(context, page) {
  if (!context.historyPages.has(page)) {
    const params = new URLSearchParams({ sha: 'main', path: CONFIG_PATH, per_page: '100', page: String(page) });
    const request = fetchSource(`${HISTORY_URL}?${params}`, 'json').then(commits => (
      Array.isArray(commits) ? commits.map(commit => commit.sha).filter(sha => /^[a-f\d]{40}$/.test(sha)) : []
    ));
    context.historyPages.set(page, request);
  }
  return context.historyPages.get(page);
}

function getConfigAtCommit(context, sha) {
  if (!context.configs.has(sha)) {
    context.configs.set(sha, fetchSource(`${RAW_REPO}/${sha}/${CONFIG_PATH}`, 'json').then(readBuild));
  }
  return context.configs.get(sha);
}

async function findHistoricalVersion(context, build) {
  let newer = null;
  for (let page = 1; page <= MAX_HISTORY_PAGES; page++) {
    const history = await getHistoryPage(context, page);
    if (!history.length) return null;

    const oldest = await getConfigAtCommit(context, history.at(-1));
    if (!oldest) return null;
    if (oldest.build === build) return oldest.version;
    if (oldest.build > build) {
      newer = oldest;
      continue;
    }

    let older = oldest;
    let left = 0;
    let right = history.length - 1;
    while (left <= right) {
      const middle = Math.floor((left + right) / 2);
      const config = await getConfigAtCommit(context, history[middle]);
      if (!config) return null;
      if (config.build === build) return config.version;
      if (config.build > build) {
        newer = config;
        left = middle + 1;
      } else {
        older = config;
        right = middle - 1;
      }
    }

    // Some internal builds are omitted from public Git history. If both
    // surrounding builds use the same version, they identify that sequence.
    return newer?.version === older.version ? older.version : null;
  }
  return null;
}

async function resolveVersions(builds) {
  const versions = Object.fromEntries(builds.map(build => [build, getBombSquadVersion(build)]).filter(([, version]) => version));
  const unknown = builds.filter(build => !versions[build]);
  if (!unknown.length) return versions;

  const context = getSources();
  const [releases, latest] = await Promise.all([context.releases, context.latest]);
  await Promise.all(unknown.map(async build => {
    const version = releases.get(build) ?? (latest?.build === build ? latest.version : null);
    if (version) versions[build] = version;
    else if (!latest || build < latest.build) {
      const historical = await findHistoricalVersion(context, build);
      if (historical) versions[build] = historical;
    }
  }));
  return versions;
}

export default async function handler(request) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  const requested = new URL(request.url).searchParams.get('builds') ?? '';
  if (!/^\d+(?:,\d+)*$/.test(requested) || requested.length > 100) {
    return Response.json({ error: 'Compilaciones no válidas' }, { status: 400 });
  }
  const builds = [...new Set(requested.split(',').map(Number))];
  if (builds.length > MAX_BUILDS || builds.some(build => !Number.isSafeInteger(build) || build <= 0)) {
    return Response.json({ error: 'Compilaciones no válidas' }, { status: 400 });
  }

  const versions = await resolveVersions(builds);
  const maxAge = Object.keys(versions).length === builds.length ? 3600 : 60;
  return Response.json({ versions }, {
    headers: {
      'Cache-Control': `public, max-age=${maxAge}`,
      'Netlify-CDN-Cache-Control': `public, durable, max-age=${maxAge}, stale-while-revalidate=30`,
      'Netlify-Vary': 'query=builds'
    }
  });
}
