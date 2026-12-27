// Moves that need a second kind of gear (`needs`), such as a bench press: they may
// only come up when all of it is there, and their swaps replace what is missing.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from './helpers/seeded-random.js';

const { MOVEMENTS_DB, EQUIPMENT_CATALOG, AppState, gearNames, gearOf, generateWorkout } =
  await import('../src/core/index.js');
const { STORAGE_KEY } = await import('../src/state/app-state.js');
const { SelectionQueries } = await import('../src/state/selection-queries.js');
const { unnamedGear } = await import('../src/ui/labels.js');

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const withGear = (gear) => ({
  ...SelectionQueries,
  movementsDb: MOVEMENTS_DB,
  equipmentStates: { bodyweight: 'available', ...gear },
  excludedMovements: new Set(),
  includeHardMovements: false,
  recentWorkoutSignatures: []
});
const idsOf = (movs) => movs.map((m) => m.id);

test('every second gear is in the catalog and differs from the first', () => {
  const known = new Set(EQUIPMENT_CATALOG.map((e) => e.id));
  for (const m of MOVEMENTS_DB.filter((m) => m.needs)) {
    assert.ok(known.has(m.needs), m.id);
    assert.notEqual(m.needs, m.equipment, m.id);
    assert.notEqual(m.equipment, 'bodyweight', `${m.id}: file it under ${m.needs} instead`);
  }
});

test('a bench press is in the pool only with both a bench and a barbell', () => {
  const inPool = (gear) => idsOf(withGear(gear).getActiveMovementPool()).includes('bb_bench_press');
  assert.equal(inPool({ barbell: 'available' }), false);
  assert.equal(inPool({ bench: 'available' }), false);
  assert.equal(inPool({ barbell: 'available', bench: 'off' }), false);
  assert.equal(inPool({ barbell: 'available', bench: 'optional' }), true);
  assert.equal(inPool({ barbell: 'available', bench: 'available' }), true);
});

test('dumbbell step-ups need a box as well', () => {
  const inPool = (gear) => idsOf(withGear(gear).getActiveMovementPool()).includes('db_step_ups');
  assert.equal(inPool({ dumbbell: 'available' }), false);
  assert.equal(inPool({ dumbbell: 'available', plyo_box: 'available' }), true);
});

test('the weaker of the two decides whether the gear is sure, unsure or missing', () => {
  const state = (barbell, bench) =>
    withGear({ barbell, bench }).getMovementGearState(byId('bb_bench_press'));
  assert.equal(state('available', 'available'), 'available');
  assert.equal(state('optional', 'available'), 'optional');
  assert.equal(state('available', 'optional'), 'optional');
  assert.equal(state('optional', 'off'), 'off');
  assert.equal(state('available', undefined), 'off');
});

test('without a bench, a bench press becomes a floor press with the same weights', () => {
  const swaps = idsOf(
    withGear({ barbell: 'available', bench: 'off' }).resolveAlternativeOptions(
      byId('bb_bench_press')
    )
  );
  assert.ok(swaps.includes('bb_floor_press'), swaps.join());
  assert.ok(!swaps.includes('db_bench_press'));
});

test('without a barbell, a bench press keeps the bench', () => {
  const swaps = idsOf(
    withGear({
      barbell: 'off',
      bench: 'available',
      dumbbell: 'available'
    }).resolveAlternativeOptions(byId('bb_bench_press'))
  );
  assert.ok(swaps.includes('db_bench_press'), swaps.join());
  assert.ok(!swaps.includes('bb_floor_press'));
});

test('a swap for missing dumbbells never needs dumbbells', () => {
  const swaps = withGear({
    dumbbell: 'optional',
    barbell: 'available',
    bench: 'available'
  }).resolveAlternativeOptions(byId('db_floor_press'));
  assert.ok(swaps.length > 0);
  for (const m of swaps) assert.ok(!gearOf(m).includes('dumbbell'), m.id);
});

test('the bench row is the easier bent-over row only when there is a bench', () => {
  const easier = (bench) =>
    withGear({ dumbbell: 'available', bench }).resolveScaleDown(byId('db_renegade_row')).movement
      .id;
  assert.equal(easier('available'), 'db_bench_row');
  assert.equal(easier('off'), 'doorway_towel_rows');
});

test('push-ups get easier on a bench, or on the knees without one', () => {
  const easier = (gear) => withGear(gear).resolveScaleDown(byId('pushups')).movement.id;
  assert.equal(easier({ bench: 'available' }), 'incline_pushups');
  assert.equal(easier({}), 'knee_pushups');
});

test('rolls never contain a move whose gear is off', () => {
  const settings = {
    equipmentStates: { bodyweight: 'available', barbell: 'available', dumbbell: 'available' },
    includeHardMovements: true,
    excludedMovements: [],
    mode: 'algorithmic',
    format: 'ANY',
    duration: 'medium'
  };
  for (let seed = 0; seed < 150; seed++) {
    const wod = generateWorkout(settings, { rng: mulberry32(seed) });
    for (const { movement } of wod.items) {
      for (const id of gearOf(movement)) {
        assert.equal(settings.equipmentStates[id], 'available', `${movement.id} needs ${id}`);
      }
    }
  }
});

test('labels name all the gear, or only what the name leaves out', () => {
  assert.equal(gearNames(byId('db_bench_row')), 'Dumbbells + Bench');
  assert.equal(gearNames(byId('pushups')), 'Bodyweight / Floor');
  assert.equal(unnamedGear(byId('bb_bench_press')), '');
  assert.equal(unnamedGear(byId('db_step_ups')), 'Plyo Box');
  assert.equal(unnamedGear(byId('incline_pushups')), 'Bench');
});

test('a saved Full gym keeps being Full gym and gets the bench; other gear does not', () => {
  const states = Object.fromEntries(
    EQUIPMENT_CATALOG.filter((e) => e.id !== 'bench').map((e) => [e.id, 'available'])
  );
  const loadWith = (prefs) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    AppState.equipmentStates = { bench: 'off' };
    AppState.loadFromStorage();
    return AppState.equipmentStates.bench;
  };
  assert.equal(loadWith({ equipmentStates: states, presetVersion: 2 }), 'available');
  assert.equal(AppState.getActiveEquipmentPreset(), 'full');
  assert.equal(
    loadWith({ equipmentStates: { ...states, ski_erg: 'off' }, presetVersion: 2 }),
    'off'
  );
  assert.equal(loadWith({ equipmentStates: { ...states, bench: 'off' }, presetVersion: 3 }), 'off');
});
