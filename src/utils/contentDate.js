const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };

// Solo para mostrar la fecha. Los filtros y el orden usan el instante de creado.
export function getModPublicationDate(mod) {
  return mod.fecha_youtube ?? mod.creado;
}

function parseContentDate(value) {
  const dateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Date(dateOnly ? `${value}T00:00:00` : value);
}

export function formatContentDate(value) {
  if (!value) return '—';
  const date = parseContentDate(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleDateString('es-ES', dateOptions);
}

export function toLocalDateTimeInput(value = new Date()) {
  const date = parseContentDate(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

export function toLocalDateInput(value = new Date()) {
  return toLocalDateTimeInput(value).slice(0, 10);
}
