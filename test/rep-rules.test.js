// The second set of rep rules (src/generator/rep-rules.js), and that nothing
// changes for a workout that does not ask for it.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { WorkoutGenerator, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = await import(
  '../src/core/index.js'
);
const { REP_RULES, moveClass, deathByStep, roundsForCap } = await import(
  '../src/generator/rep-rules.js'
);

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const TIERS = ['moderate', 'standard', 'high'];
const emom = { durationCategory: 'medium', totalMinutes: 16, rounds: 8 };
const medium3 = { durationCategory: 'medium', totalMinutes: 16, capMinutes: 16, rounds: 3 };
const longChipper = { durationCategory: 'long', totalMinutes: 28, capMinutes: 28, rounds: 1 };
const chipperMoves = ['run', 'burpees', 'bb_deadlifts', 'situps', 'pullups', 'air_squats'];

function reps(id, format, moves, workout, repRules) {
  const roundMovements = moves.map(byId);
  const context = { ...workout, numStations: moves.length, roundMovements, repRules };
  return TIERS.map((intensity) =>
    WorkoutGenerator.calculateDynamicReps(byId(id), format, { ...context, intensity })
  );
}

// Lower, standard and higher intensity.
const CASES = [
  ['EMOM', emom, ['high_knees', 'pushups'], 'high_knees', [30, 40, 50], [30, 40, 50]],
  ['EMOM', emom, ['high_knees', 'pushups'], 'pushups', [12, 15, 18], [12, 16, 20]],
  ['EMOM', emom, ['air_squats', 'pushups'], 'air_squats', [16, 20, 25], [20, 25, 35]],
  ['EMOM', emom, ['double_unders', 'pushups'], 'double_unders', [35, 45, 60], [40, 50, 60]],
  ['EMOM', emom, ['single_unders', 'pushups'], 'single_unders', [60, 75, 95], [50, 65, 80]],
  ['EMOM', emom, ['row_erg_cal', 'pushups'], 'row_erg_cal', [12, 15, 18], [8, 10, 12]],
  ['EMOM', emom, ['bike_erg_cal', 'pushups'], 'bike_erg_cal', [12, 15, 18], [8, 10, 12]],
  [
    'FOR_TIME',
    medium3,
    ['kb_swings', 'bb_thrusters', 'situps'],
    'kb_swings',
    [16, 20, 25],
    [16, 20, 30]
  ],
  [
    'FOR_TIME',
    medium3,
    ['kb_swings', 'bb_thrusters', 'situps'],
    'bb_thrusters',
    [10, 12, 15],
    [8, 10, 12]
  ],
  [
    'FOR_TIME',
    medium3,
    ['kb_swings', 'bb_thrusters', 'situps'],
    'situps',
    [18, 22, 30],
    [35, 40, 60]
  ],
  ['FOR_TIME', longChipper, chipperMoves, 'burpees', [30, 35, 45], [25, 30, 45]],
  ['FOR_TIME', longChipper, chipperMoves, 'pullups', [40, 50, 60], [35, 45, 50]],
  ['FOR_TIME', longChipper, chipperMoves, 'run', [400, 600, 800], [400, 500, 700]]
];

for (const [format, workout, moves, id, rules1, rules2] of CASES) {
  test(`${format} ${workout.rounds} rounds of ${moves.join(' + ')}: ${id}`, () => {
    assert.deepEqual(reps(id, format, moves, workout), rules1, 'no repRules means rules 1');
    assert.deepEqual(reps(id, format, moves, workout, REP_RULES), rules2);
  });
}

test('an easier option for a workout of only hard moves has a count', () => {
  // The options are counted against the workout as it is, with no lighter move in it.
  const moves = ['kb_rack_lunges', 'kb_clean_and_jerk', 'chin_ups', 'pike_pushups'];
  assert.ok(moves.every((id) => moveClass(byId(id)) === 'hard'));
  for (const id of ['pushups', 'table_rows', 'plank', 'run', 'air_squats']) {
    for (const rounds of [2, 3, 4, 5]) {
      const workout = { ...medium3, rounds };
      const rules1 = reps(id, 'FOR_TIME', moves, workout);
      const rules2 = reps(id, 'FOR_TIME', moves, workout, REP_RULES);
      rules2.forEach((n, i) => {
        const floor = id === 'run' ? 0.55 * rules1[i] : 0.7 * rules1[i];
        const max = 2.5 * rules1[i] + 5;
        assert.ok(n >= floor && n <= max, `${n} ${id}, was ${rules1[i]}`);
      });
    }
  }
});

test('holds and calories count the same under both rules when short or AMRAP', () => {
  const moves = ['plank', 'row_erg_cal'];
  const short = { durationCategory: 'short', totalMinutes: 11, capMinutes: 11, rounds: 4 };
  const amrap = { durationCategory: 'long', totalMinutes: 25 };
  for (const id of moves) {
    for (const [format, workout] of [
      ['FOR_TIME', short],
      ['AMRAP', amrap],
      ['INTERVALS', amrap]
    ]) {
      assert.deepEqual(
        reps(id, format, moves, workout, REP_RULES),
        reps(id, format, moves, workout),
        `${format} ${id}`
      );
    }
  }
});

test('run distances scale with repSec under rules 2 across formats', () => {
  const moves = ['run', 'pushups'];
  const emom8 = { durationCategory: 'medium', totalMinutes: 16, rounds: 8 };
  const short = { durationCategory: 'short', totalMinutes: 11, capMinutes: 11, rounds: 4 };
  const amrapLong = { durationCategory: 'long', totalMinutes: 25 };
  assert.deepEqual(reps('run', 'EMOM', moves, emom8, REP_RULES), [75, 100, 150]);
  assert.deepEqual(reps('run', 'FOR_TIME', moves, short, REP_RULES), [100, 150, 200]);
  assert.deepEqual(reps('run', 'AMRAP', moves, amrapLong, REP_RULES), [200, 300, 350]);
  assert.deepEqual(reps('run', 'EMOM', moves, emom8), [150, 200, 250], 'rules 1 unchanged');
});

