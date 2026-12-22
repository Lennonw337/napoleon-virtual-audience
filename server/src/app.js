const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const { createEngine } = require('./engine');
const { createSessionStore } = require('./sessions');

const fs = require('node:fs');
const nodePath = require('node:path');
const voiceDir = nodePath.resolve(__dirname, '../../client/assets/voice');
const voiceFiles = new Set(fs.existsSync(voiceDir) ? fs.readdirSync(voiceDir).filter(f => f.endsWith('.mp3')) : []);
// Rendered narration is stored as <dialogue id>-<tone>.mp3, or <id>-locked.mp3 for refusals.
const audioFor = (node, tone, locked) => {
  const file = node && (locked ? node + '-locked.mp3' : node + '-' + tone + '.mp3');
  return file && voiceFiles.has(file) ? '/assets/voice/' + file : null;
};

const parseInput = (body, allowEmpty) => {
  const [key, extra] = Object.keys(body ?? {});
  const text = typeof body?.[key] === 'string' ? body[key].trim() : '';
  const valid = !extra && ['message', 'choiceId'].includes(key) && typeof body[key] === 'string' && (text || (allowEmpty && key === 'message')) && body[key].length <= 300;
  return valid ? { [key]: text } : null;
};

function createApp({ script, store = createSessionStore(), origin = 'http://localhost:5173', limit = 120 } = {}) {
  const engine = script ? createEngine(script) : require('./audience');
  const app = express();
  const fail = (res, status, error) => res.status(status).json({ error });
  const describe = ({ id, state }) => ({
    sessionId: id, state, choices: engine.choices(state), chapters: engine.chapters?.(state), timeline: engine.timeline?.(state),
  });

  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  const path = require('node:path');
  app.use(express.static(path.resolve(__dirname, '../../client')));
  app.get('/vendor/:name', (req, res, next) => {
    const packages = { 'react.js': 'react/umd/react.production.min.js', 'react-dom.js': 'react-dom/umd/react-dom.production.min.js' };
    const file = packages[req.params.name];
    if (typeof file !== 'string') return next();
    return res.sendFile(path.resolve(__dirname, '../../node_modules', file));
  });
  app.use(cors({ origin, methods: ['GET', 'POST', 'DELETE'] }));
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', rateLimit({ windowMs: 60_000, limit, message: { error: 'Too many requests.' } }));
  app.use(express.json({ limit: '2kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.post('/api/sessions', (req, res) => {
    const session = store.create(engine.begin());
    const reply = engine.reply(session.state);
    session.history.push({ sender: 'bot', text: reply, audio: audioFor(session.state.current_dialogue, engine.tone?.(session.state)) });
    res.status(201).json({ ...describe(session), reply, history: session.history });
  });

  app.use('/api/sessions/:id', (req, res, next) => {
    req.session = store.get(req.params.id);
    return req.session ? next() : fail(res, 404, 'Session not found or expired.');
  });

  app.get('/api/sessions/:id', (req, res) => {
    res.json({ ...describe(req.session), history: req.session.history });
  });

  app.post('/api/sessions/:id/messages', (req, res) => {
    const input = parseInput(req.body, !script);
    if (!input) return fail(res, 400, 'Send one "message" or "choiceId" string (max 300 characters).');
    const result = engine.advance(req.session.state, input);
    if (!result) return fail(res, 409, 'That choice is not available now.');
    const previous = req.session.state;
    const turn = {
      sender: 'bot', text: result.reply, speaker: result.speaker ?? 'Napoleon', sources: result.sources ?? [],
      respectChange: result.state.respect - previous.respect,
      chapterUnlocks: [],
      locked: result.locked ?? false,
      audio: audioFor(result.locked ? result.matched : result.display, result.tone, result.locked),
    };
    if (previous.rank && previous.rank !== result.state.rank) turn.newRank = result.state.rank;
    if (engine.chapters && !result.state.ended) {
      const before = engine.chapters(previous);
      turn.chapterUnlocks = engine.chapters(result.state).filter((chapter, index) =>
        before[index].locked && !chapter.locked).map(chapter => chapter.id);
    }
    req.session.state = result.state;
    req.session.history.push({ sender: 'user', text: result.userText }, turn);
    res.json({ ...describe(req.session), reply: result.reply, turn, userText: result.userText,
      locked: result.locked ?? false });
  });

  app.delete('/api/sessions/:id', (req, res) => {
    store.delete(req.session.id);
    res.status(204).end();
  });

  app.use((req, res) => fail(res, 404, 'Route not found.'));

  app.use((err, req, res, next) => {
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    fail(res, status, status >= 500 ? 'Internal server error.' : 'Invalid request.');
  });

  return app;
}

module.exports = { createApp };
