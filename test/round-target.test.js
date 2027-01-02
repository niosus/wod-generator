// For Time workouts with a set number of rounds or sets count towards it, and the last finishes.
import './setup-globals.js';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/core/index.js';
import { rollMany } from './helpers/structure.js';
import { roundTargetOf } from '../src/timer/round-target.js';

const { CLASSICAL_BENCHMARKS, WorkoutGenerator, WorkoutSharing, WorkoutTimer } = core;
const benchmark = (id) =>
  WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((b) => b.id === id));

const ROUNDS = {
  helen: 3,
  barbara: 5,
  kelly: 5,
  eva: 5,
  nancy: 5,
  grettel: 10,
  ingrid: 10,
  dt: 5,
  michael: 3,
  badger: 3,
  hansen: 5,
  loredo: 6,
  rene: 7,
  the_seven: 7,
  holleyman: 30,
  hyrox_erg_sim: 4
};
const SETS = { fran: 3, annie: 5, diane: 3, elizabeth: 3, amanda: 3, jt: 3, josh: 3, jason: 4 };

test('every For Time benchmark has the target its text asks for', () => {
  for (const { id, format } of CLASSICAL_BENCHMARKS) {
    const target = roundTargetOf(benchmark(id));
    const expected =
      format !== 'FOR_TIME'
        ? null
        : ROUNDS[id]
          ? { count: ROUNDS[id], word: 'round' }
          : SETS[id]
            ? { count: SETS[id], word: 'set' }
            : null;
    assert.deepEqual(target && { count: target.count, word: target.word }, expected, id);
  }
});

test('steps are there only when all movements share them', () => {
  assert.deepEqual(roundTargetOf(benchmark('fran')).steps, ['21', '15', '9']);
  for (const id of ['josh', 'jason', 'helen']) {
    assert.equal(roundTargetOf(benchmark(id)).steps, null, id);
  }
});

const forTime = (items, more = {}) => ({
  format: 'FOR_TIME',
  minutes: 10,
  prescriptionHeader: 'For Time:',
  items: items.map((customScheme) => ({ customScheme })),
  ...more
});

test('rep schemes are read with spaces and units, and only when all have as many sets', () => {
  assert.deepEqual(roundTargetOf(forTime(['21 - 15 - 9', '21-15-9'])).steps, ['21', '15', '9']);
  assert.equal(roundTargetOf(forTime(['400m-300m-200m', '21-15-9'])).count, 3);
  assert.equal(roundTargetOf(forTime(['21-15-9', '9-7'])), null);
  assert.equal(roundTargetOf(forTime(['21-15-9', 30])), null);
  assert.equal(roundTargetOf(forTime([])), null);
});

test('other formats and one-pass workouts have no target', () => {
  assert.equal(roundTargetOf(null), null);
  const header = 'For Time (Complete All Reps Before Moving On):';
  assert.equal(roundTargetOf(forTime([30, 30], { rounds: 1, prescriptionHeader: header })), null);
  assert.equal(roundTargetOf(forTime([30], { prescriptionHeader: '1 Rounds For Time:' })), null);
});

test('the target survives a share link', async () => {
  for (const id of ['helen', 'fran', 'jason']) {
    const wod = benchmark(id);
    const shared = await WorkoutSharing.decodeWod(await WorkoutSharing.encodeWod(wod));
    assert.deepEqual(roundTargetOf(shared), roundTargetOf(wod), id);
  }
  const words = new Set();
  for (const duration of ['short', 'medium']) {
    for (const wod of rollMany(core, 'full', 40, 5, { format: 'FOR_TIME', duration })) {
      const target = roundTargetOf(wod);
      const counts = Boolean(wod.isDescendingCouplet) || wod.rounds > 1;
      assert.equal(Boolean(target), counts, wod.prescriptionHeader);
      if (target?.word === 'round') assert.equal(target.count, wod.rounds);
      const shared = await WorkoutSharing.decodeWod(await WorkoutSharing.encodeWod(wod));
      assert.deepEqual(roundTargetOf(shared), target);
      if (target) words.add(target.word);
    }
  }
  assert.deepEqual([...words].sort(), ['round', 'set']);
});

// --- The timer -----------------------------------------------------------------------------

