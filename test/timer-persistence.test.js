// Snapshot logic that lets a started timer survive a reload or the app being
// killed (src/timer/timer-persistence.js), with a fake wall clock.
import './setup-globals.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const {
  TIMER_SNAPSHOT_KEY,
  RESTORE_GRACE_MS,
  MAX_CLOCK_SKEW_MS,
  createTimerSnapshot,
  validateTimerSnapshot,
  parseTimerSnapshot,
  resolveRestoredState,
  loadTimerSnapshot,
  saveTimerSnapshot,
  clearTimerSnapshot
} = await import('../src/timer/timer-persistence.js');
const { WorkoutTimer } = await import('../src/timer/workout-timer.js');

const T0 = Date.UTC(2026, 11, 17, 7, 0, 0);
const MIN = 60_000;

function running(overrides = {}) {
  return {
    status: 'running',
    format: 'AMRAP',
    totalSec: 12 * 60,
    elapsedMs: 3 * MIN + 250,
    countdownMs: 0,
    rounds: 2,
    ...overrides
  };
}

function snapOf(state = running(), now = T0) {
  return createTimerSnapshot({ sig: 'AMRAP:air_squat-burpee', payload: 'Ab-_.9', state, now });
}

beforeEach(() => localStorage.clear());

test('serialize and restore round trip', () => {
  const snap = snapOf();
  assert.ok(snap);
  assert.ok(saveTimerSnapshot(localStorage, snap));
  const loaded = loadTimerSnapshot(localStorage, T0);
  assert.deepEqual(loaded, snap);
  assert.equal(loaded.status, 'running');
  assert.equal(loaded.elapsedMs, 3 * MIN + 250);
  assert.equal(loaded.savedAt, T0);
});

test('idle and finished timers are not saved', () => {
  assert.equal(snapOf(running({ status: 'idle' })), null);
  assert.equal(snapOf(running({ status: 'finished' })), null);
  assert.equal(snapOf(null), null);
});

test('corrupt data is rejected and removed from storage', () => {
  const good = snapOf();
  const bad = [
    'not json',
    '[]',
    'null',
    '42',
    JSON.stringify({ ...good, v: 2 }),
    JSON.stringify({ ...good, extra: 1 }),
    JSON.stringify((({ rounds, ...rest }) => rest)(good)),
    JSON.stringify({ ...good, status: 'finished' }),
    JSON.stringify({ ...good, format: 'YOGA' }),
    JSON.stringify({ ...good, sig: '' }),
    JSON.stringify({ ...good, sig: 'x'.repeat(600) }),
    JSON.stringify({ ...good, payload: '<script>' }),
    JSON.stringify({ ...good, payload: 'a'.repeat(9000) }),
    JSON.stringify({ ...good, totalSec: 0 }),
    JSON.stringify({ ...good, totalSec: 12.5 }),
    JSON.stringify({ ...good, totalSec: '720' }),
    JSON.stringify({ ...good, elapsedMs: -1 }),
    JSON.stringify({ ...good, elapsedMs: 720_000 }),
    JSON.stringify({ ...good, elapsedMs: null }),
    JSON.stringify({ ...good, countdownMs: 20_000 }),
    JSON.stringify({ ...good, countdownMs: 1000 }), // running but counting down
    JSON.stringify({ ...good, status: 'countdown', countdownMs: 0, elapsedMs: 0 }),
    JSON.stringify({ ...good, rounds: -1 }),
    JSON.stringify({ ...good, rounds: 1.5 }),
    JSON.stringify({ ...good, rounds: 5000 }),
    JSON.stringify({ ...good, savedAt: 0 }),
    JSON.stringify({ ...good, savedAt: T0 + MAX_CLOCK_SKEW_MS + 1 })
  ];
  for (const raw of bad) {
    localStorage.setItem(TIMER_SNAPSHOT_KEY, raw);
    assert.equal(loadTimerSnapshot(localStorage, T0), null, raw.slice(0, 80));
    assert.equal(localStorage.getItem(TIMER_SNAPSHOT_KEY), null, 'corrupt snapshot removed');
  }
  assert.equal(parseTimerSnapshot(undefined, T0), null);
  assert.equal(validateTimerSnapshot(Object.create(null), T0), null);
});

test('storage that throws reads as no snapshot', () => {
  const throwing = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('quota');
    },
    removeItem() {
      throw new Error('denied');
    }
  };
  assert.equal(loadTimerSnapshot(throwing, T0), null);
  assert.equal(saveTimerSnapshot(throwing, snapOf()), false);
  clearTimerSnapshot(throwing);
});

test('time away: a running timer advances by the wall-clock time away', () => {
  const snap = snapOf();
  const restored = resolveRestoredState(snap, T0 + 90_000);
  assert.deepEqual(restored, {
    elapsedMs: 3 * MIN + 250 + 90_000,
    countdownMs: 0,
    rounds: 2,
    awayMs: 90_000
  });
});

