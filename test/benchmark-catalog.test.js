// Every movement a classical benchmark names must exist in the movement catalog.
// formatBenchmarkWod throws on an unknown id (it used to silently swap in the
// first movement), so a typo in the data is caught here instead of in the app.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { WorkoutGenerator, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = await import(
  '../src/core/index.js'
);

test('every benchmark references only movements that exist in MOVEMENTS_DB', () => {
  const known = new Set(MOVEMENTS_DB.map((m) => m.id));
  const missing = [];
  for (const bm of CLASSICAL_BENCHMARKS) {
    for (const item of bm.items) {
      if (!known.has(item.movementId)) missing.push(`${bm.id}: ${item.movementId}`);
    }
  }
  assert.deepEqual(missing, [], 'benchmark items naming unknown movement ids');
});

test('every benchmark formats without error', () => {
  for (const bm of CLASSICAL_BENCHMARKS) {
    const wod = WorkoutGenerator.formatBenchmarkWod(bm);
    assert.equal(wod.items.length, bm.items.length, bm.id);
  }
});

test('formatBenchmarkWod throws on an unknown movement instead of falling back', () => {
  const bm = {
    ...CLASSICAL_BENCHMARKS[0],
    items: [{ movementId: 'no_such_movement', reps: 5, label: '5 Nope' }]
  };
  assert.throws(
    () => WorkoutGenerator.formatBenchmarkWod(bm),
    /unknown movement "no_such_movement"/
  );
});
