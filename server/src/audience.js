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

const normalise = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const phrases = entries.flatMap(node => node.keywords.map(keyword => ({ node, phrase: normalise(keyword) })))
  .sort((a, b) => b.node.priority - a.node.priority ||
    b.phrase.split(' ').length - a.phrase.split(' ').length ||
    b.phrase.length - a.phrase.length || a.node.id.localeCompare(b.node.id));
const band = score => config.respect.bands.find(b => b.min <= score && score <= b.max);
const locked = (node, state) => state.respect < node.minimum_respect ||
  node.required_dialogue.some(id => !state.seen_dialogue.includes(id));
const begin = () => ({ ...structuredClone(config.initial_state), seen_dialogue: ['start'],
  rank: band(config.respect.initial).rank, mood: nodes.get('start').mood, ending: null });
const current = state => nodes.get(state.current_dialogue);
const reply = state => current(state).response[band(state.respect).tone];
const choiceKey = (node, index) => node.id + ':' + index;
function describeTarget(target, state) {
  return {
    locked: locked(target, state), minimum: target.minimum_respect,
    requires: target.required_dialogue.filter(id => !state.seen_dialogue.includes(id))
      .map(id => nodes.get(id).question),
    visited: state.seen_dialogue.includes(target.id),
  };
}
function describeChoices(node, state, identify) {
  return node.choices.map((choice, index) => ({
    id: identify(node, index), label: choice.text, ...describeTarget(nodes.get(choice.next), state),
  }));
}
const menu = nodes.get(config.routing.start);
const chapterKey = (_, index) => 'chapter:' + index;
const choices = state => state.ended ? [] : describeChoices(current(state), state, choiceKey);
const chapters = state => describeChoices(menu, state, chapterKey);
const timeline = state => timelineEntries.map(({ node, ...event }) => ({
  id: 'timeline:' + node, ...event, ...describeTarget(nodes.get(node), state),
}));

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
const tone = state => band(state.respect).tone;
module.exports = { begin, tone, choices, chapters, timeline, advance, reply, entries, sources };
