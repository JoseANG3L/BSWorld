import { DOWNLOAD_LABELS } from './downloadLabels.js';

export const UNSPECIFIED_GAME_VERSION = 'Sin versión indicada';

const VERSION = '\\d+\\.\\d+(?:\\.\\d+)?(?:(?:a|b|rc)\\d+)?';
const API_LABEL = new RegExp(`^API\\s*(\\d+)\\s*\\(\\s*(${VERSION})\\s*(\\+?)\\s*\\)`, 'i');
const GAME_LABEL = new RegExp(`^BombSquad\\s+v?(${VERSION}\\+?)(?:\\s*[-–]\\s*v?(${VERSION}\\+?))?`, 'i');
const PLATFORM_LABEL = new RegExp(`^(?:Android|Windows|Linux|Mac(?:OS)?)\\s*\\(\\s*(${VERSION}\\+?)\\s*\\)`, 'i');

export function getModGameVersions(downloads) {
  const versions = new Set();
  for (const download of Array.isArray(downloads) ? downloads : []) {
    const label = String(download?.label ?? '').trim() || String(download?.nombre ?? '').trim();
    const api = label.match(API_LABEL);
    const game = label.match(GAME_LABEL);
    const platform = label.match(PLATFORM_LABEL);
    if (api) versions.add(`API ${api[1]} (${api[2]}${api[3]})`);
    else if (game) versions.add(game[2] ? `${game[1]} - ${game[2]}` : game[1]);
    else if (platform) versions.add(platform[1]);
  }
  return versions.size ? [...versions] : [UNSPECIFIED_GAME_VERSION];
}

export const PRESET_GAME_VERSIONS = getModGameVersions(DOWNLOAD_LABELS.map(label => ({ label })));

export function sortModGameVersions(versions) {
  return [...new Set(versions)].sort((a, b) => {
    if (a === UNSPECIFIED_GAME_VERSION) return 1;
    if (b === UNSPECIFIED_GAME_VERSION) return -1;
    const aVersion = a.match(/\d+\.\d+(?:\.\d+)?/)?.[0] ?? a;
    const bVersion = b.match(/\d+\.\d+(?:\.\d+)?/)?.[0] ?? b;
    return bVersion.localeCompare(aVersion, 'es', { numeric: true }) || a.localeCompare(b, 'es');
  });
}
