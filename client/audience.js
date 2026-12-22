/** @file Main React interface for the audience with Napoleon. */

import { useAudience } from './useAudience.js';
import { useVoice } from './useVoice.js';
import { Explore, chapterName, lockHint, scoreText } from './explore.js';

const h = React.createElement;
const { useEffect, useRef, useState } = React;
/** Shows the user's rank, respect score and Napoleon's mood. */
function Standing({ state }) {
  const score = state?.respect ?? 0;
  return h('section', { className: 'standing', 'aria-label': 'Your standing' },
    h('div', { className: 'standing-label' }, h('span', null, 'Your standing'), h('span', null, 'Respect')),
    h('div', { className: 'rank-row', 'aria-label': 'Current rank and respect' },
      h('strong', null, state?.rank ?? 'Awaiting audience'), h('span', { className: 'score' }, state ? scoreText(score) : '—')),
    h('div', { className: 'respect-track', role: 'meter', 'aria-valuemin': -5, 'aria-valuemax': 5,
      'aria-valuenow': score, 'aria-label': 'Respect' },
    Array.from({ length: 11 }, (_, i) => h('i', { key: i, 'aria-hidden': true, className: i === score + 5 ? 'current-mark' : '' }))),
    h('div', { className: 'scale', 'aria-hidden': true }, h('span', null, '−5'), h('span', null, '0'), h('span', null, '+5')),
    state && h('div', { className: 'mood' }, 'Napoleon’s mood', h('b', null, state.mood)));
}

/** Side panel with the portrait and the user's standing. */
function Dossier({ state }) {
  return h('aside', { className: 'dossier', 'aria-label': 'Napoleon and your standing' },
    h('div', { className: 'painting' },
      h('div', { className: 'painting-caption' }, h('span', { className: 'eyebrow' }, 'Saint Helena · 1815–1821'),
        h('h2', null, 'Napoleon', h('br'), 'Bonaparte'), h('p', null, 'Emperor of the French, in exile'))),
    h(Standing, { state }));
}

/** Lists a reply's effects: respect, rank, unlocked topics or a locked topic. */
function TurnEffects({ turn }) {
  const labels = [
    turn.respectChange ? scoreText(turn.respectChange) + ' respect' : null,
    turn.newRank ? 'Rank: ' + turn.newRank : null,
    ...((turn.chapterUnlocks ?? []).map(id => chapterName(id) + ' unlocked')),
    turn.locked ? 'Topic locked' : null,
  ].filter(Boolean);
  return labels.length > 0 && h('ul', { className: 'turn-effects', 'aria-label': 'Effects of this reply' },
    labels.map(label => h('li', { key: label }, label)));
}

/**
 * Conversation log. Scrolls to the newest turn when the history changes.
 * @param {{history: object[]}} props
 */
function Transcript({ history }) {
  const log = useRef(null);
  const latest = useRef(null);
  useEffect(() => {
    const panel = log.current;
    if (panel && latest.current) panel.scrollTop = latest.current.offsetTop - 18;
  }, [history]);
  return h('div', { className: 'transcript', role: 'log', 'aria-label': 'Audience transcript', tabIndex: 0, ref: log },
    history.map((turn, i) => {
      const narrator = turn.speaker === 'narrator';
      const speaker = turn.sender === 'user' ? 'You' : narrator ? 'Narrator' : 'Napoleon';
      return h('article', { key: i, className: 'turn ' + turn.sender,
        ref: i === history.length - 1 ? latest : undefined },
      turn.sender === 'bot' && h('span', { className: 'seal', 'aria-hidden': true }, narrator ? '§' : 'N'),
      h('div', { className: 'speech' },
        h('div', { className: 'speaker' }, speaker),
        h('p', null, turn.text || '(Silence)'),
        turn.sender === 'bot' && h(TurnEffects, { turn }),
        turn.sources?.length > 0 && h('details', null, h('summary', null, 'Historical sources'),
          turn.sources.map(s => h('a', { key: s.url, href: s.url, target: '_blank', rel: 'noreferrer' }, s.title)))));
    }));
}