let cues = [];
const snap = () => WorkoutTimer.getSnapshot();
function run(id, rounds = 0, elapsedMs = 60_000) {
  WorkoutTimer.init({ onCue: (cue) => cues.push(cue) });
  WorkoutTimer.setWorkout(benchmark(id));
  WorkoutTimer.restoreState({ elapsedMs, countdownMs: 0, rounds });
  WorkoutTimer.startOrPause();
  cues = [];
  assert.equal(snap().status, 'running');
}
afterEach(() => WorkoutTimer.reset());

test('the last round finishes', () => {
  run('helen');
  assert.equal(snap().roundTarget, 3);
  assert.equal(snap().roundWord, 'round');
  const seen = [];
  for (let i = 0; i < 3; i++) {
    seen.push(snap().isLastRound);
    WorkoutTimer.adjustRounds(1);
    seen.push(snap().rounds, snap().status);
  }
  assert.deepEqual(seen, [false, 1, 'running', false, 2, 'running', true, 3, 'finished']);
  assert.equal(snap().isLastRound, false);
  assert.deepEqual(
    cues.map((c) => c.type),
    ['round', 'round', 'complete']
  );
  assert.equal(snap().phaseLabel, 'Finished');
});

test('a set says its reps while it is done', () => {
  run('fran');
  const seen = [snap().setNow];
  for (let i = 0; i < 3; i++) {
    WorkoutTimer.adjustRounds(1);
    seen.push(snap().setNow);
  }
  assert.deepEqual(seen, ['21', '15', '9', '']);
  assert.equal(snap().roundWord, 'set');
  run('jason');
  assert.equal(snap().setNow, '');
});

test('a count never goes below 0 or past the target', () => {
  run('helen', 1);
  WorkoutTimer.adjustRounds(-5);
  assert.equal(snap().rounds, 0);
  WorkoutTimer.adjustRounds(9);
  assert.equal(snap().rounds, 3);
  assert.equal(snap().status, 'finished');
});

test('paused and completed workouts count nothing', () => {
  run('helen', 1);
  WorkoutTimer.startOrPause();
  WorkoutTimer.adjustRounds(1);
  assert.equal(snap().rounds, 1);
  WorkoutTimer.startOrPause();
  WorkoutTimer.adjustRounds(2);
  WorkoutTimer.adjustRounds(-1);
  assert.equal(snap().rounds, 3);
});

test('the time cap keeps the count, which can be corrected but not completed', () => {
  run('helen', 1, 14 * 60_000 - 1000);
  WorkoutTimer._stepClock(performance.now() + 2000);
  assert.equal(snap().phaseLabel, 'Time cap');
  assert.equal(snap().rounds, 1);
  WorkoutTimer.adjustRounds(5);
  assert.equal(snap().rounds, 2);
  assert.equal(snap().isLastRound, false);
  WorkoutTimer.adjustRounds(-5);
  assert.equal(snap().rounds, 0);
  assert.equal(snap().phaseLabel, 'Time cap');
});

test('finishNow sets the count to the target', () => {
  run('helen', 1);
  WorkoutTimer.finishNow();
  assert.equal(snap().rounds, 3);
});

test('a restored count is at most one below the target', () => {
  WorkoutTimer.setWorkout(benchmark('helen'));
  WorkoutTimer.restoreState({ elapsedMs: 60_000, countdownMs: 0, rounds: 3 });
  assert.equal(snap().rounds, 2);
  assert.equal(snap().status, 'paused');
});

test('changing the workout keeps clock and count', () => {
  run('helen', 2);
  WorkoutTimer.setWorkout(benchmark('helen'), { preserveIfSame: true });
  assert.deepEqual([snap().rounds, snap().elapsedSec, snap().status], [2, 60, 'running']);
});

test('without a target nothing is counted, and finishNow finishes', () => {
  run('grace');
  assert.deepEqual([snap().roundTarget, snap().isLastRound, snap().setNow], [null, false, '']);
  WorkoutTimer.adjustRounds(1);
  assert.equal(snap().rounds, 0);
  WorkoutTimer.finishNow();
  assert.deepEqual([snap().rounds, snap().status], [0, 'finished']);
});
