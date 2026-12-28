// Undo: a swap is taken back with the other rows and the name, and the intensity stays.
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
const { applyLadderMovementToWod } = await import('../src/ui/workout-card.js');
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

const swapTo = (wod, idx, id) => assert.ok(applyLadderMovementToWod(wod, idx, id));

let history;
beforeEach(() => {
  history = createSwapHistory();
});

const swapWithHistory = (wod, idx) => {
  const target = swapCandidates(core, { ...wod, items: wod.items.slice(idx) })[0];
  history.push(wod, idx);
  swapTo(wod, idx, target.id);
};

test('undo puts back the movement, the other rows and the name', () => {
  const wod = cindy();
  const before = structure(wod);
  const same = wod;
  history.push(wod, 0);
  swapTo(wod, 0, 'bar_inverted_rows');
  assert.notDeepEqual(structure(wod), before);
  assert.equal(history.undo(wod), 0);
  assert.equal(wod, same);
  assert.deepEqual(structure(wod), before);
  assert.equal(history.lastRow(), null);
});

test('undo takes away what the swap added to the workout', () => {
  const wod = amrap('standard');
  const before = structure(wod);
  history.push(wod, 0);
  wod.addedBySwap = true;
  delete wod.title;
  history.undo(wod);
  assert.deepEqual(structure(wod), before);
});

test('undo again takes back the swap before it', () => {
  const wod = cindy();
  swapWithHistory(wod, 0);
  const between = structure(wod);
  swapWithHistory(wod, 1);
  assert.equal(history.lastRow(), 1);
  assert.equal(history.undo(wod), 1);
  assert.deepEqual(structure(wod), between);
  assert.equal(history.lastRow(), 0);
  assert.equal(history.undo(wod), 0);
  assert.equal(history.undo(wod), null);
});

test('clear forgets the swaps', () => {
  const wod = cindy();
  swapWithHistory(wod, 0);
  history.clear();
  assert.equal(history.lastRow(), null);
  assert.equal(history.undo(wod), null);
});

for (const make of [amrap, deathBy, descendingCouplet]) {
  test(`${make.name}: an intensity picked after the swap stays`, () => {
    const wod = make('standard');
    const expected = make('standard');
    WorkoutGenerator.rescaleWodIntensity(expected, 'high');
    swapWithHistory(wod, 0);
    WorkoutGenerator.rescaleWodIntensity(wod, 'high');
    history.undo(wod);
    assert.deepEqual(structure(wod), structure(expected));
  });
}
