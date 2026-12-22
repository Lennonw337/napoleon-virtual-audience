/** @file React hook that manages the audience session and its requests. */

import { startChat, getChat, sendTurn, deleteChat } from './chatApi.js';

const { useEffect, useRef, useState } = React;
const storageKey = 'napoleon.audience';
/** Reads this tab's saved session ID, or null if storage is unavailable. */
function savedId() {
  try { return sessionStorage.getItem(storageKey); } catch { return null; }
}
/** Saves the session ID so a refresh can resume the audience. */
function save(id) {
  try { sessionStorage.setItem(storageKey, id); } catch {}
}

/**
 * Provides the current audience and the actions that change it.
 * @returns {{session: ?object, busy: boolean, error: string, notice: string,
 *   open: Function, send: Function}}
 */
export function useAudience() {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);

  /**
   * Runs one request at a time and tracks its busy and error states.
   * @param {function(): Promise<void>} action
   * @returns {Promise<boolean>} Whether the action succeeded.
   */
  async function run(action) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); return true; }
    catch (err) { setError(err.message); return false; }
    finally { inFlight.current = false; setBusy(false); }
  }

  /**
   * Resumes the saved audience, or starts a new one if none is available.
   * @param {{resume?: boolean}} [options] Set `resume` to false to restart.
   * @returns {Promise<boolean>}
   */
  function open({ resume = true } = {}) {
    return run(async () => {
      const id = resume ? savedId() : null;
      if (id) {
        try { setSession(await getChat(id)); return; }
        catch (err) { if (err.status !== 404) throw err; }
      }
      const fresh = await startChat();
      save(fresh.sessionId);
      setSession(fresh);
      if (id) setNotice('The previous audience expired. A new audience has begun.');
      if (!resume && session) deleteChat(session.sessionId).catch(() => {});
    });
  }

  useEffect(() => { open(); }, []);

  /**
   * Sends one turn and recovers the saved state if the response was lost.
   * @param {{message?: string, choiceId?: string}} input
   * @returns {Promise<boolean>|boolean} False if the turn could not be sent.
   */
  function send(input) {
    if (!session || session.state.ended) return false;
    return run(async () => {
      try {
        const result = await sendTurn(session.sessionId, input);
        setSession({ ...result, history: [...session.history, { sender: 'user', text: result.userText }, result.turn] });
      } catch (err) {
        if (err.status === 404) {
          setSession(null);
          throw new Error('This audience expired. Open a new audience to continue.');
        }
        // A response may be lost after the server has applied the turn.
        // Read the saved state before allowing another attempt.
        const recovered = await getChat(session.sessionId).catch(() => null);
        if (recovered) {
          setSession(recovered);
          if (recovered.history.length > session.history.length) {
            setNotice('The audience was restored after reconnecting.');
            return;
          }
        }
        throw err;
      }
    });
  }
  return { session, busy, error, notice, open, send };
}
