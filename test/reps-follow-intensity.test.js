// How many reps a move gets follows from its intensity, by one curve: equally hard
// moves get equal reps and a harder move never gets more (src/generator/rep-rules.js).
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { WorkoutGenerator, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = await import(
  '../src/core/index.js'
);
const { REP_RULES, moveClass, repsPerRound } = await import('../src/generator/rep-rules.js');

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const counted = MOVEMENTS_DB.filter((m) => (m.unit ?? 'reps') === 'reps');
const TIERS = ['moderate', 'standard', 'high'];
const WORKOUTS = [
  ['EMOM', { durationCategory: 'medium', totalMinutes: 16, rounds: 8 }],
  ['EMOM', { durationCategory: 'medium', totalMinutes: 16, rounds: 16, numStations: 2 }],
  ['AMRAP', { durationCategory: 'medium', totalMinutes: 16 }],
  ['FOR_TIME', { durationCategory: 'short', totalMinutes: 11, capMinutes: 11, rounds: 4 }],
  ['FOR_TIME', { durationCategory: 'short', totalMinutes: 11, capMinutes: 11, rounds: 1 }]
];
const count = (mov, format, workout, intensity = 'standard') =>
  WorkoutGenerator.calculateDynamicReps(mov, format, {
    ...workout,
    intensity,
    roundMovements: [mov],
    repRules: REP_RULES
  });
/** Quick enough that an EMOM set needs no cut to leave time to rest. */
const isQuick = (m) => repsPerRound(m) * m.repSec <= 35;

test('one number per move: a round has the same reps in every format', () => {
  const [emom, , amrap, forTime] = WORKOUTS;
  for (const m of counted) {
    const reps = count(m, 'AMRAP', amrap[1]);
    if (isQuick(m)) assert.equal(count(m, ...emom), reps, m.id);
    else assert.ok(count(m, ...emom) <= reps, m.id);
    // A short For Time gets 5% more, which rounding can turn into a whole step (30 to 40).
    const longer = count(m, ...forTime);
    assert.ok(longer >= reps && longer <= Math.max(reps + 2, reps * 1.35), `${m.id}: ${longer}`);
  }
});

test('equal intensity gives equal reps, and more intensity never gives more', () => {
  for (const sides of [true, false]) {
    const moves = counted
      .filter((m) => isQuick(m) && WorkoutGenerator.isUnilateral(m) === sides)
      .sort((a, b) => a.intensity - b.intensity);
    assert.ok(moves.length > 30, `${moves.length} moves`);
    for (const [format, workout] of WORKOUTS) {
      for (const tier of TIERS) {
        moves.slice(1).forEach((m, i) => {
          const easier = moves[i];
          const [a, b] = [easier, m].map((x) => count(x, format, workout, tier));
          const label = `${format} ${tier}: ${a} ${easier.id}, ${b} ${m.id}`;
          // Upper-body moves have a lower limit in a chipper (see RAISE).
          if (workout.rounds === 1 && moveClass(easier) !== moveClass(m)) return;
          if (easier.intensity === m.intensity) assert.equal(a, b, label);
          else assert.ok(a >= b, label);
        });
      }
    }
  }
});

test('reps of well-known moves', () => {
  const [emom, , amrap] = WORKOUTS;
  for (const [id, inEmom, inAmrap] of [
    ['air_squats', 25, 25],
    ['pushups', 16, 16],
    ['knee_pushups', 25, 25],
    ['pullups', 10, 10],
    ['ring_pullups', 10, 10],
    ['burpees', 9, 9],
    ['double_unders', 50, 50],
    ['kb_turkish_getup', 6, 8]
  ]) {
    assert.deepEqual([count(byId(id), ...emom), count(byId(id), ...amrap)], [inEmom, inAmrap], id);
  }
});

test('a slow move fits in the minute', () => {
  for (const mov of counted) {
    const sec = count(mov, ...WORKOUTS[0]) * mov.repSec;
    assert.ok(sec <= 40, `${mov.id} takes ${sec} seconds`);
  }
});

test('swapping a move and swapping back gives the first count again', () => {
  const start = ['pullups', 'air_squats', 'situps'].map((id) => ({
    movement: byId(id),
    customScheme: null
  }));
  for (const [format, rounds] of [
    ['AMRAP', undefined],
    ['EMOM', 5],
    ['FOR_TIME', 4]
  ]) {
    const wod = {
      format,
      rounds,
      minutes: 16,
      durationCategory: 'medium',
      intensity: 'standard',
      repRules: REP_RULES,
      title: 'T',
      items: start.map((it) => ({ ...it }))
    };
    WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
    const before = wod.items.map((it) => it.repsDisplay);
    for (const id of ['table_rows', 'pullups']) {
      const [item] = wod.items;
      item.customScheme = WorkoutGenerator.convertCustomScheme(
        item.movement,
        byId(id),
        format,
        item.customScheme,
        WorkoutGenerator.buildWodContext(wod)
      );
      item.movement = byId(id);
      WorkoutGenerator.refreshWodCollisionFreeMetadata(wod);
    }
    assert.deepEqual(
      wod.items.map((it) => it.repsDisplay),
      before,
      format
    );
  }
});

test('a classic benchmark keeps its count when a move is swapped', () => {
  const wod = WorkoutGenerator.formatBenchmarkWod(
    CLASSICAL_BENCHMARKS.find((b) => b.id === 'cindy')
  );
  const swap = WorkoutGenerator.convertCustomScheme(
    byId('pullups'),
    byId('ring_rows'),
    'AMRAP',
    5,
    WorkoutGenerator.buildWodContext(wod)
  );
  assert.equal(swap, 5);
});

test('intensities put related moves in the right order', () => {
  const i = (id) => byId(id).intensity;
  assert.ok(i('chest_to_bar') > i('ring_pullups'));
  assert.ok(i('single_unders') < i('double_unders'));
  assert.ok(i('double_unders') < i('air_squats'), 'a skip is lighter than a squat');
  assert.ok(i('wall_walks') > i('hspu'), 'a wall walk is more than one press');
});