test('time away: a paused timer does not advance', () => {
  const snap = snapOf(running({ status: 'paused' }));
  assert.equal(resolveRestoredState(snap, T0 + 5 * MIN).elapsedMs, 3 * MIN + 250);
});

test('time away: the countdown is used up before the workout clock moves', () => {
  const cd = running({ status: 'countdown', elapsedMs: 0, countdownMs: 2000 });
  assert.deepEqual(resolveRestoredState(snapOf(cd), T0 + 500), {
    elapsedMs: 0,
    countdownMs: 1500,
    rounds: 2,
    awayMs: 500
  });
  const past = resolveRestoredState(snapOf(cd), T0 + 7000);
  assert.equal(past.countdownMs, 0);
  assert.equal(past.elapsedMs, 5000);
});

test('time away: a clock that went backwards counts as no time away', () => {
  const restored = resolveRestoredState(snapOf(), T0 - 30_000);
  assert.equal(restored.awayMs, 0);
  assert.equal(restored.elapsedMs, 3 * MIN + 250);
});

test('a workout that ended while away comes back on its last second', () => {
  const restored = resolveRestoredState(snapOf(), T0 + 11 * MIN);
  assert.equal(restored.elapsedMs, 12 * MIN - 1000);
});

test('a stale snapshot (away longer than the workout plus grace) is dropped', () => {
  const limit = T0 + 12 * MIN + RESTORE_GRACE_MS;
  assert.ok(resolveRestoredState(snapOf(), limit));
  assert.equal(resolveRestoredState(snapOf(), limit + 1), null);
  const paused = snapOf(running({ status: 'paused' }));
  assert.equal(resolveRestoredState(paused, limit + 1), null);
  assert.equal(resolveRestoredState(null, T0), null);
});

test('WorkoutTimer: captureState and restoreState round trip, always paused', () => {
  const wod = {
    format: 'AMRAP',
    minutes: 12,
    items: [{ movement: { id: 'air_squat', name: 'Air Squat' } }]
  };
  WorkoutTimer.setWorkout(wod);
  assert.equal(WorkoutTimer.captureState(0), null, 'idle timer has nothing to save');

  assert.equal(WorkoutTimer.restoreState({ elapsedMs: 200_000, countdownMs: 0, rounds: 4 }), true);
  assert.equal(WorkoutTimer.getStatus(), 'paused');
  assert.equal(WorkoutTimer.getSnapshot().elapsedSec, 200);
  assert.equal(WorkoutTimer.getSnapshot().rounds, 4);
  const state = WorkoutTimer.captureState(0);
  assert.deepEqual(state, {
    status: 'paused',
    format: 'AMRAP',
    totalSec: 720,
    elapsedMs: 200_000,
    countdownMs: 0,
    rounds: 4
  });

  // The stored form of that state restores to the same place.
  const snap = createTimerSnapshot({ sig: 'AMRAP:air_squat', payload: 'x', state, now: T0 });
  const back = resolveRestoredState(parseTimerSnapshot(JSON.stringify(snap), T0), T0 + MIN);
  assert.equal(back.elapsedMs, 200_000);

  // Out-of-range values don't fit the plan.
  assert.equal(WorkoutTimer.restoreState({ elapsedMs: 720_000, countdownMs: 0, rounds: 0 }), false);
  assert.equal(WorkoutTimer.restoreState({ elapsedMs: 0, countdownMs: 9000, rounds: 0 }), false);
  WorkoutTimer.reset();
  assert.equal(WorkoutTimer.captureState(0), null);
});

test('a snapshot only matches the workout it was saved with', async () => {
  const { WorkoutGenerator, WorkoutSharing } = await import('../src/core/index.js');
  const { matchesWorkout, decodeStoredWorkout } = await import('../src/ui/timer/timer-restore.js');
  const { CLASSICAL_BENCHMARKS } = await import('../src/data/index.js');
  const [a, b] = CLASSICAL_BENCHMARKS.slice(0, 2).map((bm) =>
    WorkoutGenerator.formatBenchmarkWod(bm)
  );
  const payload = WorkoutSharing.toBase64Url(WorkoutSharing.encodeWodBinary(a));
  const snap = createTimerSnapshot({
    sig: WorkoutGenerator.getWodSignature(a),
    payload,
    state: running({ format: a.format, totalSec: (a.minutes || 12) * 60, elapsedMs: 0 }),
    now: T0
  });
  assert.ok(snap);
  const stored = { snap, restored: resolveRestoredState(snap, T0) };
  assert.equal(matchesWorkout(stored, a), true);
  assert.equal(matchesWorkout(stored, b), false);
  assert.equal(matchesWorkout(null, a), false);

  const decoded = await decodeStoredWorkout(stored);
  assert.equal(WorkoutGenerator.getWodSignature(decoded), snap.sig);

  // A payload that decodes to some other workout is not restored.
  const otherPayload = WorkoutSharing.toBase64Url(WorkoutSharing.encodeWodBinary(b));
  assert.equal(
    await decodeStoredWorkout({ ...stored, snap: { ...snap, payload: otherPayload } }),
    null
  );
});
