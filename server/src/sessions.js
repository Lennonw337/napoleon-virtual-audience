const { randomUUID } = require('node:crypto');

function createSessionStore(ttlMs = 30 * 60_000) {
  const sessions = new Map();
  const expired = (s) => Date.now() - s.lastActive > ttlMs;

  return {
    create(state) {
      for (const [id, s] of sessions) if (expired(s)) sessions.delete(id);
      const session = { id: randomUUID(), state, history: [], lastActive: Date.now() };
      sessions.set(session.id, session);
      return session;
    },
    get(id) {
      const session = sessions.get(id);
      if (session && expired(session)) sessions.delete(id);
      if (!sessions.has(id)) return null;
      session.lastActive = Date.now();
      return session;
    },
    delete: (id) => sessions.delete(id),
  };
}

module.exports = { createSessionStore };
