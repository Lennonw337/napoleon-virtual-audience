/** @file In-memory session storage. Sessions are lost when the server stops. */

const { randomUUID } = require('node:crypto');

/**
 * Creates a store whose sessions expire after a period of inactivity.
 * @param {number} [ttlMs] Inactivity limit in milliseconds (30 minutes by default).
 * @returns {{create: Function, get: Function, delete: Function}}
 */
function createSessionStore(ttlMs = 30 * 60_000) {
  const sessions = new Map();
  const expired = (s) => Date.now() - s.lastActive > ttlMs;

  return {
    /** Removes expired sessions, then saves a new one with the given state. */
    create(state) {
      for (const [id, s] of sessions) if (expired(s)) sessions.delete(id);
      const session = { id: randomUUID(), state, history: [], lastActive: Date.now() };
      sessions.set(session.id, session);
      return session;
    },
    /** Returns a session and renews its expiry, or null if missing or expired. */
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
