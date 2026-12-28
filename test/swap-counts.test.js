// What a swap offers has to be a fair stand-in: as many reps as the move would get
// in that place, a ladder for a ladder, and the nearest easier move.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repsShown, rollMany } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const { WorkoutGenerator, WorkoutSharing, AppState, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = core;
const { DEFAULT_EQUIPMENT_STATES } = core;
const { WorkoutTimer } = await import('../src/timer/workout-timer.js');
const { REP_RULES } = await import('../src/generator/rep-rules.js');

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const allOptional = Object.fromEntries(
  Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [k, 'optional'])
);
const choices = (item) => [...item.alternativeOptions, ...(item.scaleDown ? [item.scaleDown] : [])];
const choice = (item, id) => choices(item).find((o) => o.movement.id === id);

function withGear(fn) {
  const saved = AppState.equipmentStates;
  AppState.equipmentStates = allOptional;
  const done = () => {
    AppState.equipmentStates = saved;
  };
  try {
    const result = fn();
    if (result instanceof Promise) return result.finally(done);
    done();
    return result;
  } catch (error) {
    done();
    throw error;
  }
}

function build(format, ids, workout) {
  const wod = {
    format,
    minutes: 16,
    durationCategory: 'medium',
    intensity: 'standard',
    repRules: REP_RULES,
    title: 'T',
    ...workout,
    items: ids.map((id) => ({ movement: byId(id), customScheme: null }))
  };
  return withGear(() => WorkoutGenerator.refreshWodCollisionFreeMetadata(wod));
}

function deathBy(id, intensity = 'standard') {
  const wod = build('EMOM', [id], { rounds: 0, intensity });
  return withGear(() => WorkoutGenerator.rescaleWodIntensity(wod, intensity));
}

/** What the card does when a choice is tapped. */
function take(wod, option) {
  const [item] = wod.items;
  item.movement = option.movement;
  item.customScheme = option.repVal;
  delete item.benchmarkCustomLabel;
  return withGear(() => WorkoutGenerator.refreshWodCollisionFreeMetadata(wod));
}

test('ring pull-ups can be swapped for at least as many pull-ups', () => {
  for (const [format, workout] of [
    ['AMRAP', {}],
    ['EMOM', { rounds: 5 }]
  ]) {
    const [item] = build(format, ['ring_pullups', 'air_squats', 'situps'], workout).items;
    // Pull-ups are slightly easier.
    assert.ok([9, 10].includes(Number.parseInt(item.repsDisplay, 10)), item.repsDisplay);
    assert.equal(choice(item, 'pullups').repVal, 10, format);
  }
});

test('a swap offers the count the move would get in that place', () => {
  let checked = 0;
  for (const wod of rollMany(core, 'full', 400, 3)) {
    if (wod.format === 'INTERVALS' || wod.isDescendingCouplet || wod.items.length < 2) continue;
    withGear(() => WorkoutGenerator.refreshWodCollisionFreeMetadata(wod));
    const context = WorkoutGenerator.buildWodContext(wod);
    wod.items.forEach((item, i) => {
      for (const { movement, repVal } of choices(item)) {
        const roundMovements = context.roundMovements.with(i, movement);
        const own = WorkoutGenerator.calculateDynamicReps(movement, wod.format, {
          ...context,
          roundMovements
        });
        assert.equal(repVal, own, `${item.movement.id} -> ${movement.id}`);
        checked++;
      }
    });
  }
  assert.ok(checked > 500);
});

test('every choice in a "Death By" is a ladder', () => {
  for (const mov of MOVEMENTS_DB.filter((m) => ['reps', 'cal'].includes(m.unit ?? 'reps'))) {
    for (const tier of ['moderate', 'standard', 'high']) {
      for (const { repVal, movement } of choices(deathBy(mov.id, tier).items[0])) {
        const [start, second, third] = String(repVal).match(/\d+/g).map(Number);
        const label = `${mov.id} -> ${movement.id}: ${repVal}`;
        assert.match(String(repVal), /^\d+, \d+, \d+, \.\.\.$/, label);
        assert.ok(start > 0 && second > start && third - second === second - start, label);
      }
    }
  }
});

for (const [from, to, ladder] of [
  ['hollow_rocks', 'hollow_hold', '5, 10, 15, ...'],
  ['bike_erg_cal', 'mountain_climbers', '30, 36, 42, ...'],
  ['bike_erg_cal', 'row_erg_cal', '5, 6, 7, ...'],
  ['double_unders', 'run', '20, 40, 60, ...'],
  ['pullups', 'table_rows', '2, 4, 6, ...'],
  ['kb_strict_press', 'bb_strict_press', '1, 2, 3, ...']
]) {
  test(`Death By ${from}: ${to} climbs ${ladder}`, () => {
    assert.equal(choice(deathBy(from).items[0], to).repVal, ladder);
  });
}

