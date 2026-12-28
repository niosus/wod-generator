// Scoring a set of moves (src/generator/set-score.js) and picking a good one.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from './helpers/seeded-random.js';

const { generateWorkout, MOVEMENTS_DB, DEFAULT_EQUIPMENT_STATES } = await import(
  '../src/core/index.js'
);
const { scoreSet, bestOrder } = await import('../src/generator/set-score.js');

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const score = (ids, opts) =>
  scoreSet(ids.map(byId), { repeats: true, chipper: false, limitGear: true, ...opts });

test('neighbours that tire the same big muscles cost 3 a pair', () => {
  assert.equal(score(['air_squats', 'pushups', 'situps']), 0);
  assert.equal(score(['air_squats', 'wall_sit', 'pushups']), 3);
});

test('the last and first move clash for a third, when the workout repeats', () => {
  const ids = ['pushups', 'air_squats', 'db_push_press'];
  assert.equal(score(ids), 4);
  assert.equal(score(ids, { repeats: false }), 3);
});

test('two mostly core neighbours cost 2', () => {
  assert.equal(score(['situps', 'plank', 'air_squats'], { repeats: false }), 2 + 0);
});

test('each kind of gear beyond two costs 2, unless the rule is off', () => {
  const ids = ['kb_swings', 'pushups', 'row_erg_cal', 'box_jumps'];
  assert.equal(score(ids), 2);
  assert.equal(score(ids, { limitGear: false }), 0);
  assert.equal(score(['kb_swings', 'pushups', 'row_erg_cal', 'run']), 0, 'running needs no gear');
});

const fake = (over) => ({ equipment: 'bodyweight', muscleFocus: [], intensity: 1, ...over });
const scoreOf = (moves, opts) =>
  scoreSet(moves, { repeats: false, chipper: false, limitGear: true, ...opts });

test('extra weights to load cost 3 on a barbell, 1 on dumbbells and kettlebells', () => {
  const pair = (equipment, a, b) =>
    scoreOf([fake({ equipment, load: a }), fake({ equipment, load: b })]);
  assert.equal(pair('barbell', '43/30 kg', '100/70 kg'), 3);
  assert.equal(pair('barbell', '43/30 kg', '43/30 kg'), 0);
  assert.equal(pair('dumbbell', '10 kg', '20 kg'), 1);
  assert.equal(pair('kettlebell', '16 kg', '24 kg'), 1);
});

test('each hold beyond one costs 2', () => {
  assert.equal(scoreOf([fake({ unit: 'sec' }), fake({ unit: 'sec' }), fake()]), 2);
});

test('a demanding lift late in a chipper costs 0.3', () => {
  const lift = fake({ equipment: 'barbell' });
  const skill = fake({ intensity: 4 });
  const moves = [fake(), fake(), fake(), lift, skill];
  assert.ok(Math.abs(scoreOf(moves, { chipper: true }) - 0.6) < 1e-9);
  assert.equal(scoreOf([lift, skill, fake(), fake(), fake()], { chipper: true }), 0);
  assert.equal(scoreOf(moves), 0, 'only in a chipper');
});

test('the best order separates moves that clash', () => {
  const best = bestOrder(['situps', 'plank', 'air_squats'].map(byId), {
    repeats: true,
    limitGear: true
  });
  assert.deepEqual(
    best.moves.map((m) => m.id),
    ['situps', 'air_squats', 'plank']
  );
  assert.ok(best.score < 1);
});

test('a tiny pool of clashing moves still gives a workout, quickly', () => {
  const quads = ['air_squats', 'wall_sit', 'step_back_lunges'];
  const equipmentStates = Object.fromEntries(
    Object.keys(DEFAULT_EQUIPMENT_STATES).map((k) => [k, k === 'bodyweight' ? 'available' : 'off'])
  );
  const start = performance.now();
  for (const count of [1, 2, 3]) {
    const pool = quads.slice(0, count);
    const excludedMovements = MOVEMENTS_DB.map((m) => m.id).filter((id) => !pool.includes(id));
    for (const format of ['AMRAP', 'EMOM', 'FOR_TIME', 'INTERVALS']) {
      for (const duration of ['short', 'medium', 'long']) {
        const rng = mulberry32(count);
        let currentWod = null;
        for (let i = 0; i < 6; i++) {
          currentWod = generateWorkout(
            { mode: 'algorithmic', format, duration, equipmentStates, excludedMovements },
            { rng, currentWod }
          );
          assert.ok(currentWod.items.length >= 1, `${format} ${duration} from ${pool}`);
          for (const { movement } of currentWod.items) assert.ok(pool.includes(movement.id));
        }
      }
    }
  }
  const ms = performance.now() - start;
  assert.ok(ms < 3000, `216 rolls took ${Math.round(ms)} ms`);
});

test('rolled neighbours hardly ever clash', () => {
  const rng = mulberry32(3);
  let clashes = 0;
  for (let i = 0; i < 300; i++) {
    const wod = generateWorkout(
      { mode: 'algorithmic', equipmentStates: { ...DEFAULT_EQUIPMENT_STATES } },
      { rng }
    );
    const moves = wod.items.map((it) => it.movement);
    if (scoreSet(moves, { repeats: false, limitGear: false }) >= 2) clashes++;
  }
  assert.ok(clashes <= 6, `${clashes} of 300`);
});
