/** @file React hook for optional narration of Napoleon's replies. */

const { useEffect, useRef, useState } = React;

/**
 * Napoleon's replies play from the rendered voice files the server attaches to
 * each turn (turn.audio). Replies without a rendered file fall back to an
 * English voice installed on this device. The transcript is always visible.
 *
 * @param {object} [turn] Latest turn in the transcript.
 * @returns {{available: boolean, enabled: boolean, toggle: Function,
 *   stop: Function, voiceError: string}}
 */
export function useVoice(turn) {
  const synth = window.speechSynthesis;
  const [voices, setVoices] = useState([]);
  const [enabled, setEnabled] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const lastSpoken = useRef(null);
  const active = useRef(null);
  const player = useRef(null);

  useEffect(() => {
    if (!synth) return;
    const refresh = () => setVoices(synth.getVoices().filter(v => v.localService && /^en(?:[-_]|$)/i.test(v.lang)));
    refresh();
    synth.addEventListener('voiceschanged', refresh);
    return () => {
      synth.removeEventListener('voiceschanged', refresh);
      stop();
    };
  }, [synth]);

  /** Stops any recording or system speech. */
  function stop() {
    if (player.current) {
      player.current.onended = player.current.onerror = null;
      player.current.pause();
      player.current = null;
    }
    if (active.current) {
      active.current = null;
      synth?.cancel();
    }
  }

  /** Turns narration off and tells the user why. */
  function fail() {
    active.current = null;
    player.current = null;
    setEnabled(false);
    setVoiceError('Voice playback stopped. You can read the full transcript below.');
  }

  /** Reads a reply using an English voice installed on the device. */
  function speakWithSystemVoice(reply) {
    if (!voices.length) return;
    const utterance = new SpeechSynthesisUtterance(reply.text);
    utterance.voice = voices.find(v => /^en[-_]GB$/i.test(v.lang)) ?? voices[0];
    utterance.lang = utterance.voice.lang;
    utterance.rate = 0.93;
    utterance.pitch = reply.speaker === 'narrator' ? 1 : 0.88;
    utterance.onend = () => { if (active.current === utterance) active.current = null; };
    utterance.onerror = () => { if (active.current === utterance) fail(); };
    active.current = utterance;
    try { synth.speak(utterance); }
    catch { utterance.onerror(); }
  }

  /** Plays a reply once, preferring its recording over the system voice. */
  function speak(reply) {
    if (!reply || lastSpoken.current === reply) return;
    stop();
    lastSpoken.current = reply;
    if (!reply.audio) { speakWithSystemVoice(reply); return; }
    const audio = new Audio(reply.audio);
    audio.onended = () => { if (player.current === audio) player.current = null; };
    // If a rendered file cannot play, read the same reply with the system voice.
    audio.onerror = () => { if (player.current === audio) { player.current = null; speakWithSystemVoice(reply); } };
    player.current = audio;
    audio.play().catch(() => { if (player.current === audio) audio.onerror(); });
  }

  useEffect(() => {
    if (enabled) speak(turn);
  }, [enabled, turn, voices]);

  /** Turns narration on or off; turning it on reads the latest reply. */
  function toggle() {
    if (enabled) {
      stop();
      setEnabled(false);
      return;
    }
    setVoiceError('');
    lastSpoken.current = null;
    setEnabled(true);
    speak(turn);
  }
  return { available: typeof Audio !== 'undefined', enabled, toggle, stop, voiceError };
}
