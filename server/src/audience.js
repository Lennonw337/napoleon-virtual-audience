/**
 * @file Rule-based conversation engine. Loads the authored JSON dialogue, checks its
 * links at start-up, then matches input to replies using keywords and respect.
 *
 * @typedef {object} AudienceState
 * @property {number} respect Score from -5 to 5.
 * @property {string} current_dialogue ID of the dialogue now shown.
 * @property {string[]} seen_dialogue IDs already visited.
 * @property {string[]} rewarded_events One-time respect awards already given.
 * @property {string} rank Napoleon's rank for the user.
 * @property {string} mood Napoleon's mood.
 * @property {?string} ending Ending reached, if any.
 * @property {boolean} ended Whether the audience is over.
 */

const config = require('./data/audience/conversation_config.json');
const entries = config.dialogue_files.flatMap(file => require('./data/audience/' + file).dialogue);
const sources = require('./data/audience/references.json').sources;
const timelineEntries = require('./data/timeline.json');
const timelineNodes = new Map(timelineEntries.map(event => ['timeline:' + event.node, event]));
const nodes = new Map(entries.map(node => [node.id, node]));
if (nodes.size !== entries.length) throw new Error('Duplicate dialogue ID');
for (const node of entries) {
  for (const id of [...node.required_dialogue, ...node.choices.map(choice => choice.next)]) {
    if (!nodes.has(id)) throw new Error('Unknown dialogue ID: ' + id);
  }
}

for (const event of timelineEntries) {
  if (!nodes.has(event.node)) throw new Error('Unknown timeline entry: ' + event.node);
}

/** Lowercases text and removes accents and punctuation so phrases can be compared. */
const normalise = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** All keywords, ordered by priority, then longest phrase, then dialogue ID. */
const phrases = entries.flatMap(node => node.keywords.map(keyword => ({ node, phrase: normalise(keyword) })))
  .sort((a, b) => b.node.priority - a.node.priority ||
    b.phrase.split(' ').length - a.phrase.split(' ').length ||
    b.phrase.length - a.phrase.length || a.node.id.localeCompare(b.node.id));
/** Returns the respect band (rank and tone) that contains a score. */
const band = score => config.respect.bands.find(b => b.min <= score && score <= b.max);
/** Checks whether a topic still needs more respect or an earlier topic. */
const locked = (node, state) => state.respect < node.minimum_respect ||
  node.required_dialogue.some(id => !state.seen_dialogue.includes(id));
/**
 * Creates the state for a new audience.
 * @returns {AudienceState}
 */
const begin = () => ({ ...structuredClone(config.initial_state), seen_dialogue: ['start'],
  rank: band(config.respect.initial).rank, mood: nodes.get('start').mood, ending: null });
const current = state => nodes.get(state.current_dialogue);
/** Returns the current dialogue's response in the tone for the user's respect. */
const reply = state => current(state).response[band(state.respect).tone];
const choiceKey = (node, index) => node.id + ':' + index;
/**
 * Describes whether a topic is open, what it requires and whether it was visited.
 * @param {object} target Dialogue node.
 * @param {AudienceState} state
 * @returns {{locked: boolean, minimum: number, requires: string[], visited: boolean}}
 */
function describeTarget(target, state) {
  return {
    locked: locked(target, state), minimum: target.minimum_respect,
    requires: target.required_dialogue.filter(id => !state.seen_dialogue.includes(id))
      .map(id => nodes.get(id).question),
    visited: state.seen_dialogue.includes(target.id),
  };
}
/**
 * Lists a node's choices with IDs and lock details for the client.
 * @param {object} node Dialogue node.
 * @param {AudienceState} state
 * @param {function(object, number): string} identify Creates each choice ID.
 * @returns {object[]}
 */
function describeChoices(node, state, identify) {
  return node.choices.map((choice, index) => ({
    id: identify(node, index), label: choice.text, ...describeTarget(nodes.get(choice.next), state),
  }));
}
const menu = nodes.get(config.routing.start);
const chapterKey = (_, index) => 'chapter:' + index;
/** Follow-up choices for the current dialogue; empty once the audience ends. */
const choices = state => state.ended ? [] : describeChoices(current(state), state, choiceKey);
/** Main topics from the opening menu. */
const chapters = state => describeChoices(menu, state, chapterKey);
/** Timeline events with their lock details. */
const timeline = state => timelineEntries.map(({ node, ...event }) => ({
  id: 'timeline:' + node, ...event, ...describeTarget(nodes.get(node), state),
}));

/**
 * Applies one turn without changing the state passed in. Input is matched as a
 * choice or timeline event, then as a keyword phrase, then as a fallback.
 * @param {AudienceState} state
 * @param {{message?: string, choiceId?: string}} input
 * @returns {?object} The reply, its details and the next state, or null if the
 *   audience has ended or the choice is unavailable.
 */
function advance(state, { message, choiceId }) {
  if (state.ended) return null;
  const event = timelineNodes.get(choiceId);
  const fromMenu = choiceId?.startsWith('chapter:');
  const node = fromMenu ? menu : current(state);
  const identify = fromMenu ? chapterKey : choiceKey;
  const text = normalise(message ?? '');
  let index = -1;
  if (choiceId !== undefined && !event) {
    index = node.choices.findIndex((_, i) => identify(node, i) === choiceId);
    if (index < 0) return null;
  } else if (message !== undefined && text) {
    // Exact written choices behave like buttons. Other text uses the authored
    // phrase priorities. A quiz answer is valid only while its question is open.
    index = node.choices.findIndex(c => normalise(c.text) === text);
  }
  const choice = node.choices[index];
  const match = event ? nodes.get(event.node) : choice ? nodes.get(choice.next)
    : phrases.find(p => (' ' + text + ' ').includes(' ' + p.phrase + ' '))?.node;
  const target = match ?? nodes.get(text ? config.routing.fallback : config.routing.empty_fallback);
  const userText = message ?? choice?.text ?? target.question;
  const meta = { userText, matched: target.id, display: target.id, speaker: target.speaker, locked: false };
  if (locked(target, state)) return { ...meta, state, reply: target.locked_response, locked: true };
  const next = structuredClone(state);
  /** Adds an event's respect change, giving one-time rewards only once. */
  function award(event, key) {
    if (!event) return;
    if (event.respect_change > 0 && event.respect_change_once) {
      if (next.rewarded_events.includes(key)) return;
      next.rewarded_events.push(key);
    }
    next.respect += event.respect_change;
  }
  award(choice, 'choice:' + node.id + ':' + index);
  award(target, 'node:' + target.id);
  next.respect = Math.min(config.respect.maximum, Math.max(config.respect.minimum, next.respect));
  const shown = next.respect === config.respect.minimum ? nodes.get(config.routing.bad_ending) : target;
  next.current_dialogue = shown.id;
  next.seen_dialogue = [...new Set([...next.seen_dialogue, target.id, shown.id])];
  next.rank = band(next.respect).rank;
  next.mood = shown.mood;
  next.ending = shown.ending;
  next.ended = Boolean(shown.ending);
  return { ...meta, state: next, display: shown.id, speaker: shown.speaker, reply: reply(next), tone: band(next.respect).tone,
    sources: sources.filter(source => shown.source_ids.includes(source.id)).map(({ title, url }) => ({ title, url })) };
}
/** Returns the narration tone for the current respect score. */
const tone = state => band(state.respect).tone;
module.exports = { begin, tone, choices, chapters, timeline, advance, reply, entries, sources };
