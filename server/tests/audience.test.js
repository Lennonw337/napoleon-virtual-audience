const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/audience');
const fixtures = require('../src/data/audience/test_cases.json');
for (const c of fixtures.typed_tests) {
  test('typed: ' + JSON.stringify(c.input) + ' at ' + c.starting_respect + ' after ' + c.seen_dialogue, () => {
    const state = { ...engine.begin(), respect: c.starting_respect, seen_dialogue: c.seen_dialogue };
    const result = engine.advance(state, { message: c.input });
    assert.equal(result.matched, c.expected_matched_node);
    assert.equal(result.locked, c.expected_locked);
    assert.equal(result.display, c.expected_display_node);
    assert.equal(result.state.respect, c.expected_respect);
    assert.equal(result.state.ending, c.expected_ending);
    if (result.locked) assert.strictEqual(result.state, state);
  });
}
for (const c of fixtures.choice_tests) {
  test('quiz choice ' + c.choice_index + ' at ' + c.starting_respect, () => {
    const state = { ...engine.begin(), current_dialogue: c.current_dialogue, respect: c.starting_respect,
      rewarded_events: c.rewarded_events ?? [] };
    const result = engine.advance(state, { choiceId: engine.choices(state)[c.choice_index].id });
    assert.equal(result.state.respect, c.expected_respect);
    assert.equal(result.state.current_dialogue, c.expected_node);
  });
}
test('every authored button resolves to the intended destination, including locked variants', () => {
  const seen = engine.entries.map(n => n.id);
  for (const node of engine.entries) {
    for (const respect of [-4, 0, 3, 5]) {
      for (const seen_dialogue of [[], seen]) {
        const state = { ...engine.begin(), current_dialogue: node.id, respect, seen_dialogue };
        engine.choices(state).forEach((c, index) => {
          const result = engine.advance(state, { choiceId: c.id });
          assert.equal(result.matched, node.choices[index].next);
          assert.equal(result.locked, c.locked);
          assert.ok(result.reply);
          if (result.locked) assert.strictEqual(result.state, state);
        });
      }
    }
  }
});
test('locked choices, once-only rewards, exact quiz answers, ranks and terminal states', () => {
  let state = engine.begin();
  const act = data => { const r = engine.advance(state, data); state = r.state; return r; };
  assert.ok(act({ choiceId: 'start:4' }).locked);
  for (const message of ['hello', 'hello', 'quiz', '1804', 'quiz', '1804']) act({ message });
  assert.equal(state.respect, 3);
  assert.equal(state.rank, 'General');
  act({ message: 'Joséphine' });
  assert.ok(state.seen_dialogue.includes('josephine'));
  act({ message: 'civil code' });
  act({ message: 'regrets' });
  assert.equal(state.ending, 'best');
  assert.deepEqual(engine.choices(state), []);
  assert.equal(engine.advance(state, { message: 'hello' }), null);
  state = engine.begin();
  for (let i = 0; i < 3; i++) act({ message: 'you are short' });
  assert.equal(state.ending, 'bad');
  assert.equal(state.mood, 'angry');
});
test('reject out-of-context buttons and match whole words only', () => {
  assert.equal(engine.advance(engine.begin(), { choiceId: 'quiz_crown:0' }), null);
  assert.equal(engine.advance(engine.begin(), { message: 'thistle' }).matched, 'unknown');
});
