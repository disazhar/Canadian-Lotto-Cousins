import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runWorkflow } from '../site/js/github.js';

const reply = (status, body) => ({ status, ok: status < 300, json: async () => body });
const fake = (...replies) => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return replies.shift();
  };
  return { calls, options: { fetchImpl, sleep: async () => {} } };
};

test('starts the workflow and waits until it succeeds', async () => {
  const { calls, options } = fake(
    reply(200, { workflow_run_id: 7 }),
    reply(200, { status: 'in_progress' }),
    reply(200, { status: 'completed', conclusion: 'success' }),
  );
  await runWorkflow('t', { date: '2026-12-18' }, options);
  assert.deepEqual(JSON.parse(calls[0].options.body), { ref: 'main', inputs: { date: '2026-12-18' } });
  assert.match(calls[2].url, /runs\/7$/);
});

test('finds the run when GitHub returns no id', async () => {
  const { calls, options } = fake(
    reply(204),
    reply(200, { workflow_runs: [{ id: 9, created_at: new Date().toISOString() }] }),
    reply(200, { status: 'completed', conclusion: 'success' }),
  );
  await runWorkflow('t', {}, options);
  assert.match(calls[2].url, /runs\/9$/);
});

test('reports a bad token and a failed run', async () => {
  await assert.rejects(runWorkflow('t', {}, fake(reply(401)).options), /refused the token/);
  const failed = fake(reply(200, { workflow_run_id: 1 }), reply(200, { status: 'completed', conclusion: 'failure' }));
  await assert.rejects(runWorkflow('t', {}, failed.options), /failure/);
});
