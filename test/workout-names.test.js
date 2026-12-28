// The list of workout names (src/data/workout-names.js) and how one is picked.
// Links name a workout by its number in the list, so the list may only grow at
// the end.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mulberry32 } from './helpers/seeded-random.js';

const { MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = await import('../src/core/index.js');
const { WORKOUT_NAMES, RETIRED_NAMES, NAME_RULES } = await import('../src/data/workout-names.js');
const { nameFits, nameText, pickName } = await import('../src/generator/workout-names.js');
const SAVED = JSON.parse(
  fs.readFileSync(new URL('./fixtures/workout-names.json', import.meta.url), 'utf8')
);

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const numbersOf = (names) => names.map((n) => WORKOUT_NAMES.indexOf(n));
const namesFor = (id, kinds = ['move', 'gear']) =>
  NAME_RULES.filter((r) => kinds.includes(r.kind) && r.moves.includes(id)).flatMap((r) => r.names);

test('names are never reordered, changed or removed', () => {
  assert.deepEqual(
    WORKOUT_NAMES.slice(0, SAVED.length),
    SAVED,
    'Shared links store the number of a name. Restore the original order; to stop using a name, ' +
      'add its number to RETIRED_NAMES.'
  );
  assert.equal(
    WORKOUT_NAMES.length,
    SAVED.length,
    'Add new names to the end of test/fixtures/workout-names.json too, so they are frozen.'
  );
  assert.ok(WORKOUT_NAMES.length <= 0xffff, 'links have two bytes for the number');
});

test('names are unique, short and not taken by a benchmark', () => {
  assert.equal(new Set(WORKOUT_NAMES).size, WORKOUT_NAMES.length);
  const benchmarks = new Set(CLASSICAL_BENCHMARKS.map((b) => b.title.toUpperCase()));
  for (const name of WORKOUT_NAMES) {
    assert.ok(name.length > 0 && name.length <= 24, name);
    assert.equal(name, name.trim().toUpperCase());
    assert.ok(!benchmarks.has(name), name);
  }
});

test('every rule uses known moves and names, and every name has a rule', () => {
  const used = new Set();
  for (const rule of NAME_RULES) {
    assert.ok(['move', 'pair', 'gear'].includes(rule.kind));
    assert.equal(rule.kind === 'pair', Array.isArray(rule.with), rule.names[0]);
    for (const id of [...rule.moves, ...(rule.with ?? [])]) assert.ok(byId(id), `${id}?`);
    for (const name of rule.names) {
      assert.ok(WORKOUT_NAMES.includes(name), `${name} is not in WORKOUT_NAMES`);
      used.add(name);
    }
  }
  assert.deepEqual(
    WORKOUT_NAMES.filter((n, i) => !used.has(n) && !RETIRED_NAMES.has(i)),
    []
  );
});

test('every move has at least five names', () => {
  for (const { id } of MOVEMENTS_DB) {
    const inUse = numbersOf(namesFor(id)).filter((n) => !RETIRED_NAMES.has(n));
    assert.ok(
      new Set(inUse).size >= 5,
      `${id} has ${new Set(inUse).size}; add names in src/data/workout-names.js`
    );
  }
});

test('the hardest move decides the name', () => {
  const rng = mulberry32(1);
  const moves = ['air_squats', 'bb_thrusters', 'situps'].map(byId);
  for (let i = 0; i < 500; i++) {
    const id = pickName(moves, { rng });
    const ofThrusters = nameFits(id, [byId('bb_thrusters')]);
    const ofPair = moves.some((m) => m !== moves[1] && nameFits(id, [moves[1], m]));
    assert.ok(ofThrusters || ofPair, nameText(id));
  }
});

test('equally hard moves take turns', () => {
  const rng = mulberry32(2);
  const moves = [
    byId('air_squats'),
    { ...byId('situps'), intensity: byId('air_squats').intensity }
  ];
  const picks = Array.from({ length: 200 }, () => pickName(moves, { rng }));
  assert.ok(picks.some((id) => nameFits(id, [moves[0]]) && !nameFits(id, [moves[1]])));
  assert.ok(picks.some((id) => nameFits(id, [moves[1]]) && !nameFits(id, [moves[0]])));
});

test('pair names are twice as likely as move names, gear names a third as likely', () => {
  const rng = mulberry32(3);
  // MONKEY BUSINESS and BELLS AND PULLEYS pair kettlebell swings with chin-ups.
  const moves = [{ ...byId('kb_swings'), intensity: 5 }, byId('chin_ups')];
  const counts = new Map();
  for (let i = 0; i < 40000; i++) {
    const id = pickName(moves, { rng });
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const average = (names) => {
    const numbers = [...new Set(numbersOf(names))];
    return numbers.reduce((n, id) => n + (counts.get(id) ?? 0), 0) / numbers.length;
  };
  const move = average(namesFor('kb_swings', ['move']));
  const near = (actual, expected) => Math.abs(actual / expected - 1) < 0.15;
  assert.ok(near(average(['MONKEY BUSINESS', 'BELLS AND PULLEYS']), move * 2));
  assert.ok(near(average(namesFor('kb_swings', ['gear'])), move / 3));
});

test('recent names are skipped; then another move decides', () => {
  const rng = mulberry32(4);
  const moves = ['bb_thrusters', 'air_squats'].map(byId);
  const recentNames = WORKOUT_NAMES.map((_, i) => i).filter(
    (id) => nameFits(id, [moves[0]]) || !nameFits(id, [moves[1]])
  );
  for (let i = 0; i < 50; i++) {
    const id = pickName(moves, { rng, recentNames });
    assert.ok(!recentNames.includes(id));
    assert.ok(nameFits(id, [moves[1]]), nameText(id));
  }
});

test('when every name is recent, one is picked anyway', () => {
  const recentNames = WORKOUT_NAMES.map((_, i) => i);
  const id = pickName([byId('pushups')], { rng: mulberry32(5), recentNames });
  assert.ok(nameFits(id, [byId('pushups')]));
});

test('retired names are never picked but keep their text', () => {
  const rng = mulberry32(6);
  const keep = numbersOf(['DOWN TO EARTH'])[0];
  const retired = new Set(WORKOUT_NAMES.map((_, i) => i).filter((i) => i !== keep));
  for (let i = 0; i < 20; i++) assert.equal(pickName([byId('pushups')], { rng, retired }), keep);
  assert.equal(nameText([...retired][0]), WORKOUT_NAMES[0]);
});

test('a move without names gives no name, and unknown numbers have no text', () => {
  assert.equal(pickName([{ id: 'new_move' }], { rng: () => 0 }), null);
  assert.equal(pickName([], { rng: () => 0 }), null);
  for (const bad of [-1, 1.5, WORKOUT_NAMES.length, 65535, null, undefined, '1', 'length']) {
    assert.equal(nameText(bad), null, String(bad));
    assert.equal(nameFits(bad, [byId('pushups')]), false, String(bad));
  }
});

test('a pair name needs both of its moves', () => {
  const id = numbersOf(['MONKEY BUSINESS'])[0];
  assert.equal(nameFits(id, ['kb_swings', 'chin_ups'].map(byId)), true);
  assert.equal(nameFits(id, ['chin_ups', 'air_squats', 'kb_swings'].map(byId)), true);
  assert.equal(nameFits(id, ['kb_swings', 'air_squats'].map(byId)), false);
});