/**
 * Shared dialog for the archive, settings and restart confirmation.
 * @param {object} props
 * @param {string} props.modal Open dialog: `explore`, `settings`, `restart` or empty.
 * @param {Function} props.close
 * @param {?object} props.session
 * @param {function(object): void} props.submit
 * @param {Function} props.restart
 * @param {object} props.settings Props for Settings.
 * @param {object} props.explore Props for Explore.
 */
function Modal({ modal, close, session, submit, restart, settings, explore }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (modal && !dialog.current.open) dialog.current.showModal();
    else if (!modal && dialog.current.open) dialog.current.close();
  }, [modal]);
  const titles = { explore: 'Explore the archive', settings: 'Reading and voice', restart: 'Restart the audience?' };
  return h('dialog', { ref: dialog, onClose: close, 'aria-labelledby': 'modal-title' },
    modal && h(React.Fragment, null,
      h('div', { className: 'dialog-header' }, h('h2', { id: 'modal-title' },
        titles[modal]),
      h('button', { className: 'bare', type: 'button', onClick: close, 'aria-label': 'Close dialog' }, '×')),
      modal === 'explore'
        ? h(Explore, { ...explore, session, submit: chapter => { close(); submit(chapter); } })
        : modal === 'settings' ? h(Settings, settings)
        : h(React.Fragment, null, h('p', null, 'You’ll start again with an empty transcript and zero respect.'),
          h('div', { className: 'dialog-actions' },
            h('button', { type: 'button', onClick: close }, 'Keep talking'),
            h('button', { className: 'primary', type: 'button', onClick: () => { close(); restart(); } }, 'Start again')))));
}

/** Reads the saved large-text preference; false if storage is unavailable. */
function loadTextSize() {
  try { return localStorage.getItem('napoleon.large-text') === 'true'; } catch { return false; }
}

/** Text size and narration controls. */
function Settings({ largeText, toggleText, voice }) {
  return h('div', { className: 'settings' },
    h('label', null, h('input', { type: 'checkbox', checked: largeText, onChange: toggleText }), 'Use larger conversation text'),
    h('label', null, h('input', { type: 'checkbox', checked: voice.enabled, disabled: !voice.available,
      onChange: voice.toggle }), 'Read Napoleon’s replies aloud'),
    h('p', null, voice.available ? 'Plays Napoleon’s rendered voice. Replies without a recording use an English voice installed on your device.' : 'Audio playback is not available in this browser.'),
    voice.voiceError && h('p', { role: 'status' }, voice.voiceError));
}

