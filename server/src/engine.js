/** @file Engine for the original group prototype script (napoleon.json). */

/** Lowercases text, removes punctuation and pads it with spaces for whole-word matching. */
const normalise = (text) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** Checks whether text contains any keyword as a whole word or phrase. */
const matches = (text, keywords) => keywords.some((word) => normalise(text).includes(` ${word} `));

/**
 * Checks a prototype script and creates an engine for it.
 * @param {object} script
 * @param {string} script.start ID of the first node.
 * @param {string} script.fallback Reply used when nothing matches.
 * @param {object[]} [script.intents] Keyword replies available from any node.
 * @param {Object<string, object>} script.nodes Dialogue nodes by ID.
 * @returns {{begin: Function, choices: Function, reply: Function, advance: Function}}
 * @throws {Error} If the start node or a linked node is missing.
 */
function createEngine({ start, fallback, intents = [], nodes }) {
  if (!nodes?.[start]) throw new Error('Script needs a valid "start" node');
  for (const node of Object.values(nodes)) {
    for (const choice of node.choices ?? []) {
      if (!nodes[choice.next]) throw new Error(`Unknown node: ${choice.next}`);
    }
  }

  const begin = () => ({ nodeId: start, respect: 0 });
  const choices = ({ nodeId }) => (nodes[nodeId].choices ?? []).map(({ id, label }) => ({ id, label }));
  const reply = ({ nodeId, respect }) => {
    const { variants, reply: text } = nodes[nodeId];
    return (respect > 0 ? variants?.high : respect < 0 ? variants?.low : null) ?? text;
  };

  /**
   * Applies one turn.
   * @param {{nodeId: string, respect: number}} state
   * @param {{choiceId?: string, message?: string}} input
   * @returns {?object} The next state and reply, or null for an unknown choice ID.
   */
  function advance(state, { choiceId, message }) {
    const options = nodes[state.nodeId].choices ?? [];
    const choice = choiceId
      ? options.find((c) => c.id === choiceId)
      : options.find((c) => matches(message, c.keywords ?? []));

    if (choice) {
      const next = { nodeId: choice.next, respect: choice.reset ? 0 : state.respect + (choice.respect ?? 0) };
      return { state: next, userText: message ?? choice.label, reply: reply(next) };
    }
    if (choiceId) return null;
    const intent = intents.find((i) => matches(message, i.keywords));
    return { state, userText: message, reply: intent?.reply ?? fallback };
  }

  return { begin, choices, reply, advance };
}

module.exports = { createEngine };