test('holds and distances grow within their limits', () => {
  const plank = reps('plank', 'FOR_TIME', ['plank', 'pushups'], medium3, REP_RULES);
  assert.ok(Math.max(...plank) <= 90, `${plank}`);
  const run = reps('run', 'FOR_TIME', ['run', 'pushups'], medium3, REP_RULES);
  assert.deepEqual(
    run.map((n) => n % 100),
    [0, 0, 0]
  );
  const baseRun = reps('run', 'AMRAP', ['run', 'pushups'], medium3, REP_RULES);
  assert.ok(run[1] > baseRun[1], `${run[1]} should exceed base ${baseRun[1]}`);
  const row = reps('row_erg_meters', 'FOR_TIME', ['row_erg_meters', 'pushups'], medium3, REP_RULES);
  assert.ok(row[1] > reps('row_erg_meters', 'FOR_TIME', ['row_erg_meters', 'pushups'], medium3)[1]);
});

test('move classes', () => {
  for (const [id, expected] of [
    ['air_squats', 'light'],
    ['high_knees', 'light'],
    ['pushups', 'medium'],
    ['kb_swings', 'medium'],
    ['burpees', 'hard'],
    ['bb_thrusters', 'hard']
  ]) {
    assert.equal(moveClass(byId(id)), expected, id);
  }
  assert.equal(moveClass({ intensity: 1, muscleFocus: ['upper_push'] }), 'medium');
  assert.equal(moveClass({ intensity: 2.4, muscleFocus: [] }), 'hard');
  assert.equal(moveClass({}), 'medium', 'no intensity counts as 1.8');
});

test('Death By steps', () => {
  const steps = (id) => TIERS.map((t) => deathByStep(byId(id), t));
  assert.deepEqual(steps('mountain_climbers'), [4, 5, 6]);
  assert.deepEqual(steps('air_squats'), [2, 3, 4]);
  assert.deepEqual(steps('kb_swings'), [2, 3, 4]);
  assert.deepEqual(steps('wall_balls'), [2, 3, 4]);
  assert.deepEqual(steps('pushups'), [1, 2, 3]);
  assert.deepEqual(steps('burpees'), [1, 1, 2]);
  assert.deepEqual(steps('double_unders'), [null, null, null]);
  assert.deepEqual(steps('row_erg_cal'), [null, null, null]);
});

test('Death By schemes follow the rules they are given', () => {
  const scheme = (id, rules) =>
    WorkoutGenerator.getAscendingEmomScheme(byId(id), 'standard', rules);
  assert.equal(scheme('mountain_climbers', REP_RULES), '5, 10, 15, ...');
  assert.equal(scheme('mountain_climbers'), '3, 6, 9, ...');
  assert.equal(scheme('pushups', REP_RULES), '2, 4, 6, ...');
  assert.equal(scheme('pushups'), '1, 2, 3, ...');
  assert.equal(scheme('row_erg_cal', REP_RULES), scheme('row_erg_cal'));
});

test('rounds fill about 40% of the cap, between 3 and 8', () => {
  const rounds = (moves, minutes, durationCategory) =>
    roundsForCap(WorkoutGenerator, moves.map(byId), {
      durationCategory,
      totalMinutes: minutes,
      capMinutes: minutes
    });
  assert.equal(rounds(['air_squats', 'pushups', 'situps'], 28, 'long'), 8);
  assert.equal(rounds(['burpees', 'bb_thrusters', 'run'], 11, 'short'), 4);
});

test('the advice on rotating EMOMs depends on the rules', () => {
  const advice = (repRules) =>
    WorkoutGenerator.buildAlgorithmicWodMetadata({
      format: 'EMOM',
      minutes: 16,
      rounds: 8,
      movements: [byId('air_squats'), byId('pushups')],
      repRules
    }).stimulus;
  assert.equal(
    advice(REP_RULES),
    'Harder moves get fewer reps, so every minute leaves time to breathe before the next station.'
  );
  assert.match(advice(), /^Target ~40–50 seconds/);
});

test('a workout keeps its rules when its intensity changes', () => {
  const build = (repRules) => {
    const movements = [byId('burpees'), byId('air_squats')];
    const wod = {
      format: 'EMOM',
      minutes: 16,
      rounds: 8,
      durationCategory: 'medium',
      intensity: 'standard',
      repRules,
      items: movements.map((movement) => ({ movement, customScheme: null }))
    };
    return WorkoutGenerator.rescaleWodIntensity(wod, 'high').items[0].repsDisplay;
  };
  assert.match(build(REP_RULES), /^12 /);
  assert.match(build(undefined), /^14 /);
});

test('a Death By keeps its rules when its intensity changes', () => {
  const build = (repRules) =>
    WorkoutGenerator.rescaleWodIntensity(
      {
        format: 'EMOM',
        minutes: 20,
        rounds: 0,
        durationCategory: 'medium',
        intensity: 'standard',
        repRules,
        items: [{ movement: byId('mountain_climbers'), customScheme: '5, 10, 15, ...' }]
      },
      'high'
    ).items[0].customScheme;
  assert.equal(build(REP_RULES), '6, 12, 18, ...');
  assert.equal(build(undefined), '4, 8, 12, ...');
});

test('benchmarks never use rules 2', () => {
  for (const bm of CLASSICAL_BENCHMARKS) {
    assert.equal(WorkoutGenerator.formatBenchmarkWod(bm).repRules, undefined);
  }
});
