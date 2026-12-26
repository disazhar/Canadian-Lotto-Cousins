import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../site/js/picks-api.js';

const reply = (status, data) => async () => new Response(JSON.stringify(data), { status });

test('builds requests with the token and the JSON body', async () => {
  const seen = [];
  const api = createApi('https://svc.test', async (url, options) => (seen.push([url, options]), new Response('{"ok":true}')));
  await api.board('tok', 'on49', '2026-12-26');
  await api.add('tok', { game: 'on49', date: '2026-12-26', numbers: [1, 2, 3, 4, 5, 6] });
  assert.equal(seen[0][0], 'https://svc.test/board?game=on49&date=2026-12-26');
  assert.equal(seen[0][1].headers.Authorization, 'Bearer tok');
  assert.equal(seen[1][1].method, 'POST');
  assert.equal(JSON.parse(seen[1][1].body).numbers.length, 6);
});

test('turns service refusals and network failures into readable errors', async () => {
  const refused = createApi('https://svc.test', reply(409, { error: 'Bilal already has that line.', by: 'Bilal' }));
  await assert.rejects(refused.add('t', {}), (e) => e.status === 409 && e.by === 'Bilal' && /Bilal/.test(e.message));
  const down = createApi('https://svc.test', async () => {
    throw new TypeError('failed');
  });
  await assert.rejects(down.names(), (e) => e.status === 0 && /Could not reach/.test(e.message));
  const odd = createApi('https://svc.test', async () => new Response('not json', { status: 502 }));
  await assert.rejects(odd.names(), /returned 502/);
});

test('finalizing a line and setting shares send the right requests', async () => {
  const seen = [];
  const api = createApi('https://svc.test', async (url, options) => (seen.push([url, options]), new Response('{}')));
  await api.setStatus('tok', 7, 'bought');
  await api.setShares('tok', '2026-12-29', ['Amina']);
  await api.setShares('tok', '2026-12-29', null);
  assert.equal(seen[0][0], 'https://svc.test/picks/7/status');
  assert.deepEqual(JSON.parse(seen[0][1].body), { status: 'bought' });
  assert.deepEqual(JSON.parse(seen[1][1].body), { date: '2026-12-29', names: ['Amina'] });
  assert.equal(JSON.parse(seen[2][1].body).names, null);
});
