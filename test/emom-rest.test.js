// "Fight Gone Bad": 3 rounds of 5 one-minute stations, with a minute of rest between rounds.
import './setup-globals.js';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

const { CLASSICAL_BENCHMARKS, WorkoutGenerator, WorkoutSharing, WorkoutTimer } = await import(
  '../src/core/index.js'
);

const MIN = 60_000;
const STATIONS = [
  'Wall Ball Shots',
  'Sumo Deadlift High Pull',
  'Box Jumps',
  'Push Press',
  'RowErg'
];
const ROUND = [...STATIONS, 'Rest'];
const benchmark = (id) =>
  WorkoutGenerator.formatBenchmarkWod(CLASSICAL_BENCHMARKS.find((bm) => bm.id === id));

/** The timer's state in the middle of a minute, counted from 1. */
function atMinute(minute) {
  const elapsedMs = (minute - 0.5) * MIN;
  assert.ok(WorkoutTimer.restoreState({ elapsedMs, countdownMs: 0, rounds: 0 }));
  return WorkoutTimer.getSnapshot();
}

/** A target without its reps and load: "20 reps Box Jumps (20 in)" has "Box Jumps" in it. */
function assertNames(text, name, message) {
  assert.ok(text?.includes(name), `${message}: "${text}" should name ${name}`);
}

function assertFightGoneBad(wod) {
  WorkoutTimer.setWorkout(wod);
  for (let minute = 1; minute <= 17; minute++) {
    const snap = atMinute(minute);
    const station = (minute - 1) % 6;
    const isRest = station === 5;
    assert.equal(snap.phaseLabel, `Minute ${minute} of 17`);
    assert.equal(snap.subPhaseLabel, `Round ${Math.ceil(minute / 6)} of 3`);
    assertNames(snap.liveTargetText, ROUND[station], `minute ${minute}`);
    assert.equal(snap.activeItemIndex, isRest ? null : station);
    assert.equal(snap.isRest, isRest);
    assert.equal(snap.phaseTone, isRest ? 'rest' : 'work');
    if (minute === 17) assert.equal(snap.nextTargetText, null);
    else assertNames(snap.nextTargetText, ROUND[minute % 6], `after minute ${minute}`);
  }
}

afterEach(() => {
  WorkoutTimer.reset();
  delete globalThis.window;
});

test('Fight Gone Bad rests in minutes 6 and 12, and each round starts at the wall balls', () => {
  assertFightGoneBad(benchmark('fight_gone_bad'));
});

test('links to Fight Gone Bad rest too, old ones and ones with a swapped move', async () => {
  for (const payload of ['Wn7x3g', 'Wn8OZmlnaHRfZ29uZV9iYWQ']) {
    assertFightGoneBad(await WorkoutSharing.decodeWod(payload));
  }

  // The first links had the whole workout as JSON, without the benchmark's id.
  const wod = benchmark('fight_gone_bad');
  const json = {
    v: 1,
    t: wod.title,
    bt: wod.badgeType,
    f: wod.format,
    m: wod.minutes,
    bf: wod.badgeFormat,
    ph: wod.prescriptionHeader,
    ib: 1,
    it: wod.items.map((item, si) => ({
      id: item.movement.id,
      fk: 'EMOM',
      si,
      rd: item.repsDisplay,
      pt: item.prescriptionText
    }))
  };
  assertFightGoneBad(
    await WorkoutSharing.decodeWod(await WorkoutSharing.compress(JSON.stringify(json)))
  );

  wod.items[4] = { ...wod.items[0], benchmarkCustomLabel: null };
  const swapped = await WorkoutSharing.decodeWod(await WorkoutSharing.encodeWod(wod));
  WorkoutTimer.setWorkout(swapped);
  assert.equal(atMinute(6).liveTargetText, 'Rest');
  assert.equal(atMinute(7).activeItemIndex, 0);
});

test('a rest minute starts with the sound for rest, and the next round with the one for work', (t) => {
  const played = [];
  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: { TimerAudio: { playCue: async ({ cue }) => played.push(cue) } }
    }
  };
  t.after(() => {
    WorkoutTimer._nativeAudioPlugin = null;
  });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let now = 0;
  t.mock.method(performance, 'now', () => now);

  WorkoutTimer.setWorkout(benchmark('fight_gone_bad'));
  for (const [minute, sound] of [
    [5, 'start_work'],
    [6, 'rest'],
    [7, 'start_work'],
    [12, 'rest'],
    [13, 'start_work']
  ]) {
    WorkoutTimer.restoreState({ elapsedMs: (minute - 1) * MIN - 500, countdownMs: 0, rounds: 0 });
    WorkoutTimer.startOrPause();
    played.length = 0;
    now += 505;
    t.mock.timers.tick(505);
    assert.deepEqual(played, [sound], `minute ${minute}`);
    WorkoutTimer.startOrPause();
  }
});

test('an EMOM without a minute of rest goes round its stations as before', () => {
  WorkoutTimer.setWorkout(benchmark('erg_bw_crusher'));
  for (let minute = 1; minute <= 16; minute++) {
    const snap = atMinute(minute);
    assert.equal(snap.activeItemIndex, (minute - 1) % 4);
    assert.equal(snap.nextItemIndex, minute < 16 ? minute % 4 : null);
    assert.equal(snap.subPhaseLabel, `Round ${Math.ceil(minute / 4)} of 4`);
    assert.equal(snap.phaseTone, 'work');
  }
});
