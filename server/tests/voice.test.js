const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const request = require('./request.cjs');
const { createApp } = require('../src/app');
const audience = require('../src/audience');

const voiceDir = path.resolve(__dirname, '../../client/assets/voice');
const ids = new Set(audience.entries.map(node => node.id));

test('every rendered voice file belongs to a dialogue node and tone', () => {
  const files = fs.readdirSync(voiceDir).filter(file => file.endsWith('.mp3'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const [, id, kind] = file.match(/^(.+)-(low|neutral|high|locked)\.mp3$/) ?? [];
    assert.ok(ids.has(id), 'No dialogue node for ' + file);
    assert.ok(kind, 'Unrecognised file name ' + file);
  }
});

test('replies carry the matching voice file, and locked refusals use the locked recording', async () => {
  const api = request(createApp());
  const { body: created } = await api.post('/api/sessions').expect(201);
  assert.equal(created.history[0].audio, '/assets/voice/start-neutral.mp3');
  const url = `/api/sessions/${created.sessionId}/messages`;
  const locked = (await api.post(url).send({ choiceId: 'chapter:4' }).expect(200)).body;
  assert.equal(locked.turn.locked, true);
  assert.equal(locked.turn.audio, '/assets/voice/josephine-locked.mp3');
  const hello = (await api.post(url).send({ message: 'hello' }).expect(200)).body;
  assert.match(hello.turn.audio, /^\/assets\/voice\/greeting-(neutral|high)\.mp3$/);
  const modern = (await api.post(url).send({ message: 'What is Wi-Fi?' }).expect(200)).body;
  assert.equal(modern.turn.audio, null);
});
