const PRESETS = {
  recientes: ['date', 'desc'],
  antiguos: ['date', 'asc'],
  az: ['title', 'asc'],
  za: ['title', 'desc'],
  mas_vistas: ['views', 'desc'],
  mas_descargas: ['downloads', 'desc']
};

export function getTableOrder(mode) {
  if (PRESETS[mode]) return PRESETS[mode];
  if (mode?.startsWith('columna:')) {
    const [, name, direction] = mode.split(':');
    if (direction === 'asc' || direction === 'desc') return [name, direction];
  }
  return PRESETS.recientes;
}

export function getTableOrderMode(name, direction) {
  return Object.keys(PRESETS).find(mode => PRESETS[mode][0] === name && PRESETS[mode][1] === direction)
    || 'columna:' + name + ':' + direction;
}
