import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_DOWNLOAD_LABEL, DOWNLOAD_LABELS } from '../src/config/downloadLabels.js';
import { getModGameVersions, PRESET_GAME_VERSIONS, UNSPECIFIED_GAME_VERSION } from '../src/config/modGameVersions.js';

test('Las etiquetas históricas se pueden elegir y filtrar sin cambiar la predeterminada', () => {
  assert.equal(DEFAULT_DOWNLOAD_LABEL, 'API 9 (1.7.44+)');
  assert.deepEqual(DOWNLOAD_LABELS.filter(label => label.startsWith('API 4 ')), ['API 4 (1.4.150+)']);
  for (const label of ['API 4 (1.4.150+)', 'BombSquad 1.4', 'BombSquad 1.4.146', 'BombSquad 1.4.155', 'BombSquad 1.5']) {
    assert.ok(DOWNLOAD_LABELS.includes(label));
    assert.ok(PRESET_GAME_VERSIONS.includes(label.replace(/^BombSquad /, '')));
  }
  assert.ok(!PRESET_GAME_VERSIONS.includes(UNSPECIFIED_GAME_VERSION));
});

test('El filtro agrupa variantes de descarga y distingue la versión del juego de la del modpack', () => {
  assert.deepEqual(getModGameVersions([
    { label: 'API 4 (1.4.150+)' },
    { label: 'API 4 (1.4.150+)' },
    { label: 'BombSquad 1.4.146' },
    { label: 'BombSquad 1.4.155' },
    { label: 'BombSquad 1.5 - 1.6' },
    { label: 'v1.8 - Linux 64 bits' },
  ]), ['API 4 (1.4.150+)', '1.4.146', '1.4.155', '1.5 - 1.6']);
  assert.deepEqual(getModGameVersions([{ label: 'v2.4 - Android' }, { label: 'Edición 2018' }]), [UNSPECIFIED_GAME_VERSION]);
});
