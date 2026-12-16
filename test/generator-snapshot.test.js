// Saved generator output: guards the planned generator refactor.
// With Math.random seeded, every case below must produce exactly the stored
// workout. Update intentionally with: npm run test:update-snapshots
import './setup-globals.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { withSeededRandom } from './helpers/seeded-random.js';
import { jsonSnapshot } from './helpers/snapshot.js';

const { WorkoutGenerator, AppState, DEFAULT_EQUIPMENT_STATES, EQUIPMENT_CATALOG } = await import(
  '../src/core/index.js'
);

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

function roll(c, seed) {
  return withSeededRandom(seed, () => {
    resetState(c);
    const wods = [];
    for (let i = 0; i < (c.rolls ?? 1); i++) {
      const wod = WorkoutGenerator.generate();
      AppState.currentWod = wod;
      wods.push(serialize(wod));
    }
    return wods;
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
    const first = roll(c, seed);
    assert.deepStrictEqual(
      roll(c, seed),
      first,
      'same seed must give the same workout (no hidden state)'
    );
    for (const wod of first) assert.ok(wod.items.length > 0, 'workout has at least one movement');
    snap.check(caseName(c), first);
  });
});
