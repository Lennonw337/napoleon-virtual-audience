/** @file Archive panel: topic list and timeline. */

const h = React.createElement;
export const chapterNames = ['Childhood', 'Rise to power', 'Campaigns', 'Reforms', 'Joséphine', 'Waterloo', 'Reflections', 'Coronation quiz'];
/** Formats a respect score with a plus or minus sign. */
export const scoreText = score => score > 0 ? '+' + score : String(score).replace('-', '−');
/** Returns the display name for a chapter ID such as `chapter:4`. */
export const chapterName = id => chapterNames[Number(id.split(':').at(-1))];

/**
 * Explains what the user needs to unlock an item.
 * @param {{minimum: number, requires: string[]}} item
 * @param {number} score Current respect.
 * @returns {string}
 */
export function lockHint(item, score) {
  return [
    item.minimum > score ? 'Requires ' + scoreText(item.minimum) + ' respect' : null,
    ...item.requires.map(topic => 'Visit “' + topic + '” first'),
  ].filter(Boolean).join(' · ');
}

/** Topic buttons showing locked and visited states. */
function Chapters({ session, disabled, submit }) {
  return h('nav', { className: 'chapters', 'aria-label': 'Conversation topics' },
    session.chapters.map((chapter, i) => h('button', {
      key: chapter.id, type: 'button', disabled, onClick: () => submit(chapter),
    },
    h('span', { className: 'chapter-mark', 'aria-hidden': true }, chapter.locked ? '◇' : chapter.visited ? '✓' : '·'),
    h('span', null, chapterNames[i] ?? chapter.label,
      chapter.locked && h('small', null, lockHint(chapter, session.state.respect))),
    h('span', { className: 'chapter-arrow', 'aria-hidden': true }, '›'))));
}

/** Timeline of events; selecting one asks Napoleon about it. */
function Timeline({ session, disabled, submit }) {
  return h('ol', { className: 'timeline', 'aria-label': 'Timeline of Napoleon’s life' },
    session.timeline.map(event => h('li', { key: event.id },
      h('button', { type: 'button', disabled, onClick: () => submit(event) },
        h('span', { className: 'year' }, event.year),
        h('span', { className: 'event' }, h('strong', null, event.title),
          h('span', null, event.note),
          event.locked && h('small', null, lockHint(event, session.state.respect)))))));
}

/**
 * Switches between the topic list and the timeline.
 * @param {object} props
 * @param {?object} props.session Current audience.
 * @param {boolean} props.busy Whether a request is running.
 * @param {string} props.view Either `topics` or `timeline`.
 * @param {function(string): void} props.setView
 * @param {function(object): void} props.submit Called with the selected item.
 */
export function Explore({ session, busy, view, setView, submit }) {
  if (!session) return null;
  const disabled = busy || session.state.ended;
  return h(React.Fragment, null,
    h('div', { className: 'view-switch', role: 'group', 'aria-label': 'Explore by' },
      h('button', { type: 'button', 'aria-pressed': view === 'topics', onClick: () => setView('topics') }, 'Topics'),
      h('button', { type: 'button', 'aria-pressed': view === 'timeline', onClick: () => setView('timeline') }, 'Timeline')),
    h('p', { className: 'topic-note' }, view === 'timeline'
      ? 'Select a moment to ask Napoleon about it.' : 'Pick a subject. Some require his trust.'),
    view === 'timeline' ? h(Timeline, { session, disabled, submit }) : h(Chapters, { session, disabled, submit }));
}
