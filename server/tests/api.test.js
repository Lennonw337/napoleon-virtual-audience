const test = require('node:test');
const assert = require('node:assert');
const request = require('./request.cjs');
const { createApp } = require('../src/app');
const { createEngine } = require('../src/engine');
const { createSessionStore } = require('../src/sessions');
const script = require('../src/data/napoleon.json');

async function start(options) {
  const api = request(createApp({ script, ...options }));
  const { body } = await api.post('/api/sessions').expect(201);
  const url = `/api/sessions/${body.sessionId}`;
  return { api, url, send: (data) => api.post(`${url}/messages`).send(data) };
}

test('choices and typed text change the ending and are stored in history', async () => {
  const { api, url, send } = await start();
  await send({ choiceId: 'russia' }).expect(200);
  const { body } = await send({ message: 'Retreat!' }).expect(200);
  assert.equal(body.reply, script.nodes.verdict.variants.high);
  const { body: session } = await api.get(url).expect(200);
  assert.equal(session.history.length, 5);
});

test('unknown text gets the fallback and does not move on', async () => {
  const { send } = await start();
  const { body } = await send({ message: 'qwerty' }).expect(200);
  assert.equal(body.reply, script.fallback);
  assert.equal(body.state.nodeId, script.start);
});

test('invalid input is rejected', async () => {
  const { api, url, send } = await start();
  for (const data of [{}, { message: ' ' }, { message: 5 }, { message: 'a'.repeat(301) }, { message: 'hi', x: 1 }]) {
    await send(data).expect(400);
  }
  await send({ choiceId: 'retreat' }).expect(409);
  await api.post(`${url}/messages`).type('json').send('{oops').expect(400);
  await send({ message: 'a'.repeat(3000) }).expect(413);
});

test('deleted and expired sessions return 404', async () => {
  const { api, url } = await start();
  await api.delete(url).expect(204);
  await api.get(url).expect(404);
  const expired = await start({ store: createSessionStore(-1) });
  await expired.api.get(expired.url).expect(404);
});

test('rate limit applies', async () => {
  const api = request(createApp({ script, limit: 1 }));
  await api.get('/api/health').expect(200);
  await api.get('/api/health').expect(429);
});

test('scripts are loaded from data and checked', () => {
  assert.throws(() => createEngine({ start: 'a', nodes: { a: { reply: 'x', choices: [{ id: 'b', next: 'missing' }] } } }));
  assert.ok(createEngine(script));
});
