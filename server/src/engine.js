const normalise = (text) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const matches = (text, keywords) => keywords.some((word) => normalise(text).includes(` ${word} `));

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
