// Saved generator output: guards generator refactors.
// The pure core (generateWorkout) with a seeded rng must produce exactly the
// stored workout for every case below, and the AppState wrapper
// (WorkoutGenerator.generate with Math.random seeded) must produce the same.
// Update intentionally with: npm run test:update-snapshots
import './setup-globals.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, withSeededRandom } from './helpers/seeded-random.js';
import { jsonSnapshot } from './helpers/snapshot.js';

const {
  WorkoutGenerator,
  generateWorkout,
  AppState,
  DEFAULT_EQUIPMENT_STATES,
  EQUIPMENT_CATALOG,
  MOVEMENTS_DB
} = await import('../src/core/index.js');

const snap = jsonSnapshot(new URL('./__snapshots__/generator.json', import.meta.url));
after(() => snap.finish());

const allGear = (state) =>
  Object.fromEntries(Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [k, state]));
const GEAR = {
  default: { ...DEFAULT_EQUIPMENT_STATES },
  bodyweight: { ...allGear('off'), bodyweight: 'available' },
  full: allGear('available')
};

function resetState({ mode, format, duration, gear = 'default', hard = false }) {
  AppState.equipmentStates = { ...GEAR[gear] };
  AppState.includeHardMovements = hard;
  AppState.initDefaultExclusions();
  AppState.mode = mode;
  AppState.format = format;
  AppState.duration = duration;
  AppState.currentWod = null;
  AppState.recentWorkoutSignatures = [];
  AppState.recentNames = [];
}

// Replace embedded movement objects by their id so the snapshot stays small and
// only changes when the generator's choices change.
function serialize(wod) {
  return JSON.parse(
    JSON.stringify(wod, (key, value) =>
      key !== '' &&
      value &&
      typeof value === 'object' &&
      typeof value.id === 'string' &&
      'poseType' in value
        ? `movement:${value.id}`
        : value
    )
  );
}

// Settings for the pure core, matching what resetState puts in AppState.
function settingsFor({ mode, format, duration, gear = 'default', hard = false }) {
  return {
    mode,
    format,
    duration,
    equipmentStates: { ...GEAR[gear] },
    includeHardMovements: hard,
    excludedMovements: hard
      ? []
      : MOVEMENTS_DB.filter((m) => m.difficulty === 'hard').map((m) => m.id)
  };
}

// Same history rule as AppState.addRecentWorkout, without storage.
function recordRecent(list, sig) {
  return [...list.filter((s) => s !== sig), sig].slice(-25);
}

// Pure core: seeded rng passed in, history threaded through by hand.
function roll(c, seed) {
  const rng = mulberry32(seed);
  const settings = settingsFor(c);
  let recentWorkouts = [];
  let recentNames = [];
  let currentWod = null;
  const wods = [];
  for (let i = 0; i < (c.rolls ?? 1); i++) {
    const wod = generateWorkout(settings, { rng, recentWorkouts, recentNames, currentWod });
    if (wod.nameId !== undefined) recentNames = [...recentNames, wod.nameId];
    recentWorkouts = recordRecent(recentWorkouts, WorkoutGenerator.getWodSignature(wod));
    currentWod = wod;
    wods.push(serialize(wod));
  }
  return { wods, recentWorkouts };
}

// AppState wrapper, the old way: Math.random stubbed globally. generate() no
// longer records history; UI.displayWod does (and skips the empty placeholder),
// so the loop repeats that single record step and counts storage writes.
function rollViaWrapper(c, seed) {
  return withSeededRandom(seed, () => {
    resetState(c);
    const wods = [];
    const writes = [];
    const realSetItem = localStorage.setItem;
    localStorage.setItem = (...args) => {
      writes.push(args[0]);
      return realSetItem.apply(localStorage, args);
    };
    try {
      for (let i = 0; i < (c.rolls ?? 1); i++) {
        const before = writes.length;
        const wod = WorkoutGenerator.generate();
        assert.equal(writes.length, before, 'generate() itself must not write storage');
        AppState.currentWod = wod;
        // displayWod's record step.
        const sig = WorkoutGenerator.getWodSignature(wod);
        if (sig && sig !== 'AMRAP:') AppState.addRecentWorkout(sig, wod.nameId);
        assert.equal(writes.length - before, 1, 'one roll writes localStorage exactly once');
        wods.push(serialize(wod));
      }
    } finally {
      localStorage.setItem = realSetItem;
    }
    return { wods, recentWorkouts: [...AppState.recentWorkoutSignatures] };
  });
}

const CASES = [];
for (const mode of ['smart', 'algorithmic', 'benchmark']) {
  for (const format of ['ANY', 'AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS']) {
    for (const duration of ['short', 'medium', 'long']) {
      CASES.push({ mode, format, duration });
    }
  }
}
CASES.push(
  { mode: 'algorithmic', format: 'ANY', duration: 'medium', gear: 'bodyweight' },
  { mode: 'algorithmic', format: 'FOR_TIME', duration: 'long', gear: 'full', hard: true },
  { mode: 'algorithmic', format: 'EMOM', duration: 'short', gear: 'full' },
  { mode: 'smart', format: 'ANY', duration: 'long', gear: 'full', hard: true },
  { mode: 'benchmark', format: 'ANY', duration: 'medium', gear: 'full', hard: true },
  // Consecutive rolls exercise the recent-history de-duplication.
  { mode: 'smart', format: 'ANY', duration: 'medium', rolls: 4 },
  { mode: 'benchmark', format: 'ANY', duration: 'short', gear: 'bodyweight', rolls: 4 }
);

const caseName = (c) =>
  [
    c.mode,
    c.format,
    c.duration,
    c.gear ?? 'default',
    c.hard ? 'hard' : '',
    c.rolls ? `x${c.rolls}` : ''
  ]
    .filter(Boolean)
    .join('/');

test('equipment catalog keys match default states (sanity for GEAR presets)', () => {
  assert.deepEqual(
    Object.keys(DEFAULT_EQUIPMENT_STATES).sort(),
    EQUIPMENT_CATALOG.map((e) => e.id).sort()
  );
});

CASES.forEach((c, i) => {
  test(`generator snapshot: ${caseName(c)}`, () => {
    const seed = 1000 + i;
    const first = roll(c, seed).wods;
    assert.deepStrictEqual(
      roll(c, seed).wods,
      first,
      'same seed must give the same workout (no hidden state)'
    );
    for (const wod of first) assert.ok(wod.items.length > 0, 'workout has at least one movement');
    snap.check(caseName(c), first);
  });

  test(`generator wrapper matches pure core: ${caseName(c)}`, () => {
    const seed = 1000 + i;
    assert.deepStrictEqual(
      rollViaWrapper(c, seed),
      roll(c, seed),
      "WorkoutGenerator.generate() plus displayWod's record step must match generateWorkout()"
    );
  });
});
