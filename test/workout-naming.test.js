// Every rolled workout gets a name that fits it, no name comes back within 20
// rolls, and a swap that makes the name wrong gives a new one.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, withSeededRandom } from './helpers/seeded-random.js';
import { rollMany, setups, swapCandidates } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const { WorkoutGenerator, generateWorkout, AppState, MOVEMENTS_DB, CLASSICAL_BENCHMARKS } = core;
const { nameFits, nameText } = await import('../src/generator/workout-names.js');

const byId = (id) => MOVEMENTS_DB.find((m) => m.id === id);
const movesOf = (wod) => wod.items.map((it) => it.movement);
const isDeathBy = (wod) => wod.format === 'EMOM' && wod.items.length === 1 && !wod.rounds;
const titleToday = (wod) => WorkoutGenerator.generateName({ ...wod, movements: movesOf(wod) });

for (const setup of ['default', 'bodyweight', 'full']) {
  test(`names fit, and none repeats within 20 rolls, ${setup} gear`, () => {
    const rng = mulberry32(21);
    const equipmentStates = setups(core)[setup];
    let recentNames = [];
    for (let i = 0; i < 700; i++) {
      const duration = ['short', 'medium', 'long'][i % 3];
      const wod = generateWorkout(
        { mode: 'algorithmic', duration, equipmentStates },
        { rng, recentNames }
      );
      if (isDeathBy(wod)) {
        assert.equal(wod.nameId, undefined);
        assert.equal(wod.title, titleToday(wod));
        continue;
      }
      assert.equal(wod.title, nameText(wod.nameId));
      assert.ok(nameFits(wod.nameId, movesOf(wod)), wod.title);
      assert.ok(!recentNames.includes(wod.nameId), `${wod.title} came back`);
      recentNames = [...recentNames, wod.nameId].slice(-20);
    }
  });
}

test('benchmarks keep their names', () => {
  for (const wod of rollMany(core, 'full', 30, 4, { mode: 'benchmark' })) {
    assert.equal(wod.nameId, undefined);
    assert.ok(CLASSICAL_BENCHMARKS.some((b) => b.title === wod.title));
  }
});

test('after a swap the name stays if it fits, otherwise a new one does', () => {
  let kept = 0;
  let renamed = 0;
  withSeededRandom(9, () => {
    for (const [i, wod] of rollMany(core, 'full', 1200, 10).entries()) {
      const options = swapCandidates(core, wod);
      if (options.length === 0 || isDeathBy(wod)) continue;
      const before = wod.nameId;
      wod.items[0].movement = options[i % options.length];
      WorkoutGenerator.renameAfterSwap(wod);
      assert.equal(wod.title, nameText(wod.nameId));
      assert.ok(nameFits(wod.nameId, movesOf(wod)), wod.title);
      if (wod.nameId === before) kept++;
      else {
        renamed++;
        assert.ok(!nameFits(before, movesOf(wod)), `${nameText(before)} still fits`);
      }
    }
  });
  assert.ok(kept > 100 && renamed > 100, `${kept} kept, ${renamed} renamed`);
});

test('a swap avoids recent names', () => {
  const wod = rollMany(core, 'default', 1, 2, { format: 'AMRAP' })[0];
  const only = [byId('pushups')];
  wod.items = [{ ...wod.items[0], movement: only[0] }];
  wod.nameId = 0;
  while (nameFits(wod.nameId, only)) wod.nameId++;
  const fitting = Array.from({ length: 413 }, (_, n) => n).filter((n) => nameFits(n, only));
  const saved = AppState.recentNames;
  AppState.recentNames = fitting.slice(1);
  try {
    WorkoutGenerator.renameAfterSwap(wod);
    assert.equal(wod.nameId, fitting[0]);
  } finally {
    AppState.recentNames = saved;
  }
});

test('a swapped Death By is named after its new move', () => {
  const wod = rollMany(core, 'default', 200, 3, { format: 'EMOM' }).find(isDeathBy);
  const old = wod.title;
  wod.items[0].movement = swapCandidates(core, wod)[0] ?? byId('air_squats');
  WorkoutGenerator.renameAfterSwap(wod);
  assert.equal(wod.nameId, undefined);
  assert.notEqual(wod.title, old);
  assert.equal(wod.title, titleToday(wod));
});

test('benchmarks and workouts from old links keep their title after a swap', () => {
  const benchmark = WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS[0]);
  benchmark.items[0].movement = byId('air_squats');
  WorkoutGenerator.renameAfterSwap(benchmark);
  assert.equal(benchmark.title, CLASSICAL_BENCHMARKS[0].title);

  const old = {
    format: 'AMRAP',
    title: 'IRON BELL PACE',
    minutes: 15,
    items: [{ movement: byId('air_squats') }]
  };
  WorkoutGenerator.renameAfterSwap(old);
  assert.equal(old.title, 'IRON BELL PACE');
  assert.equal(old.nameId, undefined);
});
