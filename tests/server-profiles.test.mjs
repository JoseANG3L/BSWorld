import test from 'node:test';
import assert from 'node:assert/strict';
import {
  profileChanges, readServerProfile, reviewSuggestion, serverImageLinkError, serverLinks, serverUrl,
  submitServerProfile, suggestedProfile
} from '../src/services/serverProfiles.js';

const server = { id: '[::1]:43210', name: 'Servidor' };
const profile = {
  banner: '',
  description: 'Reglas\n\nPartidas de equipos',
  creators: [{ nombre: 'Invitado', uid: null }],
  links: ['https://discord.gg/abc'],
  images: ['https://example.org/a.png', 'https://example.org/b.png']
};

test('server banner and gallery accept HTTPS images and flag unsupported URLs before upload', () => {
  for (const value of ['https://example.org/a.webp?size=2', 'https://example.org/image', 'https://i.ytimg.com/vi/id/default.jpg']) {
    assert.equal(serverImageLinkError(value), '');
  }
  for (const value of ['http://example.org/a.png', 'url', 'https://example.org/a.MP4?x=2', 'https://m.youtube.com/watch?v=abc', 'https://youtu.be/test']) {
    assert.ok(serverImageLinkError(value));
  }
});

test('undoing a field leaves only the other tab’s changes in a suggestion', () => {
  const draft = { ...profile, description: 'Nuevo', banner: 'https://example.org/banner.webp', links: [] };
  const restored = { ...draft, description: profile.description, links: profile.links };
  assert.deepEqual(profileChanges(profile, restored), { banner: draft.banner });
  assert.deepEqual(profileChanges(profile, { ...restored, banner: profile.banner }), {});
});

test('banner changes can be proposed, replaced or removed independently of the gallery', async () => {
  const banner = 'https://example.org/banner.webp';
  const next = { ...profile, banner };
  assert.deepEqual(profileChanges(profile, next), { banner });
  assert.deepEqual(await suggestedProfile(profile, { banner }), next);
  assert.deepEqual(await suggestedProfile(next, { banner: '' }), profile);
  assert.deepEqual(await suggestedProfile(next, { banner: 'javascript:test' }), next);
  assert.deepEqual(await suggestedProfile(next, { images: [] }), { ...next, images: [] });
});

test('only known social addresses in public listings become links', () => {
  for (const url of ['javascript:alert(0)', 'data:text/html,abc', 'http://discord.gg/abc', 'https://user@discord.gg/abc']) {
    assert.equal(serverUrl(url), null);
  }
  for (const url of ['https://example.org/stats', 'https://notdiscord.gg/abc', 'https://x.com.evil.example', 'https://t.me/${ACCOUNT}']) {
    assert.deepEqual(serverLinks([], url), []);
  }
  assert.equal(serverLinks([], 'https://t.me/test')[0].name, 'Telegram');
  assert.deepEqual(serverLinks(profile.links, 'https://t.me/test'), [{ name: 'Discord', href: profile.links[0] }]);
});

test('saving unchanged data ignores blank fields and private creator data', () => {
  assert.deepEqual(profileChanges(profile, {
    ...profile, links: [...profile.links, '', ...profile.links], images: [...profile.images, ' '],
    creators: [{ ...profile.creators[0], imagen: 'test', role: 'admin' }]
  }), {});
});

test('an imported network can be edited or removed without reappearing after saving', async () => {
  let data = null;
  const client = { from() { return this; }, select() { return this; }, eq() { return this; }, maybeSingle() { return { data }; } };
  const read = () => readServerProfile(client, server.id, null, () => 'https://discord.gg/abc');
  const initial = await read();
  assert.deepEqual(initial.links, ['https://discord.gg/abc']);
  data = { ...initial, links: [] };
  assert.deepEqual(profileChanges(initial, data), { links: [] });
  assert.deepEqual((await read()).links, []);
});

test('member submissions write only changed fields to the queue and keep gallery order', async () => {
  let inserted;
  const client = { from(table) {
    assert.equal(table, 'server_profile_suggestions');
    return { insert(payload) { inserted = payload; return { error: null }; } };
  } };
  const images = [...profile.images].reverse();
  await submitServerProfile(client, { server, profile, fields: { ...profile, images, links: [] }, suggest: true });
  assert.deepEqual(inserted, { server_id: server.id, server_name: server.name, changes: { links: [], images } });
  const newer = { ...profile, description: 'Texto actualizado' };
  assert.deepEqual(await suggestedProfile(newer, inserted.changes), { ...newer, links: [], images });
});

test('editing as admin saves a public profile without stale user data', async () => {
  let saved;
  const client = { from(table) {
    assert.equal(table, 'server_profiles');
    return { upsert(data) { saved = data; return { error: null }; } };
  } };
  const creators = [{ uid: '1', nombre: 'Nombre', role: 'admin', email: 'private@example.org' }];
  await submitServerProfile(client, { server, profile, fields: { ...profile, creators } });
  assert.deepEqual(saved, { server_id: server.id, ...profile, creators: [{ uid: '1', nombre: 'Nombre' }] });
});

test('server profiles resolve current registered names and exclude unsafe media', async () => {
  const data = { ...profile, creators: [{ uid: '1', nombre: 'Viejo' }, ...profile.creators], images: [...profile.images, 'javascript:test'] };
  const client = { from() { return this; }, select() { return this; }, eq(key, id) {
    assert.equal(key, 'server_id'); assert.equal(id, server.id); return this;
  }, maybeSingle() { return { data }; } };
  const result = await readServerProfile(client, server.id, async () => ({ nombre: 'Nuevo', imagen: 'avatar' }));
  assert.deepEqual(result.images, profile.images);
  assert.equal(result.creators[0].nombre, 'Nuevo');
  assert.equal(result.creators[1].registered, false);
});

test('moderation publishes through the review RPC or discards with a null profile', async () => {
  const calls = [];
  const client = { rpc(name, params) { calls.push([name, params]); return { error: null }; } };
  await submitServerProfile(client, { reviewId: 'a', fields: profile });
  await reviewSuggestion(client, 'b');
  assert.deepEqual(calls, [
    ['review_server_suggestion', { p_id: 'a', p_profile: profile }],
    ['review_server_suggestion', { p_id: 'b', p_profile: null }]
  ]);
  await assert.rejects(reviewSuggestion({ rpc: () => ({ error: { code: '40001' } }) }, 'a'), { code: '40001' });
});
