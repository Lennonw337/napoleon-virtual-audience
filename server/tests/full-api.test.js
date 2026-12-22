const { test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('./request.cjs');
const { createApp } = require('../src/app');
test('production app serves the React client and resumes an audience through the quiz and best ending', async () => {
  const api = request(createApp());
  for (const path of ['/', '/style.css', '/audience.js', '/chatApi.js', '/useAudience.js', '/vendor/react.js', '/vendor/react-dom.js', '/assets/napoleon.jpg', '/explore.js', '/useVoice.js']) {
    await api.get(path).expect(200);
  }
  const { body: fresh } = await api.post('/api/sessions').expect(201);
  const url = '/api/sessions/' + fresh.sessionId;
  const send = async input => (await api.post(url + '/messages').send(input).expect(200)).body;
  assert.equal(fresh.choices.length, 8);
  const locked = await send({ choiceId: 'start:4' });
  assert.equal(locked.state.current_dialogue, 'start');
  await send({ message: '' });
  await send({ message: 'hello' });
  await send({ message: 'quiz' });
  const answer = await send({ choiceId: 'quiz_crown:0' });
  assert.equal(answer.state.rank, 'General');
  const law = await send({ message: 'Napoleonic code' });
  assert.ok(law.turn.sources.length);
  const end = await send({ message: 'regrets' });
  assert.equal(end.state.ending, 'best');
  await api.post(url + '/messages').send({ message: 'hello' }).expect(409);
  const { body: saved } = await api.get(url).expect(200);
  assert.equal(saved.history.at(-1).text, end.reply);
  assert.equal(saved.history.length, 15);
  const { body: other } = await api.post('/api/sessions').expect(201);
  assert.equal(other.state.respect, 0);
  assert.notEqual(other.sessionId, fresh.sessionId);
});

test('chapter shortcuts use the same lock and ending rules from any branch', async () => {
  const api = request(createApp());
  const { body } = await api.post('/api/sessions').expect(201);
  const url = '/api/sessions/' + body.sessionId + '/messages';
  const send = async input => (await api.post(url).send(input).expect(200)).body;
  assert.equal(body.chapters[4].locked, true);
  const child = await send({ choiceId: 'chapter:0' });
  assert.equal(child.state.current_dialogue, 'birth');
  const locked = await send({ choiceId: 'chapter:4' });
  assert.equal(locked.locked, true);
  assert.deepEqual(locked.state, child.state);
  const quiz = await send({ choiceId: 'chapter:7' });
  assert.equal(quiz.state.current_dialogue, 'quiz_crown');
  const wrong = await send({ choiceId: 'quiz_crown:1' });
  assert.equal(wrong.state.respect, 0);
  for (let n = 0; n < 2; n++) await send({ message: 'you are short' });
  const ending = await send({ message: 'you are short' });
  assert.equal(ending.state.ending, 'bad');
  assert.deepEqual(ending.choices, []);
  await api.post(url).send({ choiceId: 'chapter:0' }).expect(409);
});

test('timeline choices share the authored rules and keep turn feedback in the transcript', async () => {
  const api = request(createApp());
  const { body: fresh } = await api.post('/api/sessions').expect(201);
  const url = '/api/sessions/' + fresh.sessionId;
  const send = async input => (await api.post(url + '/messages').send(input).expect(200)).body;
  assert.equal(fresh.timeline.length, 10);
  assert.equal(fresh.timeline.at(-1).locked, true);
  await api.post(url + '/messages').send({ choiceId: 'timeline:reflections' }).expect(409);
  const locked = await send({ choiceId: 'timeline:st_helena' });
  assert.equal(locked.turn.locked, true);
  assert.equal(locked.turn.respectChange, 0);
  assert.equal(locked.state.current_dialogue, 'start');

  const code = await send({ choiceId: 'timeline:civil_code' });
  assert.equal(code.state.current_dialogue, 'civil_code');
  assert.equal(code.turn.respectChange, 1);
  assert.ok(code.turn.sources.length);
  assert.equal(code.userText, 'What is the Napoleonic Code?');
  const repeat = await send({ choiceId: 'chapter:3' });
  assert.equal(repeat.turn.respectChange, 0);
  await send({ message: 'quiz' });
  const answer = await send({ message: '1804' });
  assert.equal(answer.turn.respectChange, 2);
  assert.equal(answer.turn.newRank, 'General');
  assert.deepEqual(answer.turn.chapterUnlocks, ['chapter:4']);
  const win = await send({ choiceId: 'timeline:waterloo' });
  assert.deepEqual(win.turn.chapterUnlocks, ['chapter:6']);
  const exile = await send({ choiceId: 'timeline:st_helena' });
  assert.equal(exile.state.current_dialogue, 'st_helena');
  const snapshot = (await api.get(url).expect(200)).body;
  assert.deepEqual(snapshot.history.at(-5), answer.turn);
});

test('launcher selects each platform’s browser opener without a shell', () => {
  const { browserCommand } = require('../../launch.cjs');
  const url = 'http://127.0.0.1:3001';
  assert.deepEqual(browserCommand('darwin', url), ['/usr/bin/open', url]);
  assert.deepEqual(browserCommand('win32', url), ['rundll32.exe', 'url.dll,FileProtocolHandler', url]);
  assert.deepEqual(browserCommand('linux', url), ['xdg-open', url]);
});
