const providers = new Map([
  ['mega.nz', 'Mega'],
  ['mega.co.nz', 'Mega'],
  ['mega.io', 'Mega'],
  ['mediafire.com', 'MediaFire'],
  ['drive.google.com', 'Google Drive'],
  ['drive.usercontent.google.com', 'Google Drive'],
  ['icedrive.net', 'Icedrive'],
  ['github.com', 'GitHub'],
  ['yadi.sk', 'Yandex Disk'],
  ['disk.yandex.com', 'Yandex Disk'],
  ['disk.yandex.ru', 'Yandex Disk'],
  ['dropbox.com', 'Dropbox'],
  ['onedrive.live.com', 'OneDrive'],
  ['1drv.ms', 'OneDrive'],
  ['discord.gg', 'Discord'],
  ['discord.com', 'Discord'],
]);

function downloadProvider(url) {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return '';
    const host = hostname.replace(/^www\./, '');
    for (const [domain, name] of providers) {
      if (host === domain || host.endsWith(`.${domain}`)) return name;
    }
    return host;
  } catch {
    return '';
  }
}

// El selector edita la etiqueta original, incluso cuando se cambia la URL.
export function editableDownload(download) {
  if (!download.baseLabel) return download;
  const { baseLabel, ...entry } = download;
  if (entry.label?.startsWith(`${baseLabel} - `)) entry.label = baseLabel;
  return entry;
}

// Solo se interpreta el nombre visible del archivo, nunca el dominio, los
// parámetros de acceso ni los códigos opacos de enlaces acortados.
function fileVariant(url) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    const path = parts.at(-1) === 'file' ? parts.at(-2) : parts.at(-1);
    const file = decodeURIComponent(path || '').toLowerCase();
    if (!/\.(?:apk|exe|msi|dmg|zip|7z|rar|tar|gz|py|baab|bz2|appimage)$/.test(file)) return '';
    const words = file.split(/[^a-zñé]+/);
    const has = (...tokens) => tokens.some(token => words.includes(token));
    const platform = has('android', 'apk') ? 'Android'
      : has('windows', 'win', 'exe', 'msi') ? 'Windows'
      : has('macos', 'mac', 'dmg') ? 'macOS'
      : has('linux', 'appimage') ? 'Linux' : '';
    const language = has('esp', 'español', 'espanol', 'spanish') ? 'Español'
      : has('eng', 'inglés', 'ingles', 'english') ? 'Inglés' : '';
    return [platform, language].filter(Boolean).join(' · ');
  } catch {
    return '';
  }
}

function frequencies(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return counts;
}

// Algunas variantes históricas ya incluyen el proveedor, como «Android (Google Drive)».
// Limpiar solo la presentación, sin tocar la etiqueta ni la variante que se guardan.
function displayDownloadLabel(label, provider) {
  if (!provider) return label;
  const name = provider.toLowerCase();
  let seen = false;
  const parts = [];
  for (const part of label.split(' - ')) {
    const parenthesis = part.match(/\(([^()]+)\)$/);
    if ((parenthesis?.[1] ?? part).trim().toLowerCase() !== name) {
      parts.push(part);
    } else if (!seen) {
      parts.push(part);
      seen = true;
    } else if (parenthesis) {
      const variant = part.slice(0, parenthesis.index).trimEnd();
      if (variant) parts.push(variant);
    }
  }
  return parts.join(' - ');
}

export function downloadOptions(downloads) {
  if (!Array.isArray(downloads)) return [];
  const entries = downloads.map(editableDownload);
  const labels = entries.map(entry => (entry.label || entry.nombre || '').trim());
  const counts = frequencies(labels);
  const providersByIndex = entries.map(entry => downloadProvider(entry.url));
  const keys = providersByIndex.map((provider, i) =>
    provider && labels[i] && counts.get(labels[i]) > 1 ? JSON.stringify([labels[i], provider]) : '');
  const matches = frequencies(keys);

  return entries.map((entry, i) => {
    const baseLabel = labels[i];
    const provider = keys[i] ? providersByIndex[i] : '';
    const needsVariant = Boolean(provider && matches.get(keys[i]) > 1);
    const suggestion = needsVariant ? fileVariant(entry.url) : '';
    const variant = needsVariant ? entry.variant?.trim() || suggestion : '';
    const suffix = provider && !baseLabel.endsWith(` - ${provider}`) ? provider : '';
    const label = [baseLabel, suffix, variant].filter(Boolean).join(' - ');
    const download = label === baseLabel ? entry : { ...entry, baseLabel, label };
    const displayLabel = displayDownloadLabel(label, providersByIndex[i]);
    return { download, displayLabel, needsVariant, suggestion };
  });
}

export function withDownloadProviders(downloads) {
  return downloadOptions(downloads).map(option => option.download);
}
