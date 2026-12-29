// Undo: a row goes back to its movement, with the other rows' reps and the name. The swaps of
// other rows and the intensity stay.
import './setup-globals.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { rollMany, swapCandidates } from './helpers/structure.js';

// lit-html reads `document` when it loads, so the DOM must exist before the import.
const window = new Window({ url: 'http://localhost/' });
globalThis.window = window;
globalThis.document = window.document;

const core = await import('../src/core/index.js');
const { CLASSICAL_BENCHMARKS, WorkoutGenerator } = core;
const { nameFits } = await import('../src/generator/workout-names.js');
const { createSwapHistory } = await import('../src/ui/swap-history.js');

const structure = (wod) => ({
  title: wod.title,
  nameId: wod.nameId,
  prescriptionHeader: wod.prescriptionHeader,
  badgeFormat: wod.badgeFormat,
  intensity: wod.intensity,
  keys: Object.keys(wod).sort(),
  items: wod.items.map((it) => ({
    id: it.movement.id,
    reps: it.repsDisplay,
    scheme: it.customScheme,
    text: it.prescriptionText,
    label: it.benchmarkCustomLabel
  }))
});

const cindy = () =>
  WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === 'cindy'));
/** The same workout each time: the first of the seeded rolls that `fits`. */
const rolled = (intensity, format, fits) =>
  rollMany(core, 'full', 300, 5, { format, intensity }).find(
    (wod) => fits(wod) && swapCandidates(core, wod).length > 0
  );
const amrap = (tier) => rolled(tier, 'AMRAP', (wod) => wod.items.length > 1);
const deathBy = (tier) => rolled(tier, 'EMOM', (wod) => WorkoutGenerator.isDeathBy(wod));
const descendingCouplet = (tier) => rolled(tier, 'FOR_TIME', (wod) => wod.isDescendingCouplet);

let history;
beforeEach(() => {
  history = createSwapHistory();
});

const movementOf = (id) => core.MOVEMENTS_DB.find((m) => m.id === id);
const swapTo = (wod, idx, id, swaps = history) =>
  swaps.swap(wod, idx, { movement: movementOf(id) });
/** Swap row `idx` to the first movement that fits there. */
const swap = (wod, idx) =>
  swapTo(wod, idx, swapCandidates(core, { ...wod, items: wod.items.slice(idx) })[0].id);

test('undo puts back the movement, the other rows and the name', () => {
  const wod = cindy();
  const before = structure(wod);
  const same = wod;
  swapTo(wod, 0, 'bar_inverted_rows');
  assert.notDeepEqual(structure(wod), before);
  assert.equal(history.undo(wod, 0), true);
  assert.equal(wod, same);
  assert.deepEqual(structure(wod), before);
  assert.equal(history.has(0), false);
});

test('undo takes away what was added to the workout since', () => {
  const wod = amrap('standard');
  const before = structure(wod);
  swap(wod, 0);
  wod.addedBySwap = true;
  delete wod.title;
  history.undo(wod, 0);
  assert.deepEqual(structure(wod), before);
});

test('a row goes back one swap at a time', () => {
  const wod = cindy();
  const start = structure(wod);
  swapTo(wod, 0, 'bar_inverted_rows');
  const between = structure(wod);
  swapTo(wod, 0, 'chin_ups');
  history.undo(wod, 0);
  assert.deepEqual(structure(wod), between);
  assert.equal(history.has(0), true);
  history.undo(wod, 0);
  assert.deepEqual(structure(wod), start);
  assert.equal(history.undo(wod, 0), false);
  assert.deepEqual(structure(wod), start);
});

for (const [first, second] of [
  [0, 1],
  [1, 0]
]) {
  test(`each row has its own undo: ${first}, then ${second}`, () => {
    const wod = cindy();
    const start = structure(wod);
    swap(wod, 0);
    swap(wod, 1);
    const only = cindy();
    swapTo(only, second, wod.items[second].movement.id, createSwapHistory());

    history.undo(wod, first);
    assert.deepEqual(structure(wod), structure(only));
    assert.deepEqual([history.has(first), history.has(second)], [false, true]);
    history.undo(wod, second);
    assert.deepEqual(structure(wod), start);
  });
}

test('undo of an older swap keeps an intensity picked between the two', () => {
  const make = () => descendingCouplet('standard');
  const wod = make();
  swap(wod, 0);
  WorkoutGenerator.rescaleWodIntensity(wod, 'high');
  swap(wod, 1);
  const only = make();
  WorkoutGenerator.rescaleWodIntensity(only, 'high');
  swapTo(only, 1, wod.items[1].movement.id, createSwapHistory());

  history.undo(wod, 0);
  assert.equal(wod.intensity, 'high');
  assert.deepEqual(structure(wod).items, structure(only).items);
});

test('undo of an older swap picks no new name when the shown one fits', () => {
  // The names are random: go through many workouts to meet a second swap that renames.
  let renamed = 0;
  for (const wod of rollMany(core, 'full', 300, 5, { format: 'AMRAP' })) {
    if (wod.isBenchmark || wod.items.length < 2) continue;
    if (swapCandidates(core, wod).length === 0) continue;
    if (swapCandidates(core, { ...wod, items: wod.items.slice(1) }).length === 0) continue;
    history.clear();
    const start = wod.nameId;
    swap(wod, 0);
    if (wod.nameId !== start) continue;
    swap(wod, 1);
    const shown = wod.nameId;
    if (shown === start) continue;
    const old = wod.items.map((item) => item.movement);
    history.undo(wod, 0);
    const now = wod.items.map((item) => item.movement);
    assert.notDeepEqual(now, old);
    if (wod.nameId === start || !nameFits(shown, now)) continue;
    renamed += 1;
    assert.equal(wod.nameId, shown);
  }
  assert.ok(renamed > 0, 'the case was met');
});

test('clear forgets the swaps', () => {
  const wod = cindy();
  swap(wod, 0);
  history.clear();
  assert.equal(history.has(0), false);
  assert.equal(history.undo(wod, 0), false);
});

for (const make of [amrap, deathBy, descendingCouplet]) {
  test(`${make.name}: an intensity picked after the swap stays`, () => {
    const wod = make('standard');
    const expected = make('standard');
    WorkoutGenerator.rescaleWodIntensity(expected, 'high');
    swap(wod, 0);
    WorkoutGenerator.rescaleWodIntensity(wod, 'high');
    history.undo(wod, 0);
    assert.deepEqual(structure(wod), structure(expected));
  });
}