const benchmark = (id) =>
  withGear(() =>
    WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === id))
  );

test('the classic Death By Calories offers a run and climbers that climb', () => {
  AppState.equipmentStates = { ...DEFAULT_EQUIPMENT_STATES };
  const [item] = WorkoutGenerator.formatBenchmarkWod(
    CLASSICAL_BENCHMARKS.find((b) => b.id === 'death_by_calories')
  ).items;
  assert.deepEqual(
    item.alternativeOptions.map((o) => o.text),
    ['80, 100, 120, ... m Run (Outdoor / Treadmill)', '30, 36, 42, ... Mountain Climbers']
  );
  AppState.initDefaultExclusions();
});

test('after a swap the heading, the timer and the link follow the new ladder', async () => {
  for (const wod of [deathBy('bike_erg_cal'), benchmark('death_by_calories')]) {
    const [item] = wod.items;
    const context = WorkoutGenerator.buildWodContext(wod);
    const repVal = WorkoutGenerator.convertCustomScheme(
      item.movement,
      byId('run'),
      'EMOM',
      item.customScheme,
      context
    );
    take(wod, { movement: byId('run'), repVal });
    assert.equal(wod.items[0].repsDisplay, '80, 100, 120, ... m');
    assert.equal(wod.prescriptionHeader, 'Ascending EMOM • Min 1 = 80, +20 m/Min Until Failure:');
    assert.deepEqual(WorkoutTimer.buildPlan(wod).ascendingRule, { start: 80, step: 20, unit: 'm' });

    const opened = await WorkoutSharing.decodeWod(await WorkoutSharing.encodeWod(wod));
    assert.deepEqual(repsShown(opened), repsShown(wod));
    assert.equal(opened.prescriptionHeader, wod.prescriptionHeader);
  }
});

test('changing the intensity after such a swap keeps the ladder', () => {
  const wod = deathBy('bike_erg_cal');
  take(wod, choice(wod.items[0], 'mountain_climbers'));
  const at = (tier) =>
    withGear(() => WorkoutGenerator.rescaleWodIntensity(wod, tier)).items[0].customScheme;
  assert.equal(at('high'), '38, 46, 54, ...');
  assert.equal(at('standard'), '30, 36, 42, ...');
});

test('21-15-9 stays a scheme when the swap is held or run', () => {
  const convert = (from, to, scheme) =>
    WorkoutGenerator.convertCustomScheme(byId(from), byId(to), 'FOR_TIME', scheme, {
      intensity: 'standard',
      repRules: REP_RULES
    });
  assert.equal(convert('hollow_rocks', 'hollow_hold', '21 - 15 - 9'), '25s - 20s - 10s');
  assert.equal(convert('bike_erg_cal', 'run', '21-15-9'), '350m-250m-150m');
  assert.equal(convert('pullups', 'table_rows', '21 - 15 - 9'), '21 - 15 - 9');
});

test('close-grip and hand-release push-ups scale to push-ups', () => {
  for (const id of ['diamond_pushups', 'hand_release_pushups']) {
    const [item] = build('AMRAP', [id, 'air_squats'], {}).items;
    assert.equal(item.scaleDown.movement.id, 'pushups');
  }
  const [item] = build('AMRAP', ['hand_release_pushups', 'pushups'], {}).items;
  // `build` has every kind of gear, so the next step down is on the bench.
  assert.equal(item.scaleDown.movement.id, 'incline_pushups');
});

test('"Too hard?" never offers a harder move, whatever else is in the workout', () => {
  const unit = (m) => m.unit ?? 'reps';
  withGear(() => {
    for (const mov of MOVEMENTS_DB) {
      for (const other of MOVEMENTS_DB) {
        const easier = AppState.resolveScaleDown(mov, new Set([mov.id, other.id]))?.movement;
        if (!easier || unit(easier) !== unit(mov)) continue;
        assert.ok(
          easier.intensity <= mov.intensity,
          `${mov.id} -> ${easier.id}, next to ${other.id}`
        );
      }
    }
  });
});

test('commandos scale to shoulder taps, not to a still plank', () => {
  assert.equal(byId('plank_up_downs').scaleDownId, 'plank_shoulder_taps');
});
