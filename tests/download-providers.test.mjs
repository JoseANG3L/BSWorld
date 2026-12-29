import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withDownloadProviders, editableDownload, downloadOptions } from '../src/utils/downloadProviders.js';
import { getModGameVersions } from '../src/config/modGameVersions.js';

const version = 'API 4 (1.4.150+)';
const files = [
  { id: 'a', label: version, url: 'https://mega.nz/file/abc', count: 12 },
  { id: 'b', label: 'BombSquad 1.5', url: 'https://example.org/abc', count: 4 },
  { id: 'c', label: version, url: 'https://www.mediafire.com/file/test', count: 7 },
];

test('Añade el servidor solo a las etiquetas repetidas de un mismo mod', () => {
  const result = withDownloadProviders(files);
  assert.deepEqual(result.map(d => d.label), [version + ' - Mega', 'BombSquad 1.5', version + ' - MediaFire']);
  assert.deepEqual(result.map(editableDownload), files);
  assert.deepEqual(withDownloadProviders(result), result);
  assert.deepEqual(getModGameVersions(result), getModGameVersions(files));
  assert.deepEqual(withDownloadProviders([files[0]]), [files[0]]);
});

test('Al cambiar o quitar enlaces se actualiza el servidor sin perder contadores', () => {
  const [a, b, c] = withDownloadProviders(files);
  const [updated] = withDownloadProviders([{ ...a, url: 'https://drive.google.com/file/d/123' }, c]);
  assert.equal(updated.label, version + ' - Google Drive');
  assert.equal(updated.count, 12);
  assert.deepEqual(withDownloadProviders([b, c]), files.slice(1));
  const custom = { ...editableDownload(c), label: 'Pack - Mega' };
  assert.deepEqual(withDownloadProviders([a, custom]), [files[0], custom]);
});

test('Usa el dominio real y no el texto de una ruta, incluso con dos enlaces del mismo sitio', () => {
  const urls = ['https://bit.ly/a', 'https://bit.ly/b', 'https://mega.nz.example.org/?url=mega.nz', 'sin URL'];
  const result = withDownloadProviders(urls.map(url => ({ label: 'Extra', url })));
  assert.deepEqual(result.map(d => d.label), ['Extra - bit.ly', 'Extra - bit.ly', 'Extra - mega.nz.example.org', 'Extra']);
});

test('Oculta el proveedor repetido solo en pantalla y conserva las variantes guardadas', () => {
  const stored = [
    ['drive.google.com', 'Android (Google Drive)', 12],
    ['drive.google.com', 'Windows (Google Drive)', 0],
    ['www.mediafire.com', 'Completo (MediaFire)', 5],
    ['www.mediafire.com', 'Sin carpeta Data (mediafire)', 8],
  ].map(([host, variant, count], i) => ({
    id: String(i), url: `https://${host}/file/${i}`, baseLabel: version,
    label: `${version} - bit.ly - ${variant}`, variant, count,
  }));
  const snapshot = structuredClone(stored);
  const options = downloadOptions(stored);
  assert.deepEqual(options.map(o => o.displayLabel), [
    version + ' - Google Drive - Android', version + ' - Google Drive - Windows',
    version + ' - MediaFire - Completo', version + ' - MediaFire - Sin carpeta Data',
  ]);
  assert.deepEqual(stored, snapshot);
  assert.deepEqual(withDownloadProviders(stored), stored.map((file, i) => ({
    ...file, label: file.label.replace('bit.ly', i < 2 ? 'Google Drive' : 'MediaFire'),
  })));
  assert.deepEqual(options.map(o => editableDownload(o.download)), stored.map(editableDownload));
});

test('Respeta otros proveedores, nombres personalizados y paréntesis de versión', () => {
  const display = label => downloadOptions([{ label, url: 'https://drive.google.com/file/d/123' }])[0].displayLabel;
  const base = 'BombSquad 1.5 - 1.6 - Google Drive';
  assert.equal(display(base + ' - Google Drive'), base);
  assert.equal(display(base + ' - Mapa (Google Drive)'), base + ' - Mapa');
  assert.equal(display(base + ' - Mapa (MediaFire)'), base + ' - Mapa (MediaFire)');
  assert.equal(display(base + ' - Google Drive Plus'), base + ' - Google Drive Plus');
  assert.equal(display(version + ' - Android (Google Drive)'), version + ' - Android (Google Drive)');
});

test('Distingue variantes solo dentro de una versión y un proveedor del mismo mod', () => {
  const original = [
    { ...files[0], variant: 'Android' },
    { ...files[0], id: 'd', url: 'https://mega.co.nz/file/def', variant: 'Windows', count: 3 },
    { ...files[2], variant: 'Inglés' },
    { ...files[1], url: 'https://mega.nz/file/ghi' },
  ];
  const result = withDownloadProviders(original);
  assert.deepEqual(result.map(d => d.label), [
    version + ' - Mega - Android', version + ' - Mega - Windows',
    version + ' - MediaFire', 'BombSquad 1.5',
  ]);
  assert.deepEqual(result.map(editableDownload), original);
  assert.deepEqual(withDownloadProviders(result), result);
  assert.deepEqual(getModGameVersions(result), getModGameVersions(original));
  assert.deepEqual(downloadOptions(result).map(o => o.needsVariant), [true, true, false, false]);
  const [a, b, c] = result;
  assert.deepEqual(withDownloadProviders([a, c]).map(d => d.label), [version + ' - Mega', version + ' - MediaFire']);
  assert.deepEqual(withDownloadProviders([b]), [original[1]]);
  const changed = withDownloadProviders([a, { ...b, variant: 'Linux' }]);
  assert.equal(changed[1].label, version + ' - Mega - Linux');
  assert.equal(changed[1].count, 3);
});

test('Detecta plataforma e idioma en el archivo y da prioridad a la variante del autor', () => {
  const downloads = ['mod_esp.py/file', 'mod_ENG.py/file', 'juego.apk', 'Pack-Win64-Ingl%C3%A9s.zip',
    'mod_espa%C3%B1ol.zip', 'Windows/abc?name=Android.apk', '%XX.apk', 'mod_Eng.py']
    .map(path => ({ label: version, url: 'https://www.mediafire.com/file/' + path }));
  downloads.at(-1).variant = 'Tutorial';
  const result = withDownloadProviders(downloads);
  const base = version + ' - MediaFire';
  assert.deepEqual(result.map(d => d.label), [
    base + ' - Español', base + ' - Inglés', base + ' - Android', base + ' - Windows · Inglés',
    base + ' - Español', base, base, base + ' - Tutorial',
  ]);
  assert.deepEqual(result.map(editableDownload), downloads);
  const updated = withDownloadProviders([result[0], { ...result[1], url: 'https://mediafire.com/mod-linux.zip' }]);
  assert.equal(updated[1].label, base + ' - Linux');
  assert.equal(withDownloadProviders([updated[0]])[0].label, version);
});
