const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };

export function formatContentDateTime(value) {
  if (!value) return '—';
  const dateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00` : value);
  if (!Number.isFinite(date.getTime())) return '—';
  if (dateOnly) return date.toLocaleDateString('es-ES', dateOptions);
  return date.toLocaleString('es-ES', { ...dateOptions, hour: '2-digit', minute: '2-digit', hour12: false });
}

export function toLocalDateTimeInput(value = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}
