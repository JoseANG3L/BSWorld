import assert from 'node:assert/strict';
import test from 'node:test';
import { formatContentDate, getModPublicationDate, toLocalDateInput } from '../src/utils/contentDate.js';

test('El día publicado por YouTube se conserva en el detalle y en la edición', () => {
  const mod = { creado: '2025-09-09T06:50:07Z', fecha_youtube: '2025-09-08' };
  const originalZone = process.env.TZ;
  try {
    for (const zone of ['America/Los_Angeles', 'America/Mexico_City', 'Europe/Madrid', 'Asia/Tokyo']) {
      process.env.TZ = zone;
      const publication = getModPublicationDate(mod);
      assert.equal(formatContentDate(publication), new Date(2025, 8, 8).toLocaleDateString('es-ES', {
        year: 'numeric', month: 'short', day: 'numeric',
      }));
      assert.equal(toLocalDateInput(publication), '2025-09-08');
      assert.equal(mod.creado, '2025-09-09T06:50:07Z');
    }
  } finally {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  }
});

test('Los mods sin fecha de YouTube mantienen su fecha local habitual', () => {
  const creado = '2025-09-09T06:50:07Z';
  assert.equal(getModPublicationDate({ creado }), creado);
  assert.equal(getModPublicationDate({ creado, fecha_youtube: null }), creado);
  assert.equal(formatContentDate(getModPublicationDate({})), '—');
});
