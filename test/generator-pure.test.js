// generateWorkout() is a pure function of its arguments: it reads no global
// state, writes nothing, does not touch Math.random or localStorage, and does
// not mutate its (deep-frozen) inputs.
import './setup-globals.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from './helpers/seeded-random.js';

const {
  WorkoutGenerator,
  generateWorkout,
  AppState,
  DEFAULT_EQUIPMENT_STATES,
  MOVEMENTS_DB,
  CLASSICAL_BENCHMARKS
} = await import('../src/core/index.js');

function deepFreeze(value, seen = new Set()) {
  if (value === null || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) deepFreeze(value[key], seen);
  return Object.freeze(value);
}

// Freeze the shared catalogs for this test process: any write to a movement or
// benchmark during generation now throws (ES modules run in strict mode).
deepFreeze(MOVEMENTS_DB);
deepFreeze(CLASSICAL_BENCHMARKS);

const allGear = (state) =>
  Object.fromEntries(Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [k, state]));
const HARD_IDS = MOVEMENTS_DB.filter((m) => m.difficulty === 'hard').map((m) => m.id);

const settings = (overrides = {}) =>
  deepFreeze({
    mode: 'smart',
    format: 'ANY',
    duration: 'medium',
    equipmentStates: { ...DEFAULT_EQUIPMENT_STATES },
    excludedMovements: HARD_IDS,
    includeHardMovements: false,
    ...overrides
  });

const MATRIX = [];
for (const mode of ['smart', 'algorithmic', 'benchmark']) {
  for (const format of ['ANY', 'AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS']) {
    for (const duration of ['short', 'medium', 'long']) {
      MATRIX.push(settings({ mode, format, duration }));
    }
  }
}
MATRIX.push(
  settings({
    equipmentStates: allGear('available'),
    includeHardMovements: true,
    excludedMovements: []
  }),
  settings({
    mode: 'algorithmic',
    equipmentStates: { ...allGear('off'), bodyweight: 'available' }
  }),
  settings({ mode: 'algorithmic', activeDiffFilter: 'easy' })
);

// Roll a few workouts in a row, feeding each one back as history and as the
// workout on screen, so the dedupe and LRU branches see frozen inputs too.
function rollSequence(s, seed, rolls = 6) {
  const rng = mulberry32(seed);
  let recentWorkouts = deepFreeze([]);
  let currentWod = null;
  const out = [];
  for (let i = 0; i < rolls; i++) {
    const wod = generateWorkout(s, { rng, recentWorkouts, currentWod });
    const sig = WorkoutGenerator.getWodSignature(wod);
    recentWorkouts = deepFreeze([...recentWorkouts.filter((x) => x !== sig), sig]);
    currentWod = deepFreeze(wod);
    out.push(JSON.stringify(wod));
  }
  return out;
}

// Guard every global the old generator used. Each test checks they stayed put.
let appStateBefore;
let storageCalls;
let originalStorage;
let originalRandom;

const appStateView = () =>
  JSON.stringify({
    mode: AppState.mode,
    format: AppState.format,
    duration: AppState.duration,
    equipmentStates: AppState.equipmentStates,
    excludedMovements: [...AppState.excludedMovements],
    includeHardMovements: AppState.includeHardMovements,
    activeDiffFilter: AppState.activeDiffFilter,
    currentWod: AppState.currentWod,
    recentWorkoutSignatures: AppState.recentWorkoutSignatures,
    recentNames: AppState.recentNames
  });

beforeEach(() => {
  // Put AppState somewhere very different from the settings under test: if the
  // core read it, results would change (all gear off = empty pool).
  AppState.mode = 'benchmark';
  AppState.format = 'EMOM';
  AppState.duration = 'long';
  AppState.equipmentStates = allGear('off');
  AppState.excludedMovements = new Set(MOVEMENTS_DB.map((m) => m.id));
  AppState.currentWod = null;
  AppState.recentWorkoutSignatures = ['sentinel'];
  appStateBefore = appStateView();

  storageCalls = [];
  originalStorage = globalThis.localStorage;
  globalThis.localStorage = new Proxy(
    {},
    {
      get: (_t, key) => {
        storageCalls.push(String(key));
        return () => null;
      }
    }
  );
  originalRandom = Math.random;
  Math.random = () => {
    throw new Error('generateWorkout must use deps.rng, not Math.random');
  };
});

afterEach(() => {
  Math.random = originalRandom;
  globalThis.localStorage = originalStorage;
  assert.equal(appStateView(), appStateBefore, 'AppState must be untouched');
  assert.deepEqual(storageCalls, [], 'localStorage must be untouched');
});

test('same inputs give the same workouts, across every mode/format/duration', () => {
  MATRIX.forEach((s, i) => {
    const first = rollSequence(s, 7000 + i);
    assert.deepEqual(rollSequence(s, 7000 + i), first, JSON.stringify(s));
  });
});

test('result does not depend on AppState', () => {
  const s = settings({ mode: 'algorithmic', format: 'AMRAP', duration: 'short' });
  const withOddAppState = rollSequence(s, 42);
  AppState.equipmentStates = { ...DEFAULT_EQUIPMENT_STATES };
  AppState.excludedMovements = new Set(HARD_IDS);
  AppState.mode = 'algorithmic';
  appStateBefore = appStateView();
  assert.deepEqual(rollSequence(s, 42), withOddAppState);
});

test('different seeds can give different workouts (rng is actually used)', () => {
  const s = settings({ mode: 'algorithmic' });
  const seen = new Set();
  for (let seed = 0; seed < 20; seed++) seen.add(rollSequence(s, seed, 1)[0]);
  assert.ok(seen.size > 1);
});

test('a single-benchmark catalog in benchmark mode works with frozen input', () => {
  const s = settings({
    mode: 'benchmark',
    equipmentStates: allGear('available'),
    excludedMovements: []
  });
  const benchmarks = deepFreeze([CLASSICAL_BENCHMARKS[0]]);
  const rng = mulberry32(1);
  const first = generateWorkout(s, { rng, benchmarks });
  const sig = WorkoutGenerator.getWodSignature(first);
  // The only candidate is both on screen and recent: the LRU branch still returns it.
  const again = generateWorkout(s, {
    rng,
    benchmarks,
    currentWod: deepFreeze(first),
    recentWorkouts: deepFreeze([sig])
  });
  assert.equal(WorkoutGenerator.getWodSignature(again), sig);
});

test('empty movement pool returns the placeholder workout', () => {
  const wod = generateWorkout(settings({ equipmentStates: allGear('off') }), {
    rng: mulberry32(1)
  });
  assert.equal(wod.items.length, 0);
  assert.equal(wod.title, 'NO MOVEMENTS ENABLED');
});

test('rng is required', () => {
  assert.throws(() => generateWorkout(settings(), {}), TypeError);
  assert.throws(() => generateWorkout(settings()), TypeError);
});
