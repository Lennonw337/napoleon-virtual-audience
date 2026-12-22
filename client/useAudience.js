import { startChat, getChat, sendTurn, deleteChat } from './chatApi.js';

const { useEffect, useRef, useState } = React;
const storageKey = 'napoleon.audience';
function savedId() {
  try { return sessionStorage.getItem(storageKey); } catch { return null; }
}
function save(id) {
  try { sessionStorage.setItem(storageKey, id); } catch {}
}

export function useAudience() {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);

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