/** Root component: connects the session, voice, dialogs and page layout. */
function App() {
  const { session, busy, error, notice, open, send } = useAudience();
  const [largeText, setLargeText] = useState(loadTextSize);
  const [view, setView] = useState('topics');
  const lastTurn = session?.history.at(-1);
  const voice = useVoice(lastTurn);
  const [draft, setDraft] = useState('');
  const [modal, setModal] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [displayError, setDisplayError] = useState('');
  const audience = useRef(null);
  const state = session?.state;
  const quiz = state?.current_dialogue === 'quiz_crown';

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  function toggleText() {
    setLargeText(!largeText);
    try { localStorage.setItem('napoleon.large-text', String(!largeText)); } catch {}
  }

  /** Enters or leaves fullscreen and reports any browser refusal. */
  async function toggleFullscreen() {
    try {
      setDisplayError('');
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setDisplayError('This browser could not switch to fullscreen.'); }
  }

  /** Sends a selected choice, or the typed draft when no choice is given. */
  async function submit(choice) {
    const success = await send(choice ? { choiceId: choice.id } : { message: draft });
    if (success && !choice) setDraft('');
  }
  /** Sends an archive selection and moves focus to the conversation. */
  function jumpToAudience(choice) {
    submit(choice);
    audience.current?.focus({ preventScroll: true });
  }
  /** Stops narration and starts a new audience. */
  async function restart() {
    voice.stop();
    if (await open({ resume: false })) {
      setDraft('');
      audience.current?.focus();
    }
  }

  const explore = { view, setView, busy };
  return h('div', { className: 'site', 'data-large-text': largeText },
    h('a', { className: 'skip', href: '#audience' }, 'Skip to conversation'),
    h('header', { className: 'masthead' },
      h('div', { className: 'brand' }, h('span', { className: 'monogram', 'aria-hidden': true }, 'N'),
        h('div', null, h('span', { className: 'eyebrow' }, 'The Saint Helena Papers'),
          h('h1', null, 'An Audience with Napoleon'))),
      h('div', { className: 'masthead-actions' },
        session && h('button', { className: 'mobile-topics', type: 'button',
          onClick: () => setModal('explore') }, 'Explore'),
        h('button', { type: 'button', onClick: () => setModal('settings') }, 'Reading & voice'),
        voice.enabled && h('button', { type: 'button', onClick: voice.toggle }, 'Mute voice'),
        document.fullscreenEnabled && h('button', { type: 'button', onClick: toggleFullscreen },
          fullscreen ? 'Exit fullscreen' : 'Fullscreen'),
        state && !state.ended && h('button', { type: 'button', disabled: busy,
          onClick: () => setModal('restart') }, 'Restart'))),
    h('main', { className: 'layout' }, h(Dossier, { state }),
      h('section', { className: 'audience', id: 'audience', tabIndex: -1, ref: audience, 'aria-labelledby': 'audience-title' },
        h('div', { className: 'audience-heading' },
          h('div', null, h('p', { className: 'eyebrow' }, 'Longwood House'), h('h2', { id: 'audience-title' }, 'The audience')),
          h('p', { className: 'audience-state', role: 'status' }, busy ? (session ? 'Considering…' : 'Connecting…')
            : state?.ended ? 'Audience ended' : session ? 'Audience open' : 'Audience unavailable')),
        (error || displayError) && h('p', { className: 'feedback', role: 'alert' }, error || displayError),
        voice.voiceError && h('p', { className: 'feedback', role: 'status' }, voice.voiceError),
        notice && h('p', { className: 'feedback', role: 'status' }, notice),
        !session ? h('div', { className: 'waiting' },
          busy ? 'Opening the audience…' : h('button', { className: 'primary', type: 'button', onClick: () => open() }, 'Open audience')) :
          h(React.Fragment, null, h(Transcript, { history: session.history }),
            state.ended
              ? h('div', { className: 'ending' },
                h('p', { className: 'eyebrow' }, state.ending === 'best' ? 'Best ending' : 'Dismissal'),
                h('h3', null, state.ending === 'best' ? 'In the Emperor’s confidence' : 'Dismissed by the Emperor'),
                h('button', { className: 'primary', type: 'button', disabled: busy, onClick: restart }, 'Begin a new audience'))
              : h('div', { className: 'controls' },
                state.current_dialogue !== 'start' && session.choices.length > 0 &&
                  h('div', { className: 'follow-ups' },
                    h('h3', null, quiz ? 'Choose your answer' : 'Continue the conversation'),
                    h('div', { className: 'options' }, session.choices.map(c => h('button', { key: c.id, type: 'button', disabled: busy, onClick: () => submit(c) },
                        c.label, c.locked && h('small', null, lockHint(c, state.respect)))))),
                h('form', { onSubmit: event => { event.preventDefault(); submit(); } },
                  h('label', { htmlFor: 'question' }, 'Ask your own question'),
                  h('div', { className: 'composer' },
                    h('input', { id: 'question', value: draft, maxLength: 300,
                      placeholder: 'What happened at Austerlitz?', onChange: event => setDraft(event.target.value) }),
                    h('button', { className: 'primary', disabled: busy }, 'Send', h('span', { 'aria-hidden': true }, ' ↗'))))))),
      h('aside', { className: 'topic-panel', 'aria-labelledby': 'topics-title' },
        h('p', { className: 'eyebrow' }, 'Conversation & history'),
        h('h2', { id: 'topics-title' }, 'The archive'),
        h(Explore, { ...explore, session, submit: jumpToAudience }))),
    h('footer', null, 'A dramatised historical conversation', h('span', null, 'Napoleon Bonaparte · 1769–1821')),
    h(Modal, { modal, close: () => setModal(''), session, submit: jumpToAudience, restart, settings: { largeText, toggleText, voice }, explore }));
}

ReactDOM.createRoot(document.getElementById('root')).render(h(App));
