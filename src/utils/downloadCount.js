export function getDownloadCount(value) {
  const count = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(count) && count >= 0 ? count : 0;
}

export function getTotalDownloads(downloads) {
  return Array.isArray(downloads)
    ? downloads.reduce((total, download) => total + getDownloadCount(download?.count), 0)
    : 0;
}
